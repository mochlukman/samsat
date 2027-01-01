import { useEffect, useMemo, useState } from "react";
import { Edit, Filter, Plus, Save, Search, Trash2 } from "lucide-react";
import { useOutletContext } from "react-router-dom";
import { fetchMenuData } from "../../../data/services";
import { SectionCard, SortableHeader } from "../../../shared/ui";
import type { SortConfig } from "../../../shared/ui";
import type { MainLayoutOutletContext } from "../../layouts/MainLayout";

type ModuleColumn = {
  key: string;
  label: string;
  align?: "center";
  font?: "bold" | "mono";
};

type ModuleConfig = {
  columns: ModuleColumn[];
  data: Array<Record<string, string | number>>;
};

type DynamicModulePageProps = {
  title: string;
  moduleId: string;
};

const getFallbackConfig = (moduleId: string): ModuleConfig => {
  switch (moduleId) {
    case "setup-bendahara":
      return {
        columns: [
          { key: "id", label: "No", align: "center" },
          { key: "nip", label: "NIP" },
          { key: "nama", label: "Nama Bendahara" },
          { key: "jabatan", label: "Jabatan" },
          { key: "unit", label: "Unit Kerja" },
          { key: "status", label: "Status", align: "center" },
        ],
        data: [
          {
            id: 1,
            nip: "19810101 200501 2 001",
            nama: "Siti Rahma",
            jabatan: "Bendahara Penerimaan",
            unit: "UPT Surabaya Selatan",
            status: "Aktif",
          },
          {
            id: 2,
            nip: "19830505 200802 1 002",
            nama: "Budi Santoso",
            jabatan: "Bendahara Pengeluaran",
            unit: "UPT Sidoarjo",
            status: "Aktif",
          },
          {
            id: 3,
            nip: "19901212 201403 2 005",
            nama: "Dewi Lestari",
            jabatan: "Pembantu Bendahara",
            unit: "UPT Malang Kota",
            status: "Non Aktif",
          },
        ],
      };
    case "setup-bank":
      return {
        columns: [
          { key: "id", label: "No", align: "center" },
          { key: "kode", label: "Kode Bank" },
          { key: "nama", label: "Nama Bank" },
          { key: "cabang", label: "Cabang" },
          { key: "norek", label: "No. Rekening" },
          { key: "status", label: "Status", align: "center" },
        ],
        data: [
          {
            id: 1,
            kode: "001",
            nama: "BANK JATIM",
            cabang: "SURABAYA UTAMA",
            norek: "0011000555",
            status: "Aktif",
          },
          {
            id: 2,
            kode: "002",
            nama: "BANK BRI",
            cabang: "KCU SURABAYA",
            norek: "1234567890",
            status: "Aktif",
          },
          {
            id: 3,
            kode: "003",
            nama: "BANK BNI",
            cabang: "GRAHA PANGERAN",
            norek: "0987654321",
            status: "Aktif",
          },
        ],
      };
    case "setup-jenis-kendaraan":
      return {
        columns: [
          { key: "id", label: "No", align: "center" },
          { key: "kode", label: "Kode Jenis" },
          { key: "nama", label: "Jenis Kendaraan" },
          { key: "roda", label: "Jml Roda" },
          { key: "kategori", label: "Kategori" },
          { key: "status", label: "Status", align: "center" },
        ],
        data: [
          {
            id: 1,
            kode: "J01",
            nama: "SEPEDA MOTOR",
            roda: "2",
            kategori: "Penumpang",
            status: "Aktif",
          },
          {
            id: 2,
            kode: "J02",
            nama: "SEDAN",
            roda: "4",
            kategori: "Penumpang",
            status: "Aktif",
          },
          {
            id: 3,
            kode: "J03",
            nama: "JEEP",
            roda: "4",
            kategori: "Penumpang",
            status: "Aktif",
          },
          {
            id: 4,
            kode: "J05",
            nama: "TRUCK",
            roda: ">4",
            kategori: "Barang",
            status: "Aktif",
          },
        ],
      };
    default:
      return {
        columns: [
          { key: "id", label: "No", align: "center" },
          { key: "kode", label: "Kode" },
          { key: "nama", label: "Nama" },
          { key: "keterangan", label: "Keterangan" },
          { key: "status", label: "Status", align: "center" },
        ],
        data: Array.from({ length: 5 }, (_, index) => ({
          id: index + 1,
          kode: `KD-00${index + 1}`,
          nama: `Data Dummy ${index + 1}`,
          keterangan: `Keterangan untuk data ${index + 1}`,
          status: index % 2 === 0 ? "Aktif" : "Non Aktif",
        })),
      };
  }
};

export const DynamicModulePage = ({
  title,
  moduleId,
}: DynamicModulePageProps) => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>();
  const [viewMode, setViewMode] = useState<"list" | "form">("list");
  const [sortConfig, setSortConfig] = useState<SortConfig>({
    key: "id",
    direction: "asc",
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(5);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchField, setSearchField] = useState("all");
  const [matchExact, setMatchExact] = useState(false);
  const [kendaraanLokalOnly, setKendaraanLokalOnly] = useState(false);
  const [moduleConfig, setModuleConfig] = useState<ModuleConfig | null>(null);
  const searchFieldOptions = useMemo(
    () => [
      { label: "Semua", key: "all" },
      { label: "Nomor Polisi", key: "nopol" },
      { label: "Nomor Lama", key: "noLama" },
      { label: "Nama Pemilik", key: "pemilik" },
      { label: "NIK/KTP", key: "nik" },
      { label: "Alamat", key: "alamat" },
      { label: "Kelurahan", key: "kelurahan" },
      { label: "Kecamatan", key: "kecamatan" },
      { label: "Wilayah", key: "wilayah" },
      { label: "Nomor STNK", key: "noStnk" },
      { label: "No BPKB", key: "noBpkb" },
      { label: "Tgl Faktur", key: "tglFaktur" },
      { label: "Tgl Daftar", key: "tglDaftar" },
      { label: "No Rangka", key: "noRangka" },
      { label: "No Mesin", key: "noMesin" },
      { label: "Warna", key: "warna" },
    ],
    [],
  );

  const fallbackConfig = useMemo(() => getFallbackConfig(moduleId), [moduleId]);
  const activeConfig = moduleConfig ?? fallbackConfig;

  useEffect(() => {
    let isMounted = true;

    setModuleConfig(null);

    fetchMenuData<ModuleConfig>(moduleId)
      .then((data) => {
        if (isMounted) {
          setModuleConfig(data);
        }
      })
      .catch(() => {
        if (isMounted) {
          setModuleConfig(null);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [moduleId]);

  const [dataList, setDataList] = useState(activeConfig.data);

  useEffect(() => {
    setDataList(activeConfig.data);
  }, [activeConfig.data]);

  const handleSort = (key: string) => {
    let direction: SortConfig["direction"] = "asc";
    if (sortConfig.key === key && sortConfig.direction === "asc") {
      direction = "desc";
    }
    setSortConfig({ key, direction });
  };

  const filteredData = useMemo(() => {
    const sortedItems = [...dataList];
    if (sortConfig.key) {
      sortedItems.sort((a, b) => {
        const sortKey = sortConfig.key;
        const left = a[sortKey];
        const right = b[sortKey];
        if (left === right) return 0;
        if (left === undefined) return 1;
        if (right === undefined) return -1;
        return left < right
          ? sortConfig.direction === "asc"
            ? -1
            : 1
          : sortConfig.direction === "asc"
            ? 1
            : -1;
      });
    }
    const query = searchQuery.trim().toLowerCase();
    if (!query) {
      return sortedItems;
    }

    return sortedItems.filter((item) => {
      if (searchField !== "all") {
        const fieldValue = item[searchField];
        if (fieldValue === undefined || fieldValue === null) {
          return false;
        }
        const text = String(fieldValue).toLowerCase();
        return matchExact ? text === query : text.includes(query);
      }

      return Object.values(item).some((value) => {
        const text = String(value).toLowerCase();
        return matchExact ? text === query : text.includes(query);
      });
    });
  }, [dataList, sortConfig, searchQuery, searchField, matchExact]);

  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = filteredData.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(filteredData.length / itemsPerPage);
  const visiblePages = useMemo(() => {
    const maxVisible = 3;
    if (totalPages <= maxVisible) {
      return Array.from({ length: totalPages }, (_, idx) => idx + 1);
    }
    const start = Math.min(
      Math.max(1, currentPage - 1),
      totalPages - (maxVisible - 1),
    );
    return Array.from({ length: maxVisible }, (_, idx) => start + idx);
  }, [currentPage, totalPages]);
  const subtitleContent =
    moduleId === "kendaraan-master" ? (
      <div className="flex flex-wrap items-center gap-3">
        <span>{`Manajemen data ${title} aktif`}</span>
        <label className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider">
          <input
            type="checkbox"
            checked={kendaraanLokalOnly}
            onChange={(event) => setKendaraanLokalOnly(event.target.checked)}
            className="w-4 h-4 accent-blue-600"
          />
          Kendaraan Lokal
        </label>
      </div>
    ) : (
      `Manajemen data ${title} aktif`
    );
  const showFormSearch = moduleId === "kendaraan-master";

  if (viewMode === "form") {
    return (
      <div className="space-y-6">
        {showFormSearch ? (
          <div
            className={`p-4 rounded-lg border flex flex-col sm:flex-row justify-between items-center gap-4 ${
              isDarkMode
                ? "bg-slate-800 border-slate-700"
                : "bg-white border-gray-200"
            }`}
          >
            <div className="flex gap-2 w-full sm:w-auto">
              <select
                value={searchField}
                onChange={(event) => setSearchField(event.target.value)}
                className={`search-param-select px-3 py-2 w-full sm:w-48 border rounded-md text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500 ${
                  isDarkMode
                    ? "bg-slate-900 border-slate-600 text-white"
                    : "bg-gray-50 border-gray-300 text-gray-700"
                }`}
              >
                {searchFieldOptions.map((option) => (
                  <option key={option.key} value={option.key}>
                    {option.label}
                  </option>
                ))}
              </select>
              <div className="relative w-full sm:w-64">
                <Search
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                  size={16}
                />
                <input
                  type="text"
                  placeholder={`Cari data ${title}...`}
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  className={`pl-10 pr-4 py-2 w-full border rounded-md text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? "bg-slate-900 border-slate-600 text-white"
                      : "bg-gray-50 border-gray-300"
                  }`}
                />
              </div>
              <button
                className={`p-2 border rounded-md ${
                  isDarkMode ? "border-slate-600" : "border-gray-300"
                }`}
              >
                <Filter size={18} />
              </button>
              <label
                className={`flex items-center gap-2 text-xs font-bold uppercase tracking-wider ${
                  isDarkMode ? "text-slate-300" : "text-gray-500"
                }`}
              >
                <input
                  type="checkbox"
                  checked={matchExact}
                  onChange={(event) => setMatchExact(event.target.checked)}
                  className="w-4 h-4 accent-blue-600"
                />
                Match
              </label>
            </div>
          </div>
        ) : null}
        <SectionCard
          title={`Input Data ${title}`}
          subtitle="Formulir entri data baru"
          isDarkMode={isDarkMode}
        >
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {activeConfig.columns
                .filter((col) => col.key !== "id" && col.key !== "status")
                .map((col) => (
                  <div key={col.key}>
                    <label className="block text-xs font-bold uppercase text-gray-500 mb-1">
                      {col.label}
                    </label>
                    <input
                      type="text"
                      className={`w-full p-2.5 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500 ${
                        isDarkMode
                          ? "bg-slate-700 border-slate-600 text-white"
                          : "bg-white border-gray-300"
                      }`}
                      placeholder={`Masukkan ${col.label}`}
                    />
                  </div>
                ))}
              <div className="md:col-span-2">
                <label className="block text-xs font-bold uppercase text-gray-500 mb-2">
                  Status
                </label>
                <div className="flex gap-4 mt-2">
                  <label
                    className={`inline-flex items-center text-sm ${
                      isDarkMode ? "text-white" : "text-gray-700"
                    }`}
                  >
                    <input
                      type="radio"
                      name="status"
                      value="Aktif"
                      defaultChecked
                      className="mr-2"
                    />{" "}
                    Aktif
                  </label>
                  <label
                    className={`inline-flex items-center text-sm ${
                      isDarkMode ? "text-white" : "text-gray-700"
                    }`}
                  >
                    <input
                      type="radio"
                      name="status"
                      value="Non Aktif"
                      className="mr-2"
                    />{" "}
                    Non Aktif
                  </label>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-4 border-t border-gray-100 dark:border-slate-700">
              <button
                onClick={() => setViewMode("list")}
                className="px-4 py-2 font-bold text-gray-500 hover:bg-gray-100 rounded-md transition-colors"
              >
                Batalkan
              </button>
              <button className="px-6 py-2 bg-blue-600 text-white rounded-md font-bold hover:bg-blue-700 transition-colors flex items-center gap-2">
                <Save size={16} /> Simpan Data
              </button>
            </div>
          </div>
        </SectionCard>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div
        className={`p-4 rounded-lg border flex flex-col sm:flex-row justify-between items-center gap-4 ${
          isDarkMode
            ? "bg-slate-800 border-slate-700"
            : "bg-white border-gray-200"
        }`}
      >
        <div className="flex gap-2 w-full sm:w-auto">
          <select
            value={searchField}
            onChange={(event) => setSearchField(event.target.value)}
            className={`search-param-select px-3 py-2 w-full sm:w-48 border rounded-md text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500 ${
              isDarkMode
                ? "bg-slate-900 border-slate-600 text-white"
                : "bg-gray-50 border-gray-300 text-gray-700"
            }`}
          >
            {searchFieldOptions.map((option) => (
              <option key={option.key} value={option.key}>
                {option.label}
              </option>
            ))}
          </select>
          <div className="relative w-full sm:w-64">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              size={16}
            />
            <input
              type="text"
              placeholder={`Cari data ${title}...`}
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              className={`pl-10 pr-4 py-2 w-full border rounded-md text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
                isDarkMode
                  ? "bg-slate-900 border-slate-600 text-white"
                  : "bg-gray-50 border-gray-300"
              }`}
            />
          </div>
          <button
            className={`p-2 border rounded-md ${
              isDarkMode ? "border-slate-600" : "border-gray-300"
            }`}
          >
            <Filter size={18} />
          </button>
          <label
            className={`flex items-center gap-2 text-xs font-bold uppercase tracking-wider ${
              isDarkMode ? "text-slate-300" : "text-gray-500"
            }`}
          >
            <input
              type="checkbox"
              checked={matchExact}
              onChange={(event) => setMatchExact(event.target.checked)}
              className="w-4 h-4 accent-blue-600"
            />
            Match
          </label>
        </div>
        <button
          onClick={() => setViewMode("form")}
          className="px-4 py-2 bg-blue-600 text-white rounded-md font-bold text-sm hover:bg-blue-700 transition-colors flex items-center gap-2"
        >
          <Plus size={16} /> Tambah Data
        </button>
      </div>

      <SectionCard
        title={`Daftar ${title}`}
        subtitle={subtitleContent}
        noPadding
        isDarkMode={isDarkMode}
        action={
          <div
            className={`flex items-center gap-2 text-xs font-bold ${
              isDarkMode ? "text-gray-400" : "text-gray-500"
            }`}
          >
            <span>Tampilkan</span>
            <select
              value={itemsPerPage}
              onChange={(event) => {
                setItemsPerPage(Number(event.target.value));
                setCurrentPage(1);
              }}
              className={`border rounded p-1 text-xs focus:ring-1 focus:ring-blue-500 outline-none cursor-pointer ${
                isDarkMode
                  ? "bg-slate-700 border-slate-600 text-white"
                  : "bg-white border-gray-300 text-gray-700"
              }`}
            >
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={20}>20</option>
            </select>
            <span>entri</span>
          </div>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead
              className={`text-xs uppercase font-bold ${
                isDarkMode
                  ? "bg-slate-700 text-gray-300"
                  : "bg-gray-50 text-gray-500"
              } border-b ${
                isDarkMode ? "border-slate-600" : "border-gray-200"
              }`}
            >
              <tr>
                {activeConfig.columns.map((col) => (
                  <SortableHeader
                    key={col.key}
                    className={col.align === "center" ? "text-center" : ""}
                    label={col.label}
                    sortKey={col.key}
                    currentSort={sortConfig}
                    onSort={handleSort}
                  />
                ))}
                <th className="px-6 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody
              className={`divide-y ${
                isDarkMode ? "divide-slate-700" : "divide-gray-100"
              }`}
            >
              {currentItems.map((item, idx) => (
                <tr
                  key={Number(item.id) ?? idx}
                  className={`hover:${
                    isDarkMode ? "bg-slate-700" : "bg-gray-50"
                  } transition-colors`}
                >
                  {activeConfig.columns.map((col) => (
                    <td
                      key={col.key}
                      className={`px-6 py-4 ${
                        col.align === "center" ? "text-center" : ""
                      } text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                    >
                      {col.key === "id" ? (
                        indexOfFirstItem + idx + 1
                      ) : col.key === "status" ? (
                        <span
                          className={`px-2 py-1 rounded-full font-bold ${
                            item.status === "Aktif"
                              ? "bg-green-100 text-green-700"
                              : "bg-orange-100 text-orange-700"
                          }`}
                        >
                          {String(item.status)}
                        </span>
                      ) : (
                        <span
                          className={
                            col.font === "bold"
                              ? "font-bold text-gray-800 dark:text-white"
                              : col.font === "mono"
                                ? "font-mono text-blue-600"
                                : ""
                          }
                        >
                          {String(item[col.key])}
                        </span>
                      )}
                    </td>
                  ))}
                  {/* Cari bagian ini di dalam tbody dataList.map */}
                  <td className="px-6 py-4 text-right">
                    <div className="flex justify-end items-center gap-1">
                      {/* Tombol Edit - Menggunakan warna Amber/Oranye agar kontras */}
                      <button
                        className={`p-2 rounded-lg transition-all duration-200 group ${
                          isDarkMode
                            ? "text-amber-400 hover:text-amber-400/10"
                            : "text-black-600 hover:bg-black-50"
                        }`}
                        title="Edit Data"
                      >
                        <Edit
                          size={18}
                          className="group-hover:scale-110 transition-transform"
                        />
                      </button>

                      {/* Tombol Hapus - Menggunakan warna Merah yang cerah di dark mode */}
                      <button
                        className={`p-2 rounded-lg transition-all duration-200 group ${
                          isDarkMode
                            ? "text-red-400 hover:bg-red-400/10"
                            : "text-red-600 hover:bg-red-50"
                        }`}
                        title="Hapus Data"
                      >
                        <Trash2
                          size={18}
                          className="group-hover:scale-110 transition-transform"
                        />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div
          className={`px-6 py-4 border-t flex justify-between items-center ${
            isDarkMode ? "border-slate-700" : "border-gray-100"
          }`}
        >
          <span className="text-xs text-gray-500 font-medium">
            Menampilkan {currentItems.length > 0 ? indexOfFirstItem + 1 : 0} -{" "}
            {Math.min(indexOfLastItem, filteredData.length)} dari{" "}
            {filteredData.length} data
          </span>
          <div className="flex gap-1 items-center">
            <button
              onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
              className={`px-3 py-1 text-xs font-bold rounded border ${
                isDarkMode
                  ? "border-slate-600 text-gray-400"
                  : "border-gray-300 text-gray-600"
              } disabled:opacity-50`}
            >
              Prev
            </button>
            {visiblePages.map((page) => (
              <button
                key={page}
                onClick={() => setCurrentPage(page)}
                className={`px-3 py-1 text-xs font-bold rounded border ${
                  page === currentPage
                    ? "bg-blue-600 text-white border-blue-600"
                    : isDarkMode
                      ? "border-slate-600 text-gray-300"
                      : "border-gray-300 text-gray-600"
                }`}
              >
                {page}
              </button>
            ))}
            <button
              onClick={() =>
                setCurrentPage(Math.min(totalPages, currentPage + 1))
              }
              disabled={currentPage === totalPages}
              className={`px-3 py-1 text-xs font-bold rounded border ${
                isDarkMode
                  ? "border-slate-600 text-gray-400"
                  : "border-gray-300 text-gray-600"
              } disabled:opacity-50`}
            >
              Next
            </button>
          </div>
        </div>
      </SectionCard>
    </div>
  );
};
