import { Link, NavLink, useLocation } from 'react-router-dom'

const navLinks = [
  { label: 'Layanan', to: '/#layanan' },
  { label: 'Data Publik', to: '/#data-publik' },
  { label: 'Panduan', to: '/#panduan' },
]

export const Header = () => {
  const location = useLocation()
  const isLanding = location.pathname === '/'

  return (
    <header className="site-header">
      <div className="site-header__inner">
        <div className="site-header__left">
          <Link className="site-logo" to="/">
            <span className="site-logo__mark">SAMSAT</span>
            <span className="site-logo__dot">.35</span>
          </Link>
        </div>
        <nav className="site-nav">
          {navLinks.map((link) =>
            isLanding ? (
              <a key={link.to} href={link.to} className="site-nav__link">
                {link.label}
              </a>
            ) : (
              <NavLink key={link.to} to={link.to} className="site-nav__link">
                {link.label}
              </NavLink>
            )
          )}
        </nav>
        <div className="site-header__actions">

          <Link className="button button--ghost" to="/login">

            <Link className="button button--ghost" to="/dashboard">
              Masuk/Daftar
            </Link>
          </Link>
        </div>
      </div>
    </header>
  )
}
