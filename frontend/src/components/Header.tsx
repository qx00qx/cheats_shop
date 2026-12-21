import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type Lenis from "lenis";
import { Link, NavLink, useLocation } from "react-router-dom";
import SupportModal from "./SupportModal";
import { useAuth } from "../store/auth";

export default function Header() {
  const location = useLocation();
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [desktopHeaderOpen, setDesktopHeaderOpen] = useState(false);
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

  useEffect(() => {
    const isDesktop = window.matchMedia("(min-width: 981px)").matches;
    document.documentElement.classList.toggle(
      "ice-nav-open",
      isDesktop && desktopHeaderOpen,
    );

    const handleResize = () => {
      document.documentElement.classList.toggle(
        "ice-nav-open",
        window.matchMedia("(min-width: 981px)").matches &&
          desktopHeaderOpen,
      );
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [desktopHeaderOpen]);

  useEffect(() => {
    if (!window.matchMedia("(min-width: 981px)").matches) return;

    const handlePointerMove = (event: PointerEvent) => {
      setDesktopHeaderOpen(event.clientX <= 216);
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    return () => window.removeEventListener("pointermove", handlePointerMove);
  }, []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let lenis: Lenis | null = null;
    let rafId = 0;
    let cancelled = false;

    void import("lenis")
      .then(({ default: Lenis }) => {
        if (cancelled) return;
        lenis = new Lenis({
          duration: 1.15,
          smoothWheel: true,
          wheelMultiplier: 0.82,
          touchMultiplier: 1.1,
        });

        const raf = (time: number) => {
          lenis?.raf(time);
          rafId = requestAnimationFrame(raf);
        };
        rafId = requestAnimationFrame(raf);
      })
      .catch((error: unknown) => {
        console.error("Failed to initialize Lenis smooth scroll:", error);
      });

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      lenis?.destroy();
    };
  }, []);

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

  const cleanHeader = (
    <>
      <header
        className={`ice-topbar${desktopHeaderOpen ? " is-open" : " is-closed"}`}
      >
        <div className="ice-topbar__inner">
          <Link to="/" className="ice-topbar__brand" aria-label="ICE CHEATS — главная">
            <span className="ice-topbar__brand-word">
              <span className="ice-topbar__brand-i">I</span>
              <span className="ice-topbar__brand-rest">
                {"CE CHEATS".split("").map((character, index) => (
                  <span
                    key={`${character}-${index}`}
                    className="ice-topbar__brand-letter"
                    aria-hidden={character === " "}
                  >
                    {character === " " ? "\u00A0" : character}
                  </span>
                ))}
              </span>
            </span>
          </Link>
          <button
            type="button"
            className="ice-topbar__rail-toggle"
            aria-label={desktopHeaderOpen ? "Свернуть меню" : "Развернуть меню"}
            aria-expanded={desktopHeaderOpen}
            onClick={() => setDesktopHeaderOpen((open) => !open)}
          >
            <span aria-hidden="true">{desktopHeaderOpen ? "‹" : "›"}</span>
          </button>

          <nav className="ice-topbar__nav" aria-label="Основная навигация">
            {primaryLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) => `ice-topbar__nav-link${isActive ? " is-active" : ""}`}
              >
                {link.label}
              </NavLink>
            ))}
            <div className={`ice-topbar__more${moreOpen ? " is-open" : ""}`} ref={moreRef}>
              <button
                type="button"
                className="ice-topbar__nav-link"
                aria-haspopup="true"
                aria-expanded={moreOpen}
                onClick={() => setMoreOpen((open) => !open)}
              >
                Ещё
                <span aria-hidden="true">⌄</span>
              </button>
              <div className="ice-topbar__more-menu">
                {secondaryLinks.map((link) => (
                  <NavLink
                    key={link.to}
                    to={link.to}
                    onClick={() => setMoreOpen(false)}
                    className={({ isActive }) => `ice-topbar__more-link${isActive ? " is-active" : ""}`}
                  >
                    {link.label}
                  </NavLink>
                ))}
                <button
                  type="button"
                  className="ice-topbar__more-link"
                  onClick={() => {
                    setMoreOpen(false);
                    setSupportOpen(true);
                  }}
                >
                  Поддержка
                </button>
              </div>
            </div>
            {user ? (
              <Link className="ice-topbar__nav-login" to="/profile">
                Кабинет
              </Link>
            ) : (
              <Link className="ice-topbar__nav-login" to="/login">
                Войти
              </Link>
            )}
          </nav>

          <div className="ice-topbar__actions">
            <button
              type="button"
              className="ice-topbar__menu-button"
              aria-label={mobileOpen ? "Закрыть меню" : "Открыть меню"}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((open) => !open)}
            >
              <span aria-hidden="true">{mobileOpen ? "×" : "☰"}</span>
            </button>
          </div>
        </div>

        <nav className={`ice-topbar__mobile-menu${mobileOpen ? " is-open" : ""}`} aria-label="Мобильная навигация">
          <Link to="/catalog" onClick={() => setMobileOpen(false)}>
            Поиск и каталог
          </Link>
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) => (isActive ? "is-active" : "")}
            >
              {link.label}
            </NavLink>
          ))}
          <button type="button" onClick={() => setSupportOpen(true)}>
            Поддержка
          </button>
          {user ? (
            <button type="button" onClick={logout}>
              Выйти
            </button>
          ) : (
            <Link to="/login" onClick={() => setMobileOpen(false)}>
              Войти
            </Link>
          )}
        </nav>
      </header>
      <SupportModal isOpen={supportOpen} onClose={() => setSupportOpen(false)} />
    </>
  );

  return createPortal(cleanHeader, document.body);
}
