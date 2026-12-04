import { NavLink } from "react-router-dom";

/** Secondary navigation that pairs related screens under one main menu (e.g. Unlocks + Canteen). */
export function SectionTabs({ label, tabs }: { label: string; tabs: Array<{ to: string; label: string }> }) {
  return (
    <nav className="section-tabs" aria-label={label}>
      {tabs.map((tab) => (
        <NavLink key={tab.to} to={tab.to} end className={({ isActive }) => `section-tab ${isActive ? "active" : ""}`}>
          {tab.label}
        </NavLink>
      ))}
    </nav>
  );
}

export const UNLOCK_TABS = [
  { to: "/unlocks", label: "Prasyarat Unlock" },
  { to: "/canteen", label: "Canteen & Felyne Skill" },
];

export const MONSTER_TABS = [
  { to: "/monsters", label: "Ensiklopedia Monster" },
  { to: "/guiding-lands", label: "Guiding Lands Planner" },
];

export const BUILD_TABS = [
  { to: "/builds", label: "Build & Progresi" },
  { to: "/decorations", label: "Farming Dekorasi" },
  { to: "/calculator", label: "Kalkulator Affinity" },
];
