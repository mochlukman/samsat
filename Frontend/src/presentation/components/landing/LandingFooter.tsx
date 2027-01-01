import {
  Facebook,
  Instagram,
  Mail,
  MapPin,
  Phone,
  Twitter,
  Youtube,
} from "lucide-react";
import { useInfoPemdaValue } from "../../../shared/hooks/useInfoPemdaValue";
import { APP_LOGO, REGION_NAME } from "../../../shared/config/env";

type LandingFooterProps = {
  isDarkMode: boolean;
};

export const LandingFooter = ({ isDarkMode }: LandingFooterProps) => {
  const pemdaName = useInfoPemdaValue("nama_pemda", `Provinsi ${REGION_NAME}`);

  return (
    <footer
      id="footer"
      className={`py-12 border-t transition-colors ${
        isDarkMode
          ? "bg-slate-950 border-slate-800"
          : "bg-white border-gray-200"
      }`}
    >
      <div className="max-w-7xl mx-auto px-6 grid md:grid-cols-4 gap-8">
        <div className="md:col-span-2">
          <div
            className={`flex items-center gap-2 mb-4 ${
              isDarkMode ? "text-white" : "text-slate-900"
            }`}
          >
            <img src={APP_LOGO} alt="e-SAMSAT Logo" className="w-8 h-8" />
            <span className="font-bold text-xl tracking-tight">
              e-SAMSAT.35
            </span>
          </div>
          <p
            className={`text-sm leading-relaxed max-w-sm ${
              isDarkMode ? "text-slate-400" : "text-gray-500"
            }`}
          >
            Sistem Administrasi Manunggal Satu Atap {pemdaName}.
            Memberikan kemudahan layanan pembayaran pajak kendaraan bermotor
            yang cepat, efektif, dan efisien.
          </p>
        </div>
        <div>
          <h4
            className={`font-bold text-sm uppercase tracking-wider mb-4 ${
              isDarkMode ? "text-white" : "text-slate-900"
            }`}
          >
            Tautan
          </h4>
          <ul
            className={`space-y-2 text-sm ${
              isDarkMode ? "text-slate-400" : "text-gray-500"
            }`}
          >
            <li>
              <a href="#" className="hover:text-blue-600">
                Layanan
              </a>
            </li>
            <li>
              <a href="#" className="hover:text-blue-600">
                Data Publik
              </a>
            </li>
            <li>
              <a href="#" className="hover:text-blue-600">
                Panduan
              </a>
            </li>
            <li>
              <a href="#" className="hover:text-blue-600">
                Pengaduan
              </a>
            </li>
          </ul>
        </div>
        <div>
          <h4
            className={`font-bold text-sm uppercase tracking-wider mb-4 ${
              isDarkMode ? "text-white" : "text-slate-900"
            }`}
          >
            Kontak
          </h4>
          <ul
            className={`space-y-3 text-sm ${
              isDarkMode ? "text-slate-400" : "text-gray-500"
            }`}
          >
            <li className="flex items-center gap-2">
              <MapPin size={16} /> Jl. Trans Halmahera, Gosale Puncak, Sofifi,
              Oba Utara, Tidore Kepulauan, {REGION_NAME} 97852
            </li>
            <li className="flex items-center gap-2">
              <Phone size={16} /> 0852-9884-4708
            </li>
            <li className="flex items-center gap-2">
              <Mail size={16} /> info@bapendamalut.id
            </li>
          </ul>
        </div>
      </div>
      <div
        className={`max-w-7xl mx-auto px-6 mt-12 pt-8 border-t flex flex-col md:flex-row justify-between items-center text-xs ${
          isDarkMode
            ? "border-slate-800 text-slate-500"
            : "border-gray-200 text-gray-500"
        }`}
      >
        <p>© 2025 Bapenda Provinsi {REGION_NAME}.</p>
        <div className="flex gap-4 mt-4 md:mt-0">
          <Facebook size={16} className="hover:text-blue-600 cursor-pointer" />
          <Twitter size={16} className="hover:text-blue-400 cursor-pointer" />
          <Instagram size={16} className="hover:text-pink-600 cursor-pointer" />
          <Youtube size={16} className="hover:text-red-600 cursor-pointer" />
        </div>
      </div>
    </footer>
  );
};
