import { vehicleAllowed } from "../../../shared/auth/vehicle";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Edit, Search } from "lucide-react";
import { useLocation, useNavigate, useOutletContext } from "react-router-dom";
import type { MainLayoutOutletContext } from "../../layouts/MainLayout";
import { SectionCard } from "../../../shared/ui";
import { masterWpApi } from "../../../Api/masterwp";
import type { ApiError } from "../../../Api/http";
import type { MasterWp } from "../../../Api/masterwp";
import { jnsKendaraanApi } from "../../../Api/jnskendaraan";
import {
  getStoredAccess,
  isPoliceRole,
} from "../../../shared/auth/access";

export const KendaraanMutasiKeluarPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>();
  const navigate = useNavigate();
  const location = useLocation();
  const [objekBadanNo, setObjekBadanNo] = useState("");
  const [items, setItems] = useState<MasterWp[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [flashMessage, setFlashMessage] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);
  const [jnsKendaraanById, setJnsKendaraanById] = useState<
    Record<string, string>
  >({});

  const access = getStoredAccess();
  const isPoliceGroup = isPoliceRole(access?.kdgroup);

  const canSearch = /[a-z0-9]/i.test(objekBadanNo) && !isLoading;

  const normalizeError = (error: unknown) => {
    if (typeof error === "object" && error !== null) {
      const apiError = error as Partial<ApiError>;
      if (
        typeof apiError.message === "string" &&
        apiError.message.trim() !== ""
      )
        return apiError.message;
      if (typeof apiError.status === "number")
        return `Request gagal (${apiError.status})`;
    }
    return "Terjadi kesalahan saat mengambil data.";
  };

  const runSearch = useCallback(async (nopol: string) => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const result = await masterWpApi.mutasiKeluar({ objekbadanno: nopol.trim() });
      setItems(result.items);
    } catch (error) {
      setItems([]);
      setErrorMessage(normalizeError(error));
    } finally {
      setSearched(true);
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const state = location.state as unknown as {
      validated?: boolean;
      objekbadanno?: unknown;
      message?: unknown;
    } | null;
    if (!state?.validated) return;
    const nopol =
      typeof state.objekbadanno === "string" ? state.objekbadanno.trim() : "";
    const message =
      typeof state.message === "string" && state.message.trim()
        ? state.message.trim()
        : "Data kendaraan berhasil tervalidasi.";
    setFlashMessage(message);
    if (nopol) {
      setObjekBadanNo(nopol);
      void runSearch(nopol);
    }
    navigate(".", { replace: true, state: null });
  }, [location.state, navigate, runSearch]);

  const readString = (value: unknown): string | null => {
    if (value === null || value === undefined) return null;
    if (typeof value === "string") {
      const trimmed = value.trim();
      return trimmed === "" ? null : trimmed;
    }
    const str = String(value).trim();
    return str === "" ? null : str;
  };

  const pickField = (item: MasterWp, keys: string[]): string | null => {
    const raw = item as unknown as Record<string, unknown>;
    for (const key of keys) {
      if (!(key in raw)) continue;
      const value = readString(raw[key]);
      if (value) return value;
    }
    return null;
  };

  useEffect(() => {
    const ids = new Set<string>();
    for (const item of items) {
      const id =
        (typeof item.jnskendid === "string" ? item.jnskendid.trim() : "") ||
        (typeof item.idjnsd === "string" ? item.idjnsd.trim() : "");
      if (id) ids.add(id);
    }

    const missing = Array.from(ids).filter((id) => !(id in jnsKendaraanById));
    if (missing.length === 0) return;

    const ac = new AbortController();
    void (async () => {
      try {
        const pairs = await Promise.all(
          missing.map(async (id) => {
            try {
              const result = await jnsKendaraanApi.getById(id, {
                signal: ac.signal,
              });
              const label =
                typeof result?.jnskend === "string"
                  ? result.jnskend.trim()
                  : "";
              return label ? ([id, label] as const) : null;
            } catch {
              return null;
            }
          }),
        );
        if (ac.signal.aborted) return;
        const next: Record<string, string> = {};
        for (const pair of pairs) {
          if (!pair) continue;
          const [id, label] = pair;
          next[id] = label;
        }
        if (Object.keys(next).length === 0) return;
        setJnsKendaraanById((prev) => ({ ...prev, ...next }));
      } catch {
        // ignore
      }
    })();

    return () => ac.abort();
  }, [items, jnsKendaraanById]);

  const columns = useMemo(
    () => [
      { key: "no_polisi", label: "No. Polisi" },
      { key: "tnk", label: "TNK" },
      { key: "pemilik", label: "Pemilik" },
      { key: "wilayah", label: "Wilayah" },
      { key: "no_lama", label: "No. Lama" },
      { key: "jenis", label: "Jenis" },
      { key: "tgl_validasi_upt", label: "Tgl Validasi UPT" },
      ...(isPoliceGroup
        ? [{ key: "tgl_validasi_kepolisian", label: "Tgl Validasi Kepolisian" }]
        : []),
    ],
    [isPoliceGroup],
  );

  const resolveJenisKendaraan = (item: MasterWp): string => {
    const id =
      (typeof item.jnskendid === "string" ? item.jnskendid.trim() : "") ||
      (typeof item.idjnsd === "string" ? item.idjnsd.trim() : "");
    const mapped = id ? jnsKendaraanById[id] : undefined;
    if (typeof mapped === "string" && mapped.trim() !== "")
      return mapped.trim();

    const fallback =
      pickField(item, ["jnskend", "jenis_kendaraan", "jenis"]) ??
      (id ? id : null);
    return fallback ?? "-";
  };

  return (
    <div className="p-4">
      <SectionCard
        title="Mutasi Keluar"
        subtitle="Masukkan nomor polisi lengkap atau sebagian untuk melihat hingga 10 kendaraan."
        isDarkMode={isDarkMode}
      >
        <div className="flex flex-col gap-3">
          <div className="flex gap-2 w-full sm:w-auto items-center">
            <div className="relative w-full sm:w-80">
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                size={16}
              />
              <input
                type="text"
                placeholder="Cari nomor polisi, misalnya DG5889NU"
                aria-label="Cari Nomor Polisi"
                value={objekBadanNo}
                onChange={(event) => {
                  setObjekBadanNo(event.target.value);
                  setSearched(false);
                  setItems([]);
                  setErrorMessage(null);
                }}
                readOnly={isLoading}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && canSearch) void runSearch(objekBadanNo);
                }}
                className={`pl-10 pr-4 py-2 w-full border rounded-md text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
                  isDarkMode
                    ? "bg-slate-900 border-slate-600 text-white"
                    : "bg-gray-50 border-gray-300"
                }`}
              />
            </div>
            <button
              type="button"
              onClick={() => void runSearch(objekBadanNo)}
              disabled={!canSearch}
              className={`px-4 py-2 rounded-md font-bold text-sm transition-colors flex items-center gap-2 ${
                !canSearch
                  ? isDarkMode
                    ? "bg-slate-700 text-slate-400"
                    : "bg-gray-200 text-gray-500"
                  : "bg-blue-600 text-white hover:bg-blue-700"
              }`}
              title="Cari"
            >
              <Search size={16} /> Cari
            </button>
          </div>

          {errorMessage ? (
            <div className="text-sm text-red-500 font-semibold">
              {errorMessage}
            </div>
          ) : null}
          {flashMessage ? (
            <div className="text-sm text-green-600 font-semibold">
              {flashMessage}
            </div>
          ) : null}

          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead
                className={`text-xs uppercase font-bold ${
                  isDarkMode
                    ? "bg-slate-700 text-gray-300"
                    : "bg-gray-50 text-gray-500"
                } border-b ${isDarkMode ? "border-slate-600" : "border-gray-200"}`}
              >
                <tr>
                  <th className="px-6 py-3 text-center">No</th>
                  {columns.map((col) => (
                    <th key={col.key} className="px-6 py-3">
                      {col.label}
                    </th>
                  ))}
                  <th className="px-6 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody
                className={`divide-y ${isDarkMode ? "divide-slate-700" : "divide-gray-100"}`}
              >
                {isLoading ? (
                  <tr>
                    <td
                      colSpan={columns.length + 2}
                      className={`px-6 py-6 text-sm ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                    >
                      Memuat data...
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={columns.length + 2}
                      className={`px-6 py-6 text-sm ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                    >
                      {searched && !errorMessage
                        ? "Data tidak ditemukan."
                        : "Masukkan nomor polisi lalu tekan Enter atau klik Cari."}
                    </td>
                  </tr>
                ) : (
                  items.map((item, idx) => {
                    const noPolisi = item.objekbadanno ?? "-";
                    const tnk = item.kdplat ?? "-";
                    const pemilik = item.namabadan ?? item.namapemilik ?? "-";
                    const wilayah =
                      item.nmkabkota ??
                      item.kodelokasi ??
                      item.kodepolisi ??
                      "-";
                    const noLama = item.nopollama ?? "-";
                    const jenis = resolveJenisKendaraan(item);
                    const itemIdwp = item.idwp;
                    const canEdit =
                      (isPoliceGroup || vehicleAllowed("approve")) &&
                      itemIdwp !== null &&
                      itemIdwp !== undefined &&
                      String(itemIdwp).trim() !== "";
                    const tglValidasiUpt =
                      pickField(item, [
                        "tglvaliduptout",
                        "tgl_validuptout",
                        "tgl_validasi_upt",
                        "tglvalidasiupt",
                        "tglvalidasi_upt",
                        "tglvalidasi",
                        "tgl_validasi",
                      ]) ?? null;
                    const tglValidasiPol =
                      pickField(item, [
                        "tglvalidpolout",
                        "tgl_validpolout",
                        "tgl_validasi_pol",
                        "tglvalidasipol",
                      ]) ?? null;

                    return (
                      <tr
                        key={String(item.idwp ?? item.objekbadanno ?? idx)}
                        className={`hover:${isDarkMode ? "bg-slate-700" : "bg-gray-50"} transition-colors`}
                      >
                        <td
                          className={`px-6 py-4 text-center text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                        >
                          {idx + 1}
                        </td>
                        <td
                          className={`px-6 py-4 text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                        >
                            {noPolisi}
                        </td>
                        <td
                          className={`px-6 py-4 text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                        >
                          {tnk}
                        </td>
                        <td
                          className={`px-6 py-4 text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                        >
                          {pemilik}
                        </td>
                        <td
                          className={`px-6 py-4 text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                        >
                          {wilayah}
                        </td>
                        <td
                          className={`px-6 py-4 text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                        >
                          {noLama}
                        </td>
                        <td
                          className={`px-6 py-4 text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                        >
                          {jenis}
                        </td>
                        <td
                          className={`px-6 py-4 text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                        >
                          {item.idklasifikasi === "00" ? tglValidasiUpt || "Sudah divalidasi" : "Belum divalidasi"}
                        </td>
                        {isPoliceGroup ? (
                          <td
                            className={`px-6 py-4 text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                          >
                            {tglValidasiPol ? tglValidasiPol : "Kosong"}
                          </td>
                        ) : null}
                        <td className="px-6 py-4 text-right">
                          <div className="flex justify-end items-center gap-1">
                            <button
                              type="button"
                              disabled={!canEdit}
                              className={`p-2 rounded-lg transition-all duration-200 group ${
                                isDarkMode
                                  ? "text-amber-400 hover:bg-amber-400/10"
                                  : "text-amber-600 hover:bg-amber-50"
                              } disabled:opacity-50 disabled:cursor-not-allowed`}
                              title="Edit Data"
                              onClick={() => {
                                if (!canEdit) return;
                                const target = isPoliceGroup
                                  ? `/kendaraan/kendaraan-mutasi-keluar-kepolisian/${String(itemIdwp)}`
                                  : `/kendaraan/kendaraan-mutasi-keluar/${String(itemIdwp)}`;
                                navigate(target);
                              }}
                            >
                              <Edit
                                size={18}
                                className="group-hover:scale-110 transition-transform"
                              />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </SectionCard>
    </div>
  );
};
