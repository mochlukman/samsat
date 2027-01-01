import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'Backend'))
from sqlalchemy import Integer, MetaData, create_engine, event
from sqlalchemy.orm import Session
from app.infrastructure.orm.models import MasterWp, MasterKabKota, MasterKecamatan, MasterKelurahan
from app.infrastructure.repositories.masterwp_repository_impl import MasterWpRepositoryImpl


class NopolListTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine('sqlite://')
        metadata = MetaData()
        for model in [MasterWp, MasterKabKota, MasterKecamatan, MasterKelurahan]:
            table = model.__table__.to_metadata(metadata)
            for column in table.primary_key:
                column.type = Integer()
        metadata.create_all(self.engine)
        self.db = Session(self.engine)
        for idx, plate in enumerate(['DG3000AB', 'DG1000AB', 'DG2000AB', 'DG4000AB'], 1):
            self.db.add(MasterWp(idwp=idx, objekbadanno=plate, namabadan=f'Pemilik {idx}',
                insidentil='0', nopollama='0', kdplat='H', status='1' if idx < 4 else '0', idjnsd=42))
        self.db.commit()
        self.repo = MasterWpRepositoryImpl(self.db)
        self.statements = []
        event.listen(self.engine, 'before_cursor_execute', self.capture)

    def capture(self, conn, cursor, statement, params, context, multiple):
        self.statements.append(statement)

    def tearDown(self):
        self.db.close()
        self.engine.dispose()

    def test_database_pagination_and_sort_cover_entire_active_set(self):
        self.assertEqual(self.repo.count_with_filters({'status': '1'}), 3)
        first = self.repo.get_all({'status': '1'}, page=1, limit=2, ordering='objekbadanno')
        second = self.repo.get_all({'status': '1'}, page=2, limit=2, ordering='objekbadanno')
        self.assertEqual([row.objekbadanno for row in first], ['DG1000AB', 'DG2000AB'])
        self.assertEqual([row.objekbadanno for row in second], ['DG3000AB'])

    def test_count_avoids_reference_and_wpdata_joins(self):
        self.repo.count_with_filters({'status': '1'})
        sql = self.statements[-1].lower()
        self.assertNotIn('join', sql)
        self.assertNotIn('masterwpdata', sql)

    def test_list_does_not_scan_wpdata_or_change_tax_id(self):
        rows = self.repo.get_all({'status': '1'}, page=1, limit=5)
        self.assertTrue(all(row.idjnsd == 42 for row in rows))
        self.assertNotIn('masterwpdata', self.statements[-1].lower())
        self.assertNotIn('row_number', self.statements[-1].lower())
        self.assertFalse(self.db.is_modified(rows[0]))

    def test_exact_search_returns_matching_vehicle(self):
        filters = {'status': '1', 'objekbadanno': 'DG2000AB', 'is_match': True}
        self.assertEqual(self.repo.count_with_filters(filters), 1)
        self.assertEqual(self.repo.get_all(filters, page=1, limit=5)[0].objekbadanno, 'DG2000AB')

    def test_unknown_sort_falls_back_without_sql_interpolation(self):
        rows = self.repo.get_all({'status': '1'}, page=1, limit=5, ordering='not_a_column; DROP TABLE masterwp')
        self.assertEqual([row.idwp for row in rows], [3, 2, 1])


if __name__ == '__main__':
    unittest.main()
