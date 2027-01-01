"""Legacy SP_DJR download and SP_DJREST wire formats."""
import re

import httpx


def group_payments(rows, *, sending=False):
    grouped = {}
    # Repository orders by period end so the last record supplies the latest SKP.
    for row in rows:
        if row["batal"] and not sending:
            continue
        key = row["skp"] if sending else row["nopol"] or row["idwp"]
        current = dict(row)
        previous = grouped.get(key)
        if previous:
            for field in ("pokok", "denda"):
                current[field] += previous[field]
            starts = [r["masaawal"] for r in (current, previous) if r["masaawal"]]
            current["masaawal"] = min(starts, default=None)
        grouped[key] = current
    return list(grouped.values())


def category(row):
    kind = row["jnskendid"]
    match = re.match(r"Gol\s+(\w+)", row["gol"], re.I)
    code = match[1] if match else row["kode"]
    if code == "DP":
        return {"A01": "D2", "A02": "D3", "A03": "D4"}.get(kind, "D1")
    if code == "A":
        return {"E92": "A2", "E93": "A3", "E91": "A4"}.get(row["modelid"], "A1")
    if code == "EP":
        return "E1" if kind == "B02" else "E2"
    if code == "EU":
        return {"B02": "E3", "B01": "E4"}.get(kind, "E5")
    if code == "C1":
        return {"D03": "C2", "D02": "C3"}.get(kind, "C1")
    if code in ("B", "C2", "DU"):
        return {"B": "B4", "C2": "C4", "DU": "D5"}[code]
    return "F2" if kind == "C06" else "F4" if (row["cc"] or 0) > 2400 else "F1"


def fixed(value, width):
    raw = "" if value is None else str(value).strip()
    clean = re.sub(r"[^ -~]|[|]", " ", raw.replace(",", "."))
    return clean[:width].ljust(width)


def plate(value):
    raw = re.sub(r"\s+", "", value or "").upper()
    parts = re.fullmatch(r"([A-Z]{1,2})(\d{1,4})([A-Z]{0,3})", raw)
    if parts:
        return f"{parts[1]:2}{parts[2]:4}{parts[3]:3}"
    return fixed(raw, 9)


def amount(value):
    if value != int(value) or not 0 <= value <= 9999999:
        raise ValueError("Nominal di luar format Jasa Raharja.")
    return fixed(int(value), 7)


def record(r, day, office, *, annual=None):
    sending = annual is not None
    if not all((r["nopol"], r["masaawal"], r["masaakhir"], r["flowjr"],
                r["platjr"] is not None, len(str(r["skp"])) <= 8)):
        raise ValueError(f"Data SKP {r['skp']} tidak lengkap atau melebihi format JR.")
    paid = day.strftime("%Y%m%d")
    flag = "" if sending else "N" if r["kdplat"] == "M" else "Y"
    principal, fine = amount(r["pokok"]), amount(r["denda"])
    amounts = [principal, fine] + [amount(0)] * 9
    if sending and r["pokok"] not in annual:
        amounts[0], amounts[-1] = amounts[-1], principal
    nik = re.sub(r"[. ]", "", r["nikpemilik"] or "")
    return "".join([
        paid, office, plate(r["nopol"]), fixed(r["skp"], 8), fixed(flag, 17),
        r["masaawal"].strftime("%Y%m%d"), paid, plate(r["nopollama"]),
        r["masaakhir"].strftime("%Y%m%d"), fixed(r["platjr"], 1),
        fixed(r["jenis"] if sending else category(r), 3), fixed(r["kode"], 2),
        fixed(r["flowjr"], 1), *amounts, fixed(r["cc"] or 0, 5),
        fixed(r["norangka"], 25), fixed(r["nomesin"], 25), fixed(r["tahunbuat"], 4),
        fixed(r["nama"], 35), fixed(r["alamat"], 65), fixed(r["merk"], 25),
        office, fixed(r["warna"], 20), fixed(r["bbm"], 8), "JR", fixed(nik, 20),
        fixed("-" if (r["notelppemilik"] or "").strip() in ("", "-") else "", 20),
    ])


def payload(row, day, office, annual, unit):
    line = record(row, day, office, annual=annual)
    number = f"{line[14:16]}-{line[16:20].strip()}-{line[20:23]}"
    return f"{office}|{day:%d/%m/%Y}|{number}|{line}|MALUKU UTARA|{unit}"


def result_code(data):
    if isinstance(data, dict):
        for key, value in data.items():
            if key.upper() == "HASIL":
                return str(value).strip().split("|")[0]
            found = result_code(value)
            if found is not None:
                return found
    if isinstance(data, list):
        for value in data:
            found = result_code(value)
            if found is not None:
                return found
    return None


def submit(client, urls, items):
    # Retry explicit rejections only. An interrupted request may already have succeeded.
    sent = retried = 0
    pending = items
    for attempt, url in enumerate(urls):
        rejected = []
        for item in pending:
            try:
                response = client.get(httpx.URL(url).copy_set_param("params", item))
                response.raise_for_status()
                code = result_code(response.json())
            except (ValueError, httpx.HTTPError):
                code = None
            if not code or not code.isdigit():
                return dict(berhasil=sent, ulang=retried, gagal=len(items)-sent, terputus=True)
            if code == "0":
                sent += 1
                retried += attempt
            else:
                rejected.append(item)
        pending = rejected
    return dict(berhasil=sent, ulang=retried, gagal=len(pending), terputus=False)
