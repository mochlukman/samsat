from pathlib import Path

import pytest

from app.core.config import frontend_origins


def test_origin_precedence(tmp_path: Path, monkeypatch):
    monkeypatch.delenv("FRONTEND_URL", raising=False)
    monkeypatch.delenv("CORS_ORIGINS", raising=False)
    file = tmp_path / "deployment-origin.txt"
    assert frontend_origins(file) == ["https://esamsatdemo.usadi.co.id"]
    file.write_text("http://demo.test/\r\n", encoding="utf-8-sig")
    assert frontend_origins(file) == ["http://demo.test"]
    monkeypatch.setenv("FRONTEND_URL", "https://app.test:443/")
    monkeypatch.setenv("CORS_ORIGINS", "https://app.test, http://localhost:5173")
    assert frontend_origins(file) == ["https://app.test", "http://localhost:5173"]


@pytest.mark.parametrize("invalid", ["*", "https://user@app.test", "ftp://app.test", "http://example.test/path"])
def test_invalid_frontend_origin(monkeypatch, invalid):
    monkeypatch.setenv("FRONTEND_URL", invalid)
    with pytest.raises(ValueError):
        frontend_origins()
