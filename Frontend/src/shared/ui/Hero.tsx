import { useInfoPemdaValue } from '../hooks/useInfoPemdaValue'
import { REGION_NAME } from '../config/env'

export const Hero = () => {
  const pemdaName = useInfoPemdaValue('nama_pemda', `Provinsi ${REGION_NAME}`)

  return (
    <section className="hero">
      <div className="hero__content">
        <div className="hero__badge">SISTEM ADMINISTRASI MANUNGGAL SATU ATAP</div>
        <h1>
          <span className="hero__headline-primary">Digitalisasi Layanan Pajak</span>
          <br />
          {pemdaName}
        </h1>
        <p className="hero__description">
          Layanan mandiri {REGION_NAME} untuk pengecekan dan pembayaran pajak
          tahunan secara online.
        </p>
        <div className="hero__actions">
          <button
            className="button button--primary button--xl hero__cta-button"
            type="button"
          >
            <span className="hero__cta-icon" aria-hidden="true">🔎</span>
            Cek Pajak Kendaraan
          </button>
        </div>
      </div>
    </section>
  )
}
