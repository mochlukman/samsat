# app/core/swdkllj.py
from decimal import Decimal
from typing import Dict, TypedDict

class SWDKLLJTariff(TypedDict):
    swdkllj: Decimal
    kartu: Decimal
    total: Decimal

SWDKLLJ_FEE_MAP: Dict[str, SWDKLLJTariff] = {
    "A":  {"swdkllj": Decimal("0"),      "kartu": Decimal("3000"), "total": Decimal("3000")},
    "B":  {"swdkllj": Decimal("20000"),  "kartu": Decimal("3000"), "total": Decimal("23000")},
    "C1": {"swdkllj": Decimal("32000"),  "kartu": Decimal("3000"), "total": Decimal("35000")},
    "C2": {"swdkllj": Decimal("80000"),  "kartu": Decimal("3000"), "total": Decimal("83000")},
    "DP": {"swdkllj": Decimal("140000"), "kartu": Decimal("3000"), "total": Decimal("143000")},
    "DU": {"swdkllj": Decimal("70000"),  "kartu": Decimal("3000"), "total": Decimal("73000")},
    "EP": {"swdkllj": Decimal("150000"), "kartu": Decimal("3000"), "total": Decimal("153000")},
    "EU": {"swdkllj": Decimal("87000"),  "kartu": Decimal("3000"), "total": Decimal("90000")},
    "F":  {"swdkllj": Decimal("160000"), "kartu": Decimal("3000"), "total": Decimal("163000")},
}

def get_swdkllj_by_kodejr(kodejr: str) -> SWDKLLJTariff:
    return SWDKLLJ_FEE_MAP.get(
        kodejr.upper() if kodejr else "", 
        {"swdkllj": Decimal("0"), "kartu": Decimal("3000"), "total": Decimal("3000")}
    )
