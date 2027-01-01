"""Check the release with the target's Python before replacing the running files."""
import os
from pathlib import Path
import subprocess
import sys
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]


def ensure_upload_packages():
    from importlib.util import find_spec

    missing = {name for name, module in (("Pillow", "PIL"), ("pypdf", "pypdf"))
               if find_spec(module) is None}
    if missing:
        if sys.prefix == sys.base_prefix:
            raise RuntimeError("Refusing to install into global Python. Configure BACKEND_PYTHON with the IIS virtualenv.")
        pinned = [line for line in (ROOT / "requirements.txt").read_text().splitlines()
                  if line.partition("==")[0] in missing and "==" in line]
        if len(pinned) != len(missing):
            raise RuntimeError("Missing upload dependency pins in requirements.txt")
        print("Installing missing upload packages:", ", ".join(pinned), flush=True)
        subprocess.run([sys.executable, "-m", "pip", "install", "--disable-pip-version-check",
                        "--no-input", "--only-binary=:all:", *pinned], check=True, timeout=120)
    from PIL import Image
    from pypdf import PdfReader
    assert Image and PdfReader


def check_release(target: Path):
    sys.path.insert(0, str(ROOT))
    from app.core.config import load_env, frontend_origins

    load_env(str(target / ".env"))
    frontend_origins()
    if not os.getenv("DATABASE_URL"):
        print("::warning::DATABASE_URL unavailable to runner. Check IIS environment or target .env. Database check skipped.")
        return

    print("Checking database connectivity (SELECT 1)...", flush=True)
    from app.core.database import Base, engine

    with engine.connect() as connection:
        connection.exec_driver_sql("SELECT 1")
    print("Checking application imports and /health registration without creating tables...", flush=True)
    with patch.object(Base.metadata, "create_all"), patch("app.infrastructure.orm.table_registry.create_tables"):
        from app.main import app
    if not any(route.path == "/health" for route in app.routes):
        raise RuntimeError("Missing /health route")
    print("Backend import check passed.")


if __name__ == "__main__":
    print(f"Checking Python {sys.version.split()[0]} and document parsers...", flush=True)
    ensure_upload_packages()
    os.environ.setdefault("PGCONNECT_TIMEOUT", "8")
    try:
        check_release(Path(os.environ["TARGET_DIR"]))
    except Exception as exc:
        # Driver and configuration errors may contain passwords or connection URLs.
        detail = f"missing module {exc.name}" if isinstance(exc, ModuleNotFoundError) else type(exc).__name__
        code = getattr(getattr(exc, "orig", None), "pgcode", None)
        sys.exit(f"Backend preflight failed: {detail}, SQLSTATE={code or 'n/a'}. Check the last stage above.")
