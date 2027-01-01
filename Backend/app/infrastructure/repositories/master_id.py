from sqlalchemy import func, select, text
from sqlalchemy.orm import Session


def allocate_master_id(db: Session, model) -> int | None:
    """Allocate above existing IDs, retaining a sequence that is already ahead.

    The caller must insert and commit in this same transaction. The table lock
    serializes allocation and insertion, including concurrent ordinary inserts.
    Only ORM metadata is interpolated; user input never supplies identifiers.
    """
    bind = db.get_bind()
    if bind.dialect.name != "postgresql":
        return None
    table = model.__table__
    column = list(table.primary_key.columns)[0]
    table_sql = bind.dialect.identifier_preparer.format_table(table)
    db.execute(text(f"LOCK TABLE {table_sql} IN SHARE ROW EXCLUSIVE MODE"))
    maximum = db.execute(select(func.max(column))).scalar_one() or 0
    sequence = db.execute(
        text("SELECT pg_get_serial_sequence(:table_name, :column_name)"),
        {"table_name": table_sql, "column_name": column.name},
    ).scalar_one()
    if sequence is None:
        return maximum + 1
    candidate = db.execute(
        text("SELECT nextval(CAST(:sequence AS regclass))"),
        {"sequence": sequence},
    ).scalar_one()
    if candidate <= maximum:
        candidate = maximum + 1
        db.execute(
            text("SELECT setval(CAST(:sequence AS regclass), :value, true)"),
            {"sequence": sequence, "value": candidate},
        )
    return candidate
