import { Eye, EyeOff, Save } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import type { AppGroupUserRead } from "../../../../Api/appgroupuser";
import { appGroupUserApi } from "../../../../Api/appgroupuser";
import type { AppUserCreateRequest } from "../../../../Api/appuser";
import {
  appUserApi,
  getStoredAuth,
  getStoredUserId,
} from "../../../../Api/appuser";
import { getErrorMessage } from "../../../../shared/helpers";
import { AppDialog, SavingOverlay, SectionCard } from "../../../../shared/ui";
import type { MainLayoutOutletContext } from "../../../layouts/MainLayout";
import { PegawaiSelect } from "./PegawaiSelect";
import { UptSelect } from "./UptSelect";

const toString = (value: unknown) => String(value ?? "").trim();

type DialogState = {
  title: string;
  message: string;
  variant: "info" | "success" | "warning" | "error";
  showCancel?: boolean;
  confirmText?: string;
  cancelText?: string;
  onConfirm?: (() => void) | null;
};

type FormState = {
  userid: string;
  kdgroup: string;
  nama: string;
  idpeg: string;
  idupt: string;
  masaaktif: string;
  pwd: string;
  pwdConfirm: string;
  statusActive: boolean;
  updated_by: string;
};

const buildInitialState = (): FormState => ({
  userid: "",
  kdgroup: "",
  nama: "",
  idpeg: "",
  idupt: "",
  masaaktif: "",
  pwd: "",
  pwdConfirm: "",
  statusActive: true,
  updated_by: "",
});

const toNullableNumber = (value: string) => {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
};

const toIsoDateTimeOrNull = (dateValue: string) => {
  const trimmed = dateValue.trim();
  if (!trimmed) return null;
  const parsed = new Date(`${trimmed}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) ? parsed.toISOString() : null;
};

export const FormUserAplikasi = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [touched, setTouched] = useState<
    Partial<Record<"userid" | "kdgroup" | "nama" | "pwd" | "pwdConfirm", boolean>>
  >({});
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [groups, setGroups] = useState<AppGroupUserRead[]>([]);
  const [formState, setFormState] = useState<FormState>(() =>
    buildInitialState(),
  );
  const [showPwd, setShowPwd] = useState(false);
  const [showPwdConfirm, setShowPwdConfirm] = useState(false);

  const headerClass = useMemo(
    () =>
      `block text-xs font-bold mb-1 ${isDarkMode ? "text-gray-300" : "text-gray-700"}`,
    [isDarkMode],
  );

  const inputClass = useMemo(
    () =>
      `w-full px-3 py-2 rounded-md border text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
        isDarkMode
          ? "bg-slate-900 border-slate-600 text-white"
          : "bg-gray-50 border-gray-300"
      }`,
    [isDarkMode],
  );

  useEffect(() => {
    const auth = getStoredAuth();
    if (!auth) return;
    const loadGroups = async () => {
      try {
        const data = await appGroupUserApi.list(auth);
        setGroups(data);
      } catch {
        setGroups([]);
      }
    };
    void loadGroups();
  }, []);

  const closeDialog = () => setDialog(null);

  const showError = (title: string, message: string) =>
    setDialog({ title, message, variant: "error", onConfirm: null });

  const showSuccess = (
    title: string,
    message: string,
    onConfirm?: () => void,
  ) =>
    setDialog({
      title,
      message,
      variant: "success",
      onConfirm: onConfirm ?? null,
    });

  const showWarningConfirm = (
    title: string,
    message: string,
    onConfirm: () => void,
  ) =>
    setDialog({
      title,
      message,
      variant: "warning",
      showCancel: true,
      confirmText: "Ya",
      cancelText: "Batal",
      onConfirm,
    });

  const validationErrors = useMemo(() => {
    const next: Partial<
      Record<"userid" | "kdgroup" | "nama" | "pwd" | "pwdConfirm", string>
    > = {};

    if (!formState.userid.trim()) next.userid = "User ID wajib diisi.";
    if (!formState.kdgroup.trim()) next.kdgroup = "Group User wajib dipilih.";
    if (!formState.nama.trim()) next.nama = "Nama User Aplikasi wajib diisi.";
    const password = formState.pwd.trim()
    if (Array.from(password).length < 12) {
      next.pwdConfirm = 'Gunakan minimal 12 karakter untuk password.'
    } else if (formState.pwd.trim() !== formState.pwdConfirm.trim()) {
      next.pwdConfirm = "Password dan Konfirmasi Password tidak sama.";
    }

    return next;
  }, [formState.userid, formState.kdgroup, formState.nama, formState.pwd, formState.pwdConfirm]);

  const showFieldError = (
    key: "userid" | "kdgroup" | "nama" | "pwd" | "pwdConfirm",
  ) => ((submitted || touched[key]) ? validationErrors[key] ?? null : null);

  const doSubmit = async () => {
    setSubmitted(true);
    const auth = getStoredAuth();
    if (!auth) {
      setError("Belum login (token tidak ditemukan).");
      showError("Belum login", "Token tidak ditemukan, silakan login ulang.");
      return;
    }

    const firstValidationError =
      validationErrors.userid ??
      validationErrors.kdgroup ??
      validationErrors.nama ??
      validationErrors.pwdConfirm ??
      null;

    if (firstValidationError) {
      setError(firstValidationError);
      showError("Validasi gagal", firstValidationError);
      return;
    }

    const audit = getStoredUserId() ?? null;
    const status = formState.statusActive ? "1" : "0";
    const payload: AppUserCreateRequest = {
      userid: formState.userid.trim(),
      kdtahap: status,
      kdgroup: formState.kdgroup.trim(),
      idupt: toNullableNumber(formState.idupt),
      masaaktif: toIsoDateTimeOrNull(formState.masaaktif),
      status,
      pwd: formState.pwd.trim() || null,
      idpeg: toNullableNumber(formState.idpeg),
      nama: formState.nama.trim() || null,
      updated_by: formState.updated_by.trim() || audit,
      created_by: audit,
    };

    setLoading(true);
    setError(null);
    try {
      await appUserApi.create(auth, payload);
      showSuccess("Berhasil", "User berhasil ditambahkan.", () => {
        closeDialog();
        navigate("/manajemen-user/daftar-user", { replace: true });
      });
    } catch (e) {
      const message = getErrorMessage(e, "Gagal menyimpan data.");
      setError(message);
      showError("Gagal", message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <AppDialog
        open={dialog !== null}
        isDarkMode={isDarkMode}
        title={dialog?.title ?? ""}
        message={dialog?.message ?? ""}
        variant={dialog?.variant ?? "info"}
        showCancel={dialog?.showCancel ?? false}
        confirmText={dialog?.confirmText}
        cancelText={dialog?.cancelText}
        onClose={closeDialog}
        onConfirm={() => {
          const action = dialog?.onConfirm;
          if (action) action();
          else closeDialog();
        }}
      />
      <SavingOverlay
        open={loading}
        isDarkMode={isDarkMode}
        label="Menyimpan data..."
      />

      <SectionCard
        title="Tambah User Aplikasi"
        subtitle="Input mengikuti body POST appuser"
        isDarkMode={isDarkMode}
      >
        {error ? (
          <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
            {error}
          </div>
        ) : null}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="account-userid" className={headerClass}>User ID / Username</label>
            <input
              id="account-userid"
              value={formState.userid}
              onChange={(e) => {
                const value = e.target.value;
                setFormState((p) => ({ ...p, userid: value }));
                if (error) setError(null);
              }}
              onBlur={() => setTouched((p) => ({ ...p, userid: true }))}
              className={inputClass}
              placeholder="Username untuk login"
              autoComplete="off"
              name="appuser_userid_create"
            />
            {showFieldError("userid") ? (
              <div className={`mt-1 text-xs ${isDarkMode ? "text-rose-300" : "text-rose-600"}`}>
                {showFieldError("userid")}
              </div>
            ) : null}
          </div>

          <div>
            <label htmlFor="account-kdgroup" className={headerClass}>Group User</label>
            <select
              id="account-kdgroup"
              value={formState.kdgroup}
              onChange={(e) => {
                const value = e.target.value;
                setFormState((p) => ({ ...p, kdgroup: value }));
                if (error) setError(null);
              }}
              onBlur={() => setTouched((p) => ({ ...p, kdgroup: true }))}
              className={inputClass}
            >
              <option value="">Pilih Group</option>
              {groups.map((g) => (
                <option key={toString(g.kdgroup)} value={toString(g.kdgroup)}>
                  {toString(g.kdgroup)} - {toString(g.nmgroup)}
                </option>
              ))}
            </select>
            {showFieldError("kdgroup") ? (
              <div className={`mt-1 text-xs ${isDarkMode ? "text-rose-300" : "text-rose-600"}`}>
                {showFieldError("kdgroup")}
              </div>
            ) : null}
          </div>

          <div className="md:col-span-2">
            <label htmlFor="account-nama" className={headerClass}>Nama User Aplikasi</label>
            <input
              id="account-nama"
              value={formState.nama}
              onChange={(e) => {
                const value = e.target.value;
                setFormState((p) => ({ ...p, nama: value }));
                if (error) setError(null);
              }}
              onBlur={() => setTouched((p) => ({ ...p, nama: true }))}
              className={inputClass}
              autoComplete="off"
              name="appuser_nama_create"
            />
            {showFieldError("nama") ? (
              <div className={`mt-1 text-xs ${isDarkMode ? "text-rose-300" : "text-rose-600"}`}>
                {showFieldError("nama")}
              </div>
            ) : null}
          </div>

          <div>
            <label className={headerClass}>Pegawai</label>
            <PegawaiSelect
              value={formState.idpeg}
              onSelect={(next) => setFormState((p) => ({ ...p, idpeg: next }))}
              inputClass={inputClass}
              isDarkMode={isDarkMode}
              disabled={loading}
            />
          </div>

          <div>
            <label className={headerClass}>SKPD/UPT (ID)</label>
            <UptSelect
              value={formState.idupt}
              onSelect={(next) => setFormState((p) => ({ ...p, idupt: next }))}
              inputClass={inputClass}
              isDarkMode={isDarkMode}
              disabled={loading}
            />
          </div>

          <div>
            <label htmlFor="account-masaaktif" className={headerClass}>Berlaku s.d tanggal</label>
            <input
              type="date"
              id="account-masaaktif"
              value={formState.masaaktif}
              onChange={(e) =>
                setFormState((p) => ({ ...p, masaaktif: e.target.value }))
              }
              className={inputClass}
              style={{ colorScheme: isDarkMode ? "dark" : "light" }}
            />
          </div>

          <div>
            <label className={headerClass}>Status</label>
            <div className="flex gap-4 items-center">
              <label
                className={`text-xs font-bold ${isDarkMode ? "text-gray-300" : "text-gray-700"}`}
              >
                <input
                  type="radio"
                  name="statusActive"
                  checked={formState.statusActive}
                  onChange={() =>
                    setFormState((p) => ({ ...p, statusActive: true }))
                  }
                  className="mr-2"
                />
                Aktif
              </label>
              <label
                className={`text-xs font-bold ${isDarkMode ? "text-gray-300" : "text-gray-700"}`}
              >
                <input
                  type="radio"
                  name="statusActive"
                  checked={!formState.statusActive}
                  onChange={() =>
                    setFormState((p) => ({ ...p, statusActive: false }))
                  }
                  className="mr-2"
                />
                Tidak Aktif
              </label>
            </div>
          </div>

          <div>
            <label htmlFor="account-pwd" className={headerClass}>Password (minimal 12 karakter)</label>
            <div className="relative">
              <input
                type={showPwd ? "text" : "password"}
                minLength={12}
                maxLength={256}
                value={formState.pwd}
                onChange={(e) => {
                  const value = e.target.value;
                  setFormState((p) => ({ ...p, pwd: value }));
                  if (error) setError(null);
                }}
                onBlur={() => setTouched((p) => ({ ...p, pwd: true }))}
                className={`${inputClass} pr-10`}
                autoComplete="new-password"
                name="appuser_pwd_create"
              />
              <button
                type="button"
                className={`absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded ${
                  isDarkMode
                    ? "text-slate-300 hover:bg-slate-800"
                    : "text-slate-600 hover:bg-gray-100"
                }`}
                onClick={() => setShowPwd((p) => !p)}
                aria-label={showPwd ? "Sembunyikan password" : "Lihat password"}
                disabled={loading}
              >
                {showPwd ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="account-pwdConfirm" className={headerClass}>Konfirmasi Password</label>
            <div className="relative">
              <input
                type={showPwdConfirm ? "text" : "password"}
                minLength={12}
                maxLength={256}
                value={formState.pwdConfirm}
                onChange={(e) => {
                  const value = e.target.value;
                  setFormState((p) => ({ ...p, pwdConfirm: value }));
                  if (error) setError(null);
                }}
                onBlur={() => setTouched((p) => ({ ...p, pwdConfirm: true }))}
                className={`${inputClass} pr-10`}
                autoComplete="new-password"
                name="appuser_pwd_confirm_create"
              />
              <button
                type="button"
                className={`absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded ${
                  isDarkMode
                    ? "text-slate-300 hover:bg-slate-800"
                    : "text-slate-600 hover:bg-gray-100"
                }`}
                onClick={() => setShowPwdConfirm((p) => !p)}
                aria-label={
                  showPwdConfirm
                    ? "Sembunyikan konfirmasi password"
                    : "Lihat konfirmasi password"
                }
                disabled={loading}
              >
                {showPwdConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {showFieldError("pwdConfirm") ? (
              <div className={`mt-1 text-xs ${isDarkMode ? "text-rose-300" : "text-rose-600"}`}>
                {showFieldError("pwdConfirm")}
              </div>
            ) : null}
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => navigate("/manajemen-user/daftar-user")}
            className={`px-4 py-2 rounded-md border text-xs font-bold ${
              isDarkMode
                ? "border-slate-600 text-gray-300 hover:bg-slate-800"
                : "border-gray-300 text-gray-700 hover:bg-gray-50"
            }`}
            disabled={loading}
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() =>
              showWarningConfirm(
                "Konfirmasi Simpan",
                "Yakin ingin simpan user?",
                () => {
                  closeDialog();
                  void doSubmit();
                },
              )
            }
            className="px-4 py-2 bg-blue-600 text-white rounded-md font-bold text-xs hover:bg-blue-700 flex items-center gap-2 disabled:opacity-60"
            disabled={loading}
          >
            <Save size={16} /> Simpan
          </button>
        </div>
      </SectionCard>
    </div>
  );
};
