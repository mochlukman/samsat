import sys
import unittest
from datetime import date, timedelta
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'Backend'))

from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import Integer, MetaData, create_engine, event
from sqlalchemy.orm import Session
from app.infrastructure.orm.models import MasterWp, MasterHistory
from app.usecases.perubahan_nopol import change_plate
from app.interfaces.api import masterwp_nopol as api


class PlateChangeTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine('sqlite://')
        metadata = MetaData()
        for model in [MasterWp, MasterHistory]:
            table = model.__table__.to_metadata(metadata)
            for column in table.primary_key:
                column.type = Integer()
        metadata.create_all(self.engine)
        self.db = Session(self.engine)
        self.payload = dict(
            objekbadanno='DG2222AB', kodepolisi='DG', kodelokasi='AB', nopollama='DG1111AB',
            namabadan='Pemilik Baru', insidentil='0', kdplat='H', idjnsd=1,
            alamat='Alamat', idkecamatan=1, idkelurahan=1, jnskendid='001', idmerk=1,
            tipe='Tipe', norangka='RANGKA1', nomesin='MESIN1', warna='Putih',
            kendke=1, tahunbuat=2024, kdmilik='01', kdguna='01', nobpkb='BPKB',
            nostnkb='STNK', sdstnk=date.today() + timedelta(days=365),
        )
        self.verified = {'objekbadanno': 'DG2222AB', 'norangka': 'RANGKA1'}
        old = dict(self.payload, objekbadanno='DG1111AB', namabadan='Pemilik Lama',
                   status='1', stblokir='0', akhirskp=date.today() + timedelta(days=365))
        self.db.add(MasterWp(idwp=1, **old))
        self.db.commit()

    def tearDown(self):
        self.db.close()
        self.engine.dispose()

    def test_creates_new_blocks_old_and_records_both_histories(self):
        result = change_plate(self.db, 1, self.payload, self.verified, 'tester')
        self.assertNotEqual(result.idwp, 1)
        self.assertEqual(result.objekbadanno, 'DG2222AB')
        self.assertEqual(result.nopollama, 'DG1111AB')
        old = self.db.get(MasterWp, 1)
        self.assertEqual((old.status, old.stblokir, old.objekbadanno), ('0', '1', 'DG1111AB'))
        self.assertEqual((result.status, result.stblokir), ('1', '0'))
        snapshots = self.db.query(MasterHistory).order_by(MasterHistory.idhistory).all()
        self.assertEqual([(row.objekbadanno, row.kdhist) for row in snapshots], [('DG1111AB', 'pn1'), ('DG2222AB', 'pn2')])
        self.assertEqual([row.idwp for row in snapshots], [1, result.idwp])
        self.assertTrue(all(row.userupdhist == 'tester' and row.dateupdhist for row in snapshots))

    def test_missing_or_wrong_simeri_plate_is_rejected_without_writes(self):
        for verified in [None, {'objekbadanno': 'DG3333AB'}]:
            with self.assertRaises(HTTPException):
                change_plate(self.db, 1, self.payload, verified, 'tester')
        self.assertEqual(self.db.query(MasterWp).count(), 1)
        self.assertEqual(self.db.get(MasterWp, 1).stblokir, '0')

    def test_missing_required_field_is_rejected(self):
        for field in ['namabadan', 'idjnsd', 'norangka', 'sdstnk']:
            with self.assertRaises(HTTPException):
                change_plate(self.db, 1, dict(self.payload, **{field: None}), self.verified, 'tester')
        self.assertEqual(self.db.query(MasterHistory).count(), 0)

    def test_duplicate_plate_does_not_block_old_vehicle(self):
        self.db.add(MasterWp(idwp=2, **dict(self.payload, status='1')))
        self.db.commit()
        with self.assertRaises(HTTPException) as error:
            change_plate(self.db, 1, self.payload, self.verified, 'tester')
        self.assertEqual(error.exception.status_code, 409)
        self.assertEqual(self.db.get(MasterWp, 1).stblokir, '0')

    def test_failed_commit_rolls_back_new_vehicle_and_old_block(self):
        with patch.object(self.db, 'commit', side_effect=RuntimeError('test failure')):
            with self.assertRaises(RuntimeError):
                change_plate(self.db, 1, self.payload, self.verified, 'tester')
        self.assertEqual(self.db.query(MasterWp).count(), 1)
        self.assertEqual(self.db.get(MasterWp, 1).stblokir, '0')
        self.assertEqual(self.db.query(MasterHistory).count(), 0)

    def test_blocked_old_vehicle_and_changed_chassis_are_rejected(self):
        with self.assertRaises(HTTPException):
            change_plate(self.db, 1, self.payload, dict(self.verified, norangka='OTHER'), 'tester')
        old = self.db.get(MasterWp, 1)
        old.stblokir = '1'
        self.db.commit()
        with self.assertRaises(HTTPException):
            change_plate(self.db, 1, self.payload, self.verified, 'tester')

    def test_http_rechecks_simeri_and_requires_auth(self):
        app = FastAPI()
        app.include_router(api.router, prefix='/api/v1/masterwp')
        app.dependency_overrides[api.get_db] = lambda: object()
        app.dependency_overrides[api.get_usecase] = lambda: object()
        payload = dict(self.payload, sdstnk=self.payload['sdstnk'].isoformat())
        with TestClient(app) as client, patch.object(api.APPUSER_SESSIONS, 'get_userid', return_value='tester'), \
             patch.object(api, 'pendaftaran_simeri', side_effect=HTTPException(403, 'User tidak diizinkan mengambil data di luar wilayah')) as lookup:
            self.assertEqual(client.post('/api/v1/masterwp/perubahan-nopol/1', json=payload).status_code, 401)
            response = client.post('/api/v1/masterwp/perubahan-nopol/1', json=payload, headers={'Authorization': 'Bearer test'})
            self.assertEqual(response.status_code, 403)
            self.assertEqual(lookup.call_args.args[0], 'DG 2222 AB')

    def test_stale_old_plate_is_rejected(self):
        with self.assertRaises(HTTPException) as error:
            change_plate(self.db, 1, dict(self.payload, nopollama='DG9999AB'), self.verified, 'tester')
        self.assertEqual(error.exception.status_code, 409)
        self.assertEqual(self.db.query(MasterWp).count(), 1)

    def test_http_simeri_success_uses_transaction_service(self):
        app = FastAPI()
        app.include_router(api.router)
        app.dependency_overrides[api.get_db] = lambda: self.db
        app.dependency_overrides[api.get_usecase] = lambda: object()
        # sqlite in-memory sessions stay in this test thread: exercise the handler directly.
        credentials = api.HTTPAuthorizationCredentials(scheme='Bearer', credentials='test')
        with patch.object(api.APPUSER_SESSIONS, 'get_userid', return_value='tester'), \
             patch.object(api, 'pendaftaran_simeri', return_value={'status_code': 200, 'data': [self.verified]}):
            result = api.save_plate_change(1, api.MasterWpUpdate(**self.payload), credentials, self.db, object())
        self.assertEqual(result.objekbadanno, 'DG2222AB')
        self.assertEqual(self.db.get(MasterWp, 1).stblokir, '1')

    def test_empty_http_payload_is_rejected_before_simeri(self):
        app = FastAPI()
        app.include_router(api.router)
        app.dependency_overrides[api.get_db] = lambda: object()
        app.dependency_overrides[api.get_usecase] = lambda: object()
        with TestClient(app) as client, patch.object(api.APPUSER_SESSIONS, 'get_userid', return_value='tester'), \
             patch.object(api, 'pendaftaran_simeri') as lookup:
            for payload in [{}, {'objekbadanno': 'DG2222AB', 'nopollama': 'DG1111AB'},
                            dict(self.payload, sdstnk=None, alamat='   ')]:
                payload = {key: value.isoformat() if isinstance(value, date) else value for key, value in payload.items()}
                response = client.post('/perubahan-nopol/1', json=payload, headers={'Authorization': 'Bearer test'})
                self.assertEqual(response.status_code, 400)
                self.assertTrue(response.json()['detail'])
            lookup.assert_not_called()

    def test_history_failure_rolls_back_entire_plate_change(self):
        def fail_history_insert(*args):
            raise RuntimeError('simulated masterhistory failure')
        event.listen(MasterHistory, 'before_insert', fail_history_insert)
        try:
            with self.assertRaises(RuntimeError):
                change_plate(self.db, 1, self.payload, self.verified, 'tester')
        finally:
            event.remove(MasterHistory, 'before_insert', fail_history_insert)
        self.assertEqual(self.db.query(MasterWp).count(), 1)
        self.assertEqual(self.db.get(MasterWp, 1).stblokir, '0')
        self.assertEqual(self.db.query(MasterHistory).count(), 0)

    def test_explicit_simeri_not_found_allows_manual_change_and_history(self):
        credentials = api.HTTPAuthorizationCredentials(scheme='Bearer', credentials='test')
        with patch.object(api.APPUSER_SESSIONS, 'get_userid', return_value='tester'), \
             patch.object(api, 'pendaftaran_simeri', side_effect=HTTPException(400, 'DATA TIDAK DITEMUKAN DALAM DATABASE ...!')):
            result = api.save_plate_change(1, api.MasterWpUpdate(**self.payload), credentials, self.db, object())
        self.assertEqual(result.objekbadanno, 'DG2222AB')
        self.assertEqual(self.db.get(MasterWp, 1).stblokir, '1')
        self.assertEqual(self.db.query(MasterHistory).count(), 2)

    def test_empty_simeri_list_allows_manual_entry(self):
        credentials = api.HTTPAuthorizationCredentials(scheme='Bearer', credentials='test')
        with patch.object(api.APPUSER_SESSIONS, 'get_userid', return_value='tester'), \
             patch.object(api, 'pendaftaran_simeri', return_value={'status_code': 200, 'data': []}):
            result = api.save_plate_change(1, api.MasterWpUpdate(**self.payload), credentials, self.db, object())
        self.assertEqual(result.objekbadanno, 'DG2222AB')

    def test_simeri_outage_does_not_enable_manual_save(self):
        credentials = api.HTTPAuthorizationCredentials(scheme='Bearer', credentials='test')
        with patch.object(api.APPUSER_SESSIONS, 'get_userid', return_value='tester'), \
             patch.object(api, 'pendaftaran_simeri', side_effect=HTTPException(502, 'Layanan tidak tersedia')):
            with self.assertRaises(HTTPException) as error:
                api.save_plate_change(1, api.MasterWpUpdate(**self.payload), credentials, self.db, object())
        self.assertEqual(error.exception.status_code, 502)
        self.assertEqual(self.db.query(MasterWp).count(), 1)


if __name__ == '__main__':
    unittest.main()
