"""Leaf grants from db/RBAC/new/approle.sql. Shared lookups keep their own policies."""

TRANSACTIONS = {
    "pendataan": "04.01.",
    "penetapan": "04.02.",
    "ketetapan": "04.03.",
    "pembayaran": "04.04.",
    "transaksi-penagihan": "04.05.",
    "hitung-tarif": "04.06.",
    "pengajuan": "04.07.",
    "surat-tagihan": "04.08.",
    "surat-teguran": "04.05.",
}

REPORTS = {
    "rekappenerimaan/wjb-pajak": "09.02.",
    "rekappenerimaan/tgk": "09.05.",
    "rekappenerimaan": ("04.09.", "05.02."),
    "setoranbpp": "05.03.",
    "realisasipendapatan": "05.04.",
    "realisasipendapatanwilayah": "05.04.",
    "datapemilik": "09.01.01.",
    "akhirpajak": "09.01.02.",
    "ranmorbaru": "09.01.03.",
    "mutasimasuk": "09.01.04.",
    "mutasikeluar": "09.01.05.",
    "datablokir": "09.01.06.",
    "datatunggakan": "09.01.07.",
    "indukteguran": "09.01.08.",
    "suratteguran": "09.01.08.",
    "daftarskp": "09.03.",
    "rekapitulasi": "09.04.",
    "induksemuatunggakan": "09.01.07.",
    "jasa-raharja": "09.07.",
    "piutang": "09.06.",
}


def form_menu(path: str):
    module, _, rest = path.removeprefix("/api/v1/").partition("/")
    if module == "report":
        if rest == "dashboard/upt":  # Dashboard filters each metric by its own grants.
            return None
        return REPORTS.get(rest) or REPORTS.get(rest.partition("/")[0], "09.02.")
    return TRANSACTIONS.get(module)
