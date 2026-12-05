import { createContext, useContext, useEffect, useState, useCallback, useMemo, type ReactNode } from "react";
import { api, type ControlScheme, type HealthResponse, type UserProfile, type WishlistSummaryResponse } from "../lib/api";

interface DrawerEntry {
  slug: string;
  label: string;
}

type WishlistTargetType = "charm" | "weapon" | "armor" | "item";

interface LedgerContextValue {
  health: HealthResponse | null;
  profile: UserProfile;
  updateControlScheme: (scheme: ControlScheme) => Promise<void>;
  updateHunterMr: (mr: number) => Promise<void>;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  drawerStack: DrawerEntry[];
  openMaterialDrawer: (slug: string, label: string) => void;
  popMaterialDrawer: () => void;
  closeMaterialDrawer: () => void;
  wishlist: WishlistSummaryResponse | null;
  wishlistLoading: boolean;
  wishlistError: string | null;
  wishlistVersion: number;
  wishlistCount: number;
  hasWishlistTarget: (type: WishlistTargetType, targetId: string) => boolean;
  reloadWishlist: () => void;
  bumpWishlist: () => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const defaultProfile: UserProfile = {
  hunter_mr: 1,
  hunter_hr: 1,
  control_scheme: "xbox",
  updated_at: "",
};

const LedgerContext = createContext<LedgerContextValue | null>(null);

export function LedgerProvider({ children }: { children: ReactNode }) {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [profile, setProfile] = useState<UserProfile>(defaultProfile);
  const [searchOpen, setSearchOpen] = useState(false);
  const [drawerStack, setDrawerStack] = useState<DrawerEntry[]>([]);
  const [wishlist, setWishlist] = useState<WishlistSummaryResponse | null>(null);
  const [wishlistLoading, setWishlistLoading] = useState(true);
  const [wishlistError, setWishlistError] = useState<string | null>(null);
  const [wishlistVersion, setWishlistVersion] = useState(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    api
      .getHealth()
      .then((data) => {
        setHealth(data);
        setProfile(data.profile);
      })
      .catch(() => {
        // Individual pages handle offline/server error states explicitly.
      });
  }, []);

  const loadWishlist = useCallback(() => {
    setWishlistLoading(true);
    setWishlistError(null);
    api
      .getWishlist()
      .then((res) => setWishlist(res))
      .catch((err: Error) => setWishlistError(err.message))
      .finally(() => setWishlistLoading(false));
  }, []);

  useEffect(() => {
    loadWishlist();
  }, [loadWishlist, wishlistVersion]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === "/" && !searchOpen) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT") {
          e.preventDefault();
          setSearchOpen(true);
        }
      } else if (e.key === "Escape") {
        if (searchOpen) {
          setSearchOpen(false);
        } else if (drawerStack.length > 0) {
          setDrawerStack([]);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [searchOpen, drawerStack.length]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 2800);
  }, []);

  const updateControlScheme = useCallback(
    async (scheme: ControlScheme) => {
      const updated = await api.updateProfile({ control_scheme: scheme });
      setProfile(updated);
      showToast(`Notasi tombol diubah ke ${scheme.toUpperCase()}.`);
    },
    [showToast]
  );

  const updateHunterMr = useCallback(
    async (mr: number) => {
      const updated = await api.updateProfile({ hunter_mr: mr });
      setProfile(updated);
      showToast(`Master Rank profil diperbarui ke MR ${mr}.`);
    },
    [showToast]
  );

  const openMaterialDrawer = useCallback((slug: string, label: string) => {
    setDrawerStack((prev) => {
      if (prev.length > 0 && prev[prev.length - 1].slug === slug) return prev;
      return [...prev, { slug, label }];
    });
  }, []);

  const popMaterialDrawer = useCallback(() => {
    setDrawerStack((prev) => prev.slice(0, -1));
  }, []);

  const closeMaterialDrawer = useCallback(() => {
    setDrawerStack([]);
  }, []);

  const bumpWishlist = useCallback(() => {
    setWishlistVersion((v) => v + 1);
  }, []);

  const targetKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const t of wishlist?.targets ?? []) {
      keys.add(`${t.target_type}:${t.target_id}`);
    }
    return keys;
  }, [wishlist]);

  const hasWishlistTarget = useCallback(
    (type: WishlistTargetType, targetId: string) => targetKeys.has(`${type}:${targetId}`),
    [targetKeys]
  );

  const wishlistCount = wishlist?.targets.length ?? 0;

  return (
    <LedgerContext.Provider
      value={{
        health,
        profile,
        updateControlScheme,
        updateHunterMr,
        searchOpen,
        setSearchOpen,
        drawerStack,
        openMaterialDrawer,
        popMaterialDrawer,
        closeMaterialDrawer,
        wishlist,
        wishlistLoading,
        wishlistError,
        wishlistVersion,
        wishlistCount,
        hasWishlistTarget,
        reloadWishlist: loadWishlist,
        bumpWishlist,
        toastMessage,
        showToast,
      }}
    >
      {children}
    </LedgerContext.Provider>
  );
}

export function useLedger() {
  const ctx = useContext(LedgerContext);
  if (!ctx) {
    throw new Error("useLedger must be used inside LedgerProvider");
  }
  return ctx;
}
