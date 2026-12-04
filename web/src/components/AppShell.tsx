import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { BrandMark } from "./GameIcon";
import { useLedger } from "../context/LedgerContext";
import type { ControlScheme } from "../lib/api";
import { CommandSearch } from "./CommandSearch";
import { MaterialDrawer } from "./MaterialDrawer";

// Each main destination owns a group of routes so detail pages keep their parent menu highlighted.
const NAV_ITEMS = [
  { to: "/", label: "Beranda", shortLabel: "Beranda", prefixes: [] as string[], mobile: true },
  { to: "/crafting", label: "Crafting", shortLabel: "Crafting", prefixes: ["/crafting", "/items", "/charms", "/weapons", "/armors"], mobile: true },
  { to: "/builds", label: "Build & Progresi", shortLabel: "Build", prefixes: ["/builds", "/decorations", "/calculator"], mobile: true },
  { to: "/playbook", label: "Playbook", shortLabel: "Playbook", prefixes: ["/playbook"], mobile: false },
  { to: "/unlocks", label: "Unlocks & Canteen", shortLabel: "Unlocks", prefixes: ["/unlocks", "/canteen"], mobile: false },
  { to: "/monsters", label: "Monster & GL", shortLabel: "Monster", prefixes: ["/monsters", "/guiding-lands"], mobile: true },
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

export function AppShell({ children }: { children: ReactNode }) {
  const { profile, updateControlScheme, setSearchOpen, toastMessage } = useLedger();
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
            <select
              id="control-scheme-select"
              className="field-select mono"
              style={{ width: "auto", minWidth: "82px", padding: "0 0.6rem" }}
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
      </header>

      <main className="main-content">
        <div key={pathname} className="page-enter">
          {children}
        </div>
      </main>

      <nav className="mobile-bottom-nav" aria-label="Navigasi Mobile">
        {NAV_ITEMS.filter((item) => item.mobile).map((item) => {
          const active = isNavActive(pathname, item);
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`mobile-nav-item ${active ? "active" : ""}`}
              aria-current={active ? "page" : undefined}
            >
              {item.shortLabel}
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
          Menu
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
