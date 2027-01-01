from datetime import datetime, timezone
from types import SimpleNamespace
from unittest.mock import patch

from fastapi import Response

from app.infrastructure.orm.models import MasterHistory
from app.interfaces.api.masterhistory_paged import get_history_page
from app.schemas.masterhistory_schema import MasterHistoryCreate
from pydantic import ValidationError
import pytest


def test_page_accepts_legacy_history_with_null_insidentil():
    history = MasterHistory(
        idhistory=1, idwp=1, objekbadanno="DG1234AB", namabadan="Test",
        insidentil=None, kdplat="01", kdhist="new",
        created_at=datetime.now(timezone.utc), updated_at=datetime.now(timezone.utc),
    )
    with patch(
        "app.interfaces.api.masterhistory_paged.query_history",
        return_value=(None, [(history, "Pendaftaran")]),
    ):
        result = get_history_page(
            Response(), page=1, limit=5, search="", search_field="nopol",
            match_exact=False, sort_by="update", sort_direction="desc",
            nopol=None, latest_per_nopol=True, include_total=False, count_only=False,
            user=SimpleNamespace(kdgroup="administrator"), db=None,
        )
    assert len(result.items) == 1
    assert result.items[0].insidentil is None
    assert result.items[0].nmhist == "Pendaftaran"
    assert result.model_dump(mode="json")["items"][0]["insidentil"] is None


def test_create_still_rejects_null_insidentil():
    with pytest.raises(ValidationError) as exc:
        MasterHistoryCreate(
            idwp=1, objekbadanno="DG1234AB", namabadan="Test", insidentil=None,
            kdplat="01", kdhist="new", userupdhist="operator",
            dateupdhist=datetime.now(timezone.utc),
        )
    assert any(error["loc"] == ("insidentil",) for error in exc.value.errors())
