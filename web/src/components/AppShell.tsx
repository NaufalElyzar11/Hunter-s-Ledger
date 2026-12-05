import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { BrandMark } from "./GameIcon";
import { useLedger } from "../context/LedgerContext";
import type { ControlScheme } from "../lib/api";
import { CommandSearch } from "./CommandSearch";
import { MaterialDrawer } from "./MaterialDrawer";

type NavKey = "home" | "crafting" | "builds" | "monsters" | "menu";

// Each main destination owns a group of routes so detail pages keep their parent menu highlighted.
const NAV_ITEMS = [
  { key: "home" as NavKey, to: "/", label: "Beranda", shortLabel: "Beranda", prefixes: [] as string[], mobile: true },
  { key: "crafting" as NavKey, to: "/crafting", label: "Crafting", shortLabel: "Crafting", prefixes: ["/crafting", "/items", "/charms", "/weapons", "/armors"], mobile: true },
  { key: "builds" as NavKey, to: "/builds", label: "Build & Progresi", shortLabel: "Build", prefixes: ["/builds", "/decorations", "/calculator"], mobile: true },
  { key: "builds" as NavKey, to: "/playbook", label: "Playbook", shortLabel: "Playbook", prefixes: ["/playbook"], mobile: false },
  { key: "menu" as NavKey, to: "/unlocks", label: "Unlocks & Canteen", shortLabel: "Unlocks", prefixes: ["/unlocks", "/canteen"], mobile: false },
  { key: "monsters" as NavKey, to: "/monsters", label: "Monster & GL", shortLabel: "Monster", prefixes: ["/monsters", "/guiding-lands"], mobile: true },
];

// Destinations that live behind the mobile "Menu" button (bottom nav keeps 4 + Menu).
const MENU_ITEMS = [
  { to: "/playbook", label: "Playbook Senjata", prefixes: ["/playbook"] },
  { to: "/unlocks", label: "Unlocks & Prasyarat", prefixes: ["/unlocks"] },
  { to: "/canteen", label: "Canteen & Felyne Skill", prefixes: ["/canteen"] },
];

function isNavActive(pathname: string, item: { to: string; prefixes: string[] }): boolean {
  if (item.prefixes.length === 0) return pathname === item.to;
  return item.prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/** Crisp monochrome domain glyphs for mobile bottom navigation; inherits active brass or inactive bone ink. */
function NavGlyph({ name }: { name: NavKey }) {
  const common = {
    width: 18,
    height: 18,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className: "mobile-nav-icon",
    "aria-hidden": true as const,
  };
  switch (name) {
    case "home":
      return (
        <svg {...common}>
          <path d="M5 4h11a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2V4Z" />
          <path d="M5 17h13" />
          <path d="M9 8h5M9 12h4" />
        </svg>
      );
    case "crafting":
      return (
        <svg {...common}>
          <path d="M4 10h16l-2 4H6l-2-4Z" />
          <path d="M8 14v5h8v-5" />
          <path d="M9 6h6l1 4H8l1-4Z" />
        </svg>
      );
    case "builds":
      return (
        <svg {...common}>
          <path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3Z" />
          <path d="M12 8v7M9 11h6" />
        </svg>
      );
    case "monsters":
      return (
        <svg {...common}>
          <path d="M5 6l4 3 3-3 3 3 4-3-1 9-6 5-6-5-1-9Z" />
          <path d="M9.5 12.5l1.5 1.5M14.5 12.5L13 14" />
        </svg>
      );
    case "menu":
    default:
      return (
        <svg {...common}>
          <path d="M4 7h16M4 12h16M4 17h10" />
        </svg>
      );
  }
}

const SCHEME_SHORT: Record<ControlScheme, string> = { xbox: "Xbox", ps: "PS", pc: "PC" };

export function AppShell({ children }: { children: ReactNode }) {
  const { profile, updateControlScheme, setSearchOpen, toastMessage, wishlistCount } = useLedger();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const menuActive = MENU_ITEMS.some((m) => isNavActive(pathname, m));

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    menuRef.current?.querySelector<HTMLElement>("a, button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  return (
    <div className="app-shell">
      <header className="top-header">
        <div className="top-header-inner">
          <Link to="/" className="brand-link">
            <BrandMark />
            Hunter&apos;s Ledger
          </Link>

          <nav className="desktop-nav" aria-label="Navigasi Utama">
            {NAV_ITEMS.map((item) => {
              const active = isNavActive(pathname, item);
              const showCount = item.to === "/" && wishlistCount > 0;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`nav-link ${active ? "active" : ""}`}
                  aria-current={active ? "page" : undefined}
                >
                  <span className="nav-label-long">{item.label}</span>
                  <span className="nav-label-short" aria-hidden="true">
                    {item.shortLabel}
                  </span>
                  {showCount ? (
                    <span className="nav-count mono" aria-label={`${wishlistCount} target wishlist`}>
                      {wishlistCount}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </nav>

          <div className="header-actions">
            <button
              type="button"
              className="btn btn-compact"
              onClick={() => setSearchOpen(true)}
              aria-label="Buka Pencarian Cepat"
            >
              <span>Cari</span>
              <span className="keycap desktop-only">Ctrl+K</span>
            </button>

            <label className="sr-only" htmlFor="control-scheme-select">
              Format tombol kontrol
            </label>
            <div className="select-wrap">
              <span className="field-select mono control-select-display" aria-hidden="true">
                <span>{SCHEME_SHORT[profile.control_scheme] ?? "Xbox"}</span>
                <svg className="select-caret" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                  <path d="M2.5 4.25L6 7.75L9.5 4.25" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <select
                id="control-scheme-select"
                className="select-native mono"
                value={profile.control_scheme}
                onChange={(e) => updateControlScheme(e.target.value as ControlScheme)}
                aria-label="Format tombol kontrol"
              >
                <option value="xbox">Xbox</option>
                <option value="ps">PS</option>
                <option value="pc">PC</option>
              </select>
            </div>
          </div>
        </div>
      </header>

      <main className="main-content">
        <div key={pathname} className="page-enter">
          {children}
        </div>
      </main>

      <nav className="mobile-bottom-nav" aria-label="Navigasi Mobile">
        {NAV_ITEMS.filter((item) => item.mobile).map((item) => {
          const active = isNavActive(pathname, item);
          const showCount = item.to === "/" && wishlistCount > 0;
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`mobile-nav-item ${active ? "active" : ""}`}
              aria-current={active ? "page" : undefined}
            >
              <NavGlyph name={item.key} />
              <span>{item.shortLabel}</span>
              {showCount ? (
                <span className="mobile-nav-count mono" aria-label={`${wishlistCount} target wishlist`}>
                  {wishlistCount}
                </span>
              ) : null}
            </Link>
          );
        })}
        <button
          ref={menuButtonRef}
          type="button"
          className={`mobile-nav-item ${menuActive || menuOpen ? "active" : ""}`}
          aria-expanded={menuOpen}
          aria-controls="mobile-menu-sheet"
          onClick={() => setMenuOpen((o) => !o)}
        >
          <NavGlyph name="menu" />
          <span>Menu</span>
        </button>
      </nav>

      {menuOpen ? (
        <>
          <div className="drawer-backdrop mobile-menu-backdrop" onClick={() => setMenuOpen(false)} aria-hidden="true" />
          <div id="mobile-menu-sheet" ref={menuRef} className="mobile-menu-sheet" role="dialog" aria-modal="true" aria-label="Menu lainnya">
            {MENU_ITEMS.map((m) => {
              const active = isNavActive(pathname, m);
              return (
                <Link
                  key={m.to}
                  to={m.to}
                  className={`mobile-menu-link ${active ? "active" : ""}`}
                  aria-current={active ? "page" : undefined}
                >
                  {m.label}
                </Link>
              );
            })}
            <button
              type="button"
              className="mobile-menu-link"
              onClick={() => {
                setMenuOpen(false);
                setSearchOpen(true);
              }}
            >
              Cari
            </button>
          </div>
        </>
      ) : null}

      {toastMessage ? (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: "fixed",
            right: "1rem",
            bottom: "calc(var(--bottom-nav-height) + 1rem)",
            zIndex: 70,
            backgroundColor: "var(--ink-primary)",
            color: "var(--bg-surface)",
            padding: "0.7rem 1rem",
            borderRadius: "var(--radius-control)",
            fontSize: "var(--text-sm)",
            fontWeight: 600,
            maxWidth: "min(360px, 90vw)",
          }}
        >
          {toastMessage}
        </div>
      ) : null}

      <CommandSearch />
      <MaterialDrawer />
    </div>
  );
}
