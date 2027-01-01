from io import BytesIO
from pathlib import Path

from fastapi import HTTPException, UploadFile
from fastapi.concurrency import run_in_threadpool

MAX_DOCUMENT = 5 * 1024 * 1024


def _valid_document(data: bytes, extension: str, mime: str | None) -> bool:
    try:
        if extension in {"jpg", "jpeg"} and mime == "image/jpeg":
            if not data.startswith(b"\xff\xd8\xff") or not data.endswith(b"\xff\xd9"):
                return False
            from PIL import Image

            with Image.open(BytesIO(data), formats=["JPEG"]) as image:
                if image.width * image.height > 20_000_000:
                    return False
                image.load()
                return True
        if extension == "pdf" and mime == "application/pdf":
            if not data.startswith(b"%PDF-") or not data.rstrip().endswith(b"%%EOF"):
                return False
            from pypdf import PdfReader

            pdf = PdfReader(BytesIO(data), strict=True)
            if pdf.is_encrypted:
                return False
            root = pdf.root_object
            names = root["/Names"] if "/Names" in root else {}
            return (
                not any(key in root for key in ("/OpenAction", "/AA"))
                and not any(key in names for key in ("/JavaScript", "/EmbeddedFiles"))
                and len(pdf.pages) > 0
            )
    except ImportError as exc:
        # Keep the API available while refusing uploads that cannot be validated.
        raise HTTPException(503, "Validasi dokumen belum tersedia.") from exc
    except Exception:
        # Untrusted files can trigger different decoding errors in each parser.
        return False
    return False


async def read_document(file: UploadFile | None) -> tuple[bytes | None, str | None]:
    if file is None:
        return None, None
    extension = Path(file.filename or "").suffix.lower().lstrip(".")
    data = await file.read(MAX_DOCUMENT + 1)
    if len(data) > MAX_DOCUMENT:
        raise HTTPException(413, "Dokumen melebihi 5 MB.")
    if not await run_in_threadpool(_valid_document, data, extension, file.content_type):
        raise HTTPException(415, "Dokumen harus berupa JPG atau PDF yang valid.")
    return data, extension
