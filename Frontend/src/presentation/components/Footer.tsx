import { REGION_NAME } from '../../shared/config/env'

export const Footer = () => {
  return (
    <footer className="site-footer">
      <div className="site-footer__content">
        <div className="site-footer__brand">
          <h2>SAMSAT.35</h2>
          <p>
            Layanan digital resmi untuk pembayaran pajak kendaraan Provinsi {REGION_NAME}.
          </p>
          <a
            className="site-footer__cta"
            href="https://wa.me/621234567890"
            target="_blank"
            rel="noreferrer"
          >
            Info aplikasi via WhatsApp
          </a>
        </div>
        <div className="site-footer__nav">
          <a href="/tentang">Tentang Kami</a>
          <a href="/faq">FAQ</a>
          <a href="/kontak">Kontak</a>
          <a href="/peta-situs">Peta Situs</a>
        </div>
        <div className="site-footer__legal">
          <a href="/kebijakan-privasi">Kebijakan Privasi</a>
          <a href="/syarat-layanan">Syarat Layanan</a>
        </div>
        <div className="site-footer__contact">
          <p>Email: support@samsat35.go.id</p>
          <p>Telepon: 1500-091</p>
          <p>Alamat: Jl. Sultan Babullah, Ternate</p>
        </div>
        <div className="site-footer__meta-row">
          <div className="site-footer__social">
            <a href="https://instagram.com" target="_blank" rel="noreferrer">
              Instagram
            </a>
            <a href="https://facebook.com" target="_blank" rel="noreferrer">
              Facebook
            </a>
            <a href="https://twitter.com" target="_blank" rel="noreferrer">
              X
            </a>
          </div>
          <p className="site-footer__copy">© SAMSAT.35 2024. All rights reserved.</p>
        </div>
      </div>
    </footer>
  )
}
