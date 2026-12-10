import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import OnlineCounter from "./OnlineCounter";
import SupportModal from "./SupportModal";
import { useAuth } from "../store/auth";

export default function Header() {
  const location = useLocation();
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMobileOpen(false);
    setMoreOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!moreOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (moreRef.current && !moreRef.current.contains(event.target as Node)) {
        setMoreOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMoreOpen(false);
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [moreOpen]);

  const primaryLinks = [
    { to: "/catalog", label: "Каталог" },
    { to: "/status", label: "Статусы" },
    { to: "/blog", label: "Инструкции" },
    { to: "/loyalty", label: "Бонусы" },
  ];

  const secondaryLinks = [
    { to: "/ranks", label: "Ранги" },
    { to: "/referrals", label: "Рефералы" },
    { to: "/partnership", label: "Партнёрство" },
  ];

  const links = [...primaryLinks, ...secondaryLinks];

  return (
    <>
      <header className="nx-header">
        <div className="nx-header__inner">
          <Link to="/" className="nx-logo" aria-label="ICE CHEATS — главная">
            <span className="nx-logo__name">ICE CHEATS</span>
          </Link>

          <nav className="nx-header__nav" aria-label="Основная навигация">
            {primaryLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) =>
                  `nx-header-button${isActive ? " is-active" : ""}`
                }
              >
                <strong>{link.label}</strong>
              </NavLink>
            ))}
            <div ref={moreRef} className={`nx-more${moreOpen ? " is-open" : ""}`}>
              <button
                type="button"
                className="nx-header-button nx-more__button"
                aria-haspopup="true"
                aria-expanded={moreOpen}
                onClick={() => setMoreOpen((open) => !open)}
              >
                <strong>Ещё</strong>
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">
                  <path d="m6 9 6 6 6-6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              <div className="nx-more__menu">
                {secondaryLinks.map((link) => (
                  <NavLink
                    key={link.to}
                    to={link.to}
                    onClick={() => setMoreOpen(false)}
                    className={({ isActive }) =>
                      `nx-more__link${isActive ? " is-active" : ""}`
                    }
                  >
                    {link.label}
                  </NavLink>
                ))}
                <button
                  type="button"
                  className="nx-more__link nx-more__support"
                  onClick={() => {
                    setMoreOpen(false);
                    setSupportOpen(true);
                  }}
                >
                  Поддержка
                </button>
              </div>
            </div>
          </nav>

          <div className="nx-actions">
            <OnlineCounter />
            <Link
              className="nx-search-btn"
              to="/catalog"
              aria-label="Поиск по каталогу"
              title="Поиск по каталогу"
            >
              <svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="11" cy="11" r="6.5" strokeWidth="1.8" />
                <path d="m16 16 4 4" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </Link>
            {user ? (
              <div className="nx-profile__menu">
                <Link className="nx-profile__btn" to="/profile">Кабинет</Link>
              </div>
            ) : (
              <Link className="nx-profile__btn nx-profile__btn--login" to="/login">
                Войти
              </Link>
            )}
            <button
              type="button"
              className="nx-burger"
              aria-label={mobileOpen ? "Закрыть меню" : "Открыть меню"}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((open) => !open)}
            >
              <span aria-hidden="true">{mobileOpen ? "×" : "☰"}</span>
            </button>
          </div>
        </div>

        <nav className={`nx-mobile-menu${mobileOpen ? " open" : ""}`} aria-label="Мобильная навигация">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) => (isActive ? "active" : "")}
            >
              {link.label}
            </NavLink>
          ))}
          <button
            type="button"
            className="nx-mobile-support"
            onClick={() => setSupportOpen(true)}
          >
            Поддержка
          </button>
          {user ? (
            <>
              <Link to="/profile" className="active">Личный кабинет</Link>
              <button type="button" className="nx-mobile-account__logout" onClick={logout}>
                Выйти
              </button>
            </>
          ) : (
            <Link to="/login" className="active">Войти</Link>
          )}
        </nav>
      </header>
      <SupportModal isOpen={supportOpen} onClose={() => setSupportOpen(false)} />
    </>
  );
}
