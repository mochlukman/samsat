import argparse
import csv
from pathlib import Path

NEW_ROWS = [
    {
        "endpoint": "/api/v1/infopemda",
        "method": "POST",
        "description": "Insert data ke tabel infopemda.",
    },
    {
        "endpoint": "/api/v1/infopemda",
        "method": "GET",
        "description": "Ambil semua data dari tabel infopemda.",
    },
    {
        "endpoint": "/api/v1/infopemda/{pemdaid}",
        "method": "GET",
        "description": "Ambil data infopemda berdasarkan pemdaid.",
    },
    {
        "endpoint": "/api/v1/infopemda/{pemdaid}",
        "method": "PUT",
        "description": "Update data infopemda berdasarkan pemdaid.",
    },
    {
        "endpoint": "/api/v1/infopemda/{pemdaid}",
        "method": "DELETE",
        "description": "Hapus data infopemda berdasarkan pemdaid.",
    },
    {
        "endpoint": "/api/v1/jnsmodel",
        "method": "POST",
        "description": "Insert data ke tabel jnsmodel.",
    },
    {
        "endpoint": "/api/v1/jnsmodel",
        "method": "GET",
        "description": "Ambil semua data dari tabel jnsmodel.",
    },
    {
        "endpoint": "/api/v1/jnsmodel/{jnsmodelid}",
        "method": "GET",
        "description": "Ambil data jnsmodel berdasarkan jnsmodelid.",
    },
    {
        "endpoint": "/api/v1/jnsmodel/{jnsmodelid}",
        "method": "PUT",
        "description": "Update data jnsmodel berdasarkan jnsmodelid.",
    },
    {
        "endpoint": "/api/v1/jnsmodel/{jnsmodelid}",
        "method": "DELETE",
        "description": "Hapus data jnsmodel berdasarkan jnsmodelid.",
    },
    {
        "endpoint": "/api/v1/appuser/login",
        "method": "POST",
        "description": "Login AppUser dan mendapatkan token.",
    },
    {
        "endpoint": "/api/v1/appuser/logout",
        "method": "POST",
        "description": "Logout AppUser.",
    },
    {
        "endpoint": "/api/v1/appuser/me",
        "method": "GET",
        "description": "Ambil data AppUser yang sedang login.",
    },
    {
        "endpoint": "/api/v1/masterkabkota/dropdown",
        "method": "GET",
        "description": "Ambil data masterkabkota untuk dropdown (paginated).",
    },
    {
        "endpoint": "/api/v1/masterkabkota/transparansi",
        "method": "GET",
        "description": "Ambil data transparansi publik masterkabkota.",
    },
    {
        "endpoint": "/api/v1/masterwp/transparansi/total",
        "method": "GET",
        "description": "Ambil total objek pajak.",
    },
    {
        "endpoint": "/api/v1/masterwp/transparansi/by-kabkota",
        "method": "GET",
        "description": "Ambil objek pajak per kabkota.",
    },
    {
        "endpoint": "/api/v1/simeri/pendaftaran",
        "method": "GET",
        "description": "Ambil data pendaftaran dari SIM ERI.",
    },
]

DEFAULT_COLUMNS = [
    "endpoint",
    "method",
    "description",
    "status",
    "pic",
    "story_point",
    "sprint",
    "auto_unit_test_checklist",
    "auto_unit_test_command",
    "auto_unit_test_error",
]

ALLOWED_STATUSES = {"todo", "developed", "passed", "failed"}


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Update docs/tasks.csv metadata")
    parser.add_argument(
        "--csv-path",
        default=Path("docs/tasks.csv"),
        type=Path,
        help="Path to tasks CSV",
    )
    parser.add_argument(
        "--test-status",
        choices=["passed", "failed"],
        help="Optional test result status to apply",
    )
    parser.add_argument(
        "--test-error",
        default="",
        help="Optional error message for failed tests",
    )
    parser.add_argument(
        "--base-status",
        default="developed",
        help="Base status when normalizing existing rows",
    )
    parser.add_argument(
        "--auto-test-command",
        default="pytest",
        help="Command to run auto unit tests",
    )
    return parser.parse_args()


def normalize_row(row: dict[str, str], args: argparse.Namespace) -> dict[str, str]:
    normalized = {key: (row.get(key) or "").strip() for key in DEFAULT_COLUMNS}
    status = args.base_status
    if status not in ALLOWED_STATUSES:
        status = "developed"
    normalized["status"] = status
    normalized["auto_unit_test_checklist"] = normalized.get("auto_unit_test_checklist") or "yes"
    normalized["auto_unit_test_command"] = (
        normalized.get("auto_unit_test_command") or args.auto_test_command
    )
    normalized["auto_unit_test_error"] = normalized.get("auto_unit_test_error") or ""
    return normalized


def update_status_for_test(rows: list[dict[str, str]], args: argparse.Namespace) -> None:
    if not args.test_status:
        return
    for row in rows:
        row["status"] = args.test_status
        if args.test_status == "failed":
            row["auto_unit_test_error"] = args.test_error
        else:
            row["auto_unit_test_error"] = ""
        row["auto_unit_test_checklist"] = "yes"
        row["auto_unit_test_command"] = args.auto_test_command


def add_missing_rows(rows: list[dict[str, str]], args: argparse.Namespace) -> None:
    existing_keys = {(row["endpoint"], row["method"]) for row in rows}
    for item in NEW_ROWS:
        key = (item["endpoint"], item["method"])
        if key in existing_keys:
            continue
        row = {
            "endpoint": item["endpoint"],
            "method": item["method"],
            "description": item["description"],
            "status": args.base_status,
            "pic": "backend",
            "story_point": "1",
            "sprint": "sprint-1",
            "auto_unit_test_checklist": "yes",
            "auto_unit_test_command": args.auto_test_command,
            "auto_unit_test_error": "",
        }
        rows.append(row)
        existing_keys.add(key)


def main() -> None:
    args = parse_args()
    csv_path: Path = args.csv_path

    with csv_path.open("r", encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle)
        rows = [normalize_row(row, args) for row in reader]

    add_missing_rows(rows, args)
    update_status_for_test(rows, args)

    rows.sort(key=lambda row: (row["endpoint"], row["method"]))

    with csv_path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=DEFAULT_COLUMNS)
        writer.writeheader()
        writer.writerows(rows)


if __name__ == "__main__":
    main()
