"""Legacy app011 actions. Group CRUD flags and menu grants are checked separately."""
import re

MENU = "05.01."
OPERATORS = {"adminupt", "penerimaan", "administrator"}
READERS = OPERATORS | {"bapenda"}
WRITERS = {"POST": READERS, "PUT": READERS, "DELETE": OPERATORS}


def permits_setoran(role: str, method: str, path: str) -> bool:
    if method == "GET":
        return role in READERS
    if role not in WRITERS.get(method, ()):
        return False
    if method == "POST":
        return (
            path == "setoran-pajak" or bool(re.fullmatch(r"setoran-pajak/[0-9]+/detail", path))
        )
    return bool(re.fullmatch(r"setoran-pajak/[0-9]+", path))


def locked(header) -> bool:
    return bool(header.ntpd or header.statsts)


def editable(header) -> bool:
    return header.statbayar == "3" and not locked(header)
