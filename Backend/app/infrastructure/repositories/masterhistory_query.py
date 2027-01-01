from app.infrastructure.repositories.masterhistory_repository_impl import history_filters
from sqlalchemy import String, case, cast, func, select, tuple_
from sqlalchemy.orm import aliased

from app.infrastructure.orm.models import MasterHistory, JnsHist


def history_fields(model=MasterHistory):
    obj = func.upper(func.regexp_replace(func.coalesce(model.objekbadanno, ''), r'\s+', '', 'g'))
    combined = func.upper(func.regexp_replace(
        func.coalesce(model.kodepolisi, '') + obj + func.coalesce(model.kodelokasi, ''),
        r'\s+', '', 'g'))
    owner = func.coalesce(func.nullif(func.trim(model.namapemilik), ''), model.namabadan)
    return {
        'nopol': case((obj.op('~')(r'^[A-Z]+[0-9]+[A-Z0-9]*$'), obj), else_=combined),
        'tnk': model.kdplat, 'pemilik': owner, 'wilayah': model.alamat,
        'noLama': model.nopollama, 'jenis': func.coalesce(JnsHist.nmhist, model.kdhist),
        'update': func.coalesce(model.dateupdhist, func.timezone('Asia/Jakarta', model.updated_at)),
        'rangka': model.norangka, 'mesin': model.nomesin, 'blokir': model.keteblokir,
        'nik': func.coalesce(model.nikpemilik, cast(model.idktp, String)),
        'alamat': model.alamat, 'kelurahan': model.idkelurahan,
        'kecamatan': model.idkecamatan, 'noStnk': model.nostnkb,
        'noBpkb': model.nobpkb, 'tglFaktur': model.tgljualbeli,
        'tglDaftar': model.tgldaftar, 'noRangka': model.norangka,
        'noMesin': model.nomesin, 'warna': model.warna,
    }


def query_history(db, *, scope=None, page, limit, search='', search_field='nopol',
                  match_exact=False, sort_by='update', sort_direction='desc', nopol=None,
                  latest_per_nopol=False, include_total=True, count_only=False):
    fields = history_fields()
    query = db.query(MasterHistory, JnsHist.nmhist).outerjoin(
        JnsHist, MasterHistory.kdhist == JnsHist.kdhist
    )
    query = query.filter(*history_filters(scope))
    if latest_per_nopol and not nopol:
        # Choose the latest snapshot before filtering, counting, and pagination.
        # The detail request keeps every history belonging to the selected plate.
        if sort_by == 'update' and sort_direction == 'desc':
            newer = aliased(MasterHistory, name='newer_history')
            newer_fields = history_fields(newer)
            # Walk newest records first; the plate index checks whether each has a newer sibling.
            # This avoids sorting all distinct plates before returning the first page.
            has_newer = select(1).select_from(newer).where(
                *history_filters(scope, newer),
                newer_fields['nopol'] == fields['nopol'],
                tuple_(newer_fields['update'], newer.idhistory) > tuple_(fields['update'], MasterHistory.idhistory),
            ).correlate(MasterHistory).exists()
            query = query.filter(~has_newer)
        else:
            latest = select(MasterHistory.idhistory.label('idhistory')).distinct(
                fields['nopol']
            ).where(*history_filters(scope)).order_by(
                fields['nopol'], fields['update'].desc().nullslast(), MasterHistory.idhistory.desc()
            ).subquery()
            query = query.join(latest, MasterHistory.idhistory == latest.c.idhistory)
    if nopol:
        query = query.filter(fields['nopol'] == ''.join(nopol.split()).upper())
    if search.strip():
        value = search.strip()
        if search_field == 'nopol':
            value = ''.join(value.split()).upper()
        column = cast(fields[search_field], String)
        # contains(autoescape=True) treats user % and _ as literal characters.
        query = query.filter(func.lower(column) == value.lower() if match_exact
                             else func.lower(column).contains(value.lower(), autoescape=True))
    total = None
    if include_total or count_only:
        if latest_per_nopol and not nopol and not search.strip():
            # Counting unique plates does not require sorting and joining all latest snapshots.
            total = db.query(func.count(func.distinct(fields['nopol']))).filter(*history_filters(scope)).scalar()
        else:
            total = query.order_by(None).count()
    if count_only:
        return total, []
    order = fields[sort_by]
    order = order.asc().nullslast() if sort_direction == 'asc' else order.desc().nullslast()
    tie_order = MasterHistory.idhistory.asc() if sort_direction == 'asc' else MasterHistory.idhistory.desc()
    fetch_limit = limit if include_total else limit + 1
    records = query.order_by(order, tie_order).offset((page - 1) * limit).limit(fetch_limit).all()
    return total, records
