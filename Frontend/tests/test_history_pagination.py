import sys
import unittest
from datetime import datetime
from pathlib import Path
from unittest.mock import patch

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy.dialects import postgresql
from sqlalchemy.orm import Session

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parents[1] / 'Backend'))

from app.infrastructure.repositories import masterhistory_query as repository
from app.interfaces.api import masterhistory_paged as api


class RecordingQuery:
    def __init__(self, *args):
        self.query = Session().query(*args)
        self.count_sql = None
        self.result_sql = None

    def __getattr__(self, name):
        def call(*args, **kwargs):
            self.query = getattr(self.query, name)(*args, **kwargs)
            return self
        return call

    def sql(self):
        return str(self.query.statement.compile(dialect=postgresql.dialect(), compile_kwargs={'literal_binds': True}))

    def count(self):
        self.count_sql = self.sql()
        return 123

    def all(self):
        self.result_sql = self.sql()
        return []

    def scalar(self):
        self.count_sql = self.sql()
        return 123


class Database:
    def __init__(self):
        self.record = None
        self.records = []

    def query(self, *args):
        query = RecordingQuery(*args)
        if self.record is None:
            self.record = query
        self.records.append(query)
        return query


class HistoryPaginationTests(unittest.TestCase):
    def test_join_pagination_and_order_are_in_database(self):
        db = Database()
        total, _ = repository.query_history(db, page=3, limit=5)
        self.assertEqual(total, 123)
        sql = db.record.result_sql
        self.assertIn('LEFT OUTER JOIN jnshist ON masterhistory.kdhist = jnshist.kdhist', sql)
        self.assertIn('LIMIT 5 OFFSET 10', sql)
        self.assertIn('DESC NULLS LAST, masterhistory.idhistory DESC', sql)
        self.assertNotIn('LIMIT', db.record.count_sql)

    def test_exact_vehicle_and_literal_search(self):
        db = Database()
        repository.query_history(db, page=1, limit=20, nopol=' dg 1234 ab ', search='50%_', search_field='pemilik')
        self.assertIn('DG1234AB', db.record.result_sql)
        self.assertIn('50/%%/_', db.record.result_sql)
        self.assertIn("ESCAPE '/'", db.record.result_sql)

    def test_exact_match_and_ascending_sort(self):
        db = Database()
        repository.query_history(db, page=1, limit=5, search=' dg 123 ab ', match_exact=True, sort_by='jenis', sort_direction='asc')
        self.assertIn("= 'dg123ab'", db.record.result_sql)
        self.assertIn('coalesce(jnshist.nmhist, masterhistory.kdhist) ASC NULLS LAST', db.record.result_sql)

    def test_distinct_plates_before_pagination(self):
        db = Database()
        repository.query_history(db, page=2, limit=5, latest_per_nopol=True, sort_by='nopol')
        self.assertIn('DISTINCT ON', db.record.result_sql)
        self.assertIn('masterhistory.idhistory DESC', db.record.result_sql)
        self.assertIn('count(distinct(', db.records[1].count_sql)
        self.assertNotIn('DISTINCT ON', db.records[1].count_sql)
        self.assertIn('LIMIT 5 OFFSET 5', db.record.result_sql)

    def test_default_latest_page_uses_indexed_newer_sibling_check(self):
        db = Database()
        repository.query_history(db, page=1, limit=5, latest_per_nopol=True)
        self.assertIn('NOT (EXISTS', db.record.result_sql)
        self.assertIn('newer_history.idhistory', db.record.result_sql)
        self.assertNotIn('DISTINCT ON', db.record.result_sql)

    def test_vehicle_detail_keeps_all_history(self):
        db = Database()
        repository.query_history(db, page=1, limit=20, nopol='DG1029KC', latest_per_nopol=True)
        self.assertNotIn('DISTINCT ON', db.record.result_sql)
        self.assertIn('DG1029KC', db.record.result_sql)

    def test_http_contract_and_validation(self):
        app = FastAPI()
        app.include_router(api.router, prefix='/api/v1/masterhistory')
        app.dependency_overrides[api.get_db] = lambda: object()
        with TestClient(app) as client, patch.object(api, 'query_history', return_value=(123, [])) as query:
            response = client.get('/api/v1/masterhistory/data/page?page=2&limit=5&sort_by=jenis')
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json(), {'items': [], 'total': 123, 'page': 2, 'limit': 5, 'has_more': True})
            self.assertEqual(query.call_args.kwargs['page'], 2)
            for params in ['limit=201', 'page=0', 'sort_by=unknown', 'search_field=unknown']:
                self.assertEqual(client.get('/api/v1/masterhistory/data/page?' + params).status_code, 422)

    def test_serializes_joined_name_and_missing_type(self):
        history = repository.MasterHistory(
            idhistory=1, idwp=10, objekbadanno='DG123AB', namabadan='Pemilik',
            insidentil='0', kdplat='H', kdhist='bk1',
            created_at=datetime(2026, 1, 1), updated_at=datetime(2026, 1, 1),
        )
        app = FastAPI()
        app.include_router(api.router)
        app.dependency_overrides[api.get_db] = lambda: object()
        with TestClient(app) as client, patch.object(api, 'query_history', return_value=(2, [(history, 'Blokir'), (history, None)])):
            response = client.get('/data/page')
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json()['items'][0]['nmhist'], 'Blokir')
            self.assertIsNone(response.json()['items'][1]['nmhist'])

    def test_fast_page_skips_count_and_fetches_one_extra_row(self):
        db = Database()
        total, _ = repository.query_history(db, page=1, limit=5, latest_per_nopol=True, include_total=False)
        self.assertIsNone(total)
        self.assertEqual(len(db.records), 1)
        self.assertIsNone(db.record.count_sql)
        self.assertIn('LIMIT 6 OFFSET 0', db.record.result_sql)

    def test_count_only_skips_fetching_history_rows(self):
        db = Database()
        total, records = repository.query_history(db, page=1, limit=5, latest_per_nopol=True, count_only=True)
        self.assertEqual((total, records), (123, []))
        self.assertIsNone(db.record.result_sql)

    def test_fast_api_returns_has_more_and_trims_extra_row(self):
        history = repository.MasterHistory(
            idhistory=1, idwp=10, objekbadanno='DG123AB', namabadan='Pemilik',
            insidentil='0', kdplat='H', kdhist='bk1',
            created_at=datetime(2026, 1, 1), updated_at=datetime(2026, 1, 1),
        )
        app = FastAPI()
        app.include_router(api.router)
        app.dependency_overrides[api.get_db] = lambda: object()
        with TestClient(app) as client, patch.object(api, 'query_history', return_value=(None, [(history, 'Blokir')] * 6)):
            response = client.get('/data/page?include_total=false&limit=5')
            self.assertEqual(response.status_code, 200)
            self.assertIsNone(response.json()['total'])
            self.assertTrue(response.json()['has_more'])
            self.assertEqual(len(response.json()['items']), 5)

    def test_count_only_api_has_no_data_rows(self):
        app = FastAPI()
        app.include_router(api.router)
        app.dependency_overrides[api.get_db] = lambda: object()
        with TestClient(app) as client, patch.object(api, 'query_history', return_value=(123, [])):
            response = client.get('/data/page?count_only=true')
            self.assertEqual(response.json()['total'], 123)
            self.assertEqual(response.json()['items'], [])
            self.assertFalse(response.json()['has_more'])


if __name__ == '__main__':
    unittest.main()
