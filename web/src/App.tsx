import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { LedgerProvider } from "./context/LedgerContext";
import { AppShell } from "./components/AppShell";
import { HomePage } from "./pages/HomePage";
import { CraftingBrowsePage } from "./pages/CraftingBrowsePage";
import { ItemDetailPage } from "./pages/ItemDetailPage";
import { CharmDetailPage } from "./pages/CharmDetailPage";
import { WeaponDetailPage } from "./pages/WeaponDetailPage";
import { ArmorDetailPage } from "./pages/ArmorDetailPage";
import { MonstersBrowsePage } from "./pages/MonstersBrowsePage";
import { MonsterDetailPage } from "./pages/MonsterDetailPage";
import { UnlocksPage } from "./pages/UnlocksPage";
import { CanteenPage } from "./pages/CanteenPage";
import { GuidingLandsPage } from "./pages/GuidingLandsPage";
import { BuildsPage } from "./pages/BuildsPage";
import { PlaybookPage } from "./pages/PlaybookPage";
import { DecorationsPage } from "./pages/DecorationsPage";
import { CalculatorPage } from "./pages/CalculatorPage";

export function App() {
  return (
    <BrowserRouter>
      <LedgerProvider>
        <AppShell>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/crafting" element={<CraftingBrowsePage />} />
            <Route path="/items/:slug" element={<ItemDetailPage />} />
            <Route path="/charms/:slug" element={<CharmDetailPage />} />
            <Route path="/weapons/:slug" element={<WeaponDetailPage />} />
            <Route path="/armors/:slug" element={<ArmorDetailPage />} />
            <Route path="/monsters" element={<MonstersBrowsePage />} />
            <Route path="/monsters/:slug" element={<MonsterDetailPage />} />
            <Route path="/unlocks" element={<UnlocksPage />} />
            <Route path="/canteen" element={<CanteenPage />} />
            <Route path="/guiding-lands" element={<GuidingLandsPage />} />
            <Route path="/builds" element={<BuildsPage />} />
            <Route path="/decorations" element={<DecorationsPage />} />
            <Route path="/calculator" element={<CalculatorPage />} />
            <Route path="/playbook" element={<PlaybookPage />} />
            <Route path="/playbook/:weapon" element={<PlaybookPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppShell>
      </LedgerProvider>
    </BrowserRouter>
  );
}
