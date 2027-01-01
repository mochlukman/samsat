import os
from pathlib import Path
from urllib.parse import urlsplit


def load_env(env_path: str | None = None) -> None:
    if env_path is None:
        env_path = str(Path(__file__).resolve().parents[2] / ".env")
    path = Path(env_path)
    if not path.exists():
        return
    for line in path.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        if "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip().strip("'").strip('"')
        if key and key not in os.environ:
            os.environ[key] = value


def frontend_origins(deployment_file: Path | None = None) -> list[str]:
    """Use the explicit frontend URL, then the origin supplied by the demo runner."""
    origin = os.getenv("FRONTEND_URL", "").strip()
    extra = os.getenv("CORS_ORIGINS", "")
    if deployment_file is None:
        deployment_file = Path(__file__).resolve().parents[1] / "deployment-origin.txt"
    if not origin and deployment_file.is_file():
        origin = deployment_file.read_text(encoding="utf-8-sig").strip()
    origins = []
    for value in [origin, *extra.split(",")]:
        value = value.strip()
        if not value:
            continue
        url = urlsplit(value)
        if (url.scheme not in {"http", "https"} or not url.hostname or url.username is not None
                or url.path not in {"", "/"} or url.query or url.fragment
                or any(c.isspace() or c in "*\\," for c in value)):
            raise ValueError("FRONTEND_URL and CORS_ORIGINS require HTTP(S) origins without paths")
        port = url.port
        host = f"[{url.hostname}]" if ":" in url.hostname else url.hostname
        if port is not None and port != (443 if url.scheme == "https" else 80):
            host += f":{port}"
        origins.append(f"{url.scheme}://{host}")
    return list(dict.fromkeys(origins)) or ["https://esamsatdemo.usadi.co.id"]
