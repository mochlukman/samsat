import os
import sys

PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker


@pytest.fixture(autouse=True)
def isolated_login_sessions(tmp_path, monkeypatch):
    from app.core import session_store, access_policy

    engine = create_engine(f"sqlite:///{tmp_path / 'sessions.db'}")
    access_policy.RequestWindow.__table__.create(engine)
    monkeypatch.setattr(access_policy, "SessionLocal", sessionmaker(bind=engine))
    session_store.LoginSession.__table__.create(engine)
    monkeypatch.setattr(session_store, "SessionLocal", sessionmaker(bind=engine))
    yield
    engine.dispose()
