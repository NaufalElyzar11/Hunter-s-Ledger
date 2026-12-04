import fs from "node:fs";
import path from "node:path";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { serveStatic } from "@hono/node-server/serve-static";
import { z } from "zod";
import { PROJECT_ROOT, type DbHandles } from "./db/connection.js";
import { getLanInterfaces } from "./services/network.js";
import { searchEntities } from "./services/searchService.js";
import { getItemFarmingPlan } from "./services/farmingAdvisor.js";
import {
  getCharmTree,
  getWeaponTree,
  getArmorDetail,
  browseCharms,
  browseWeapons,
  browseArmors,
  browseMonsters,
  browseMaterials,
} from "./services/craftingService.js";
import { getMonsterDetail } from "./services/monsterService.js";
import { getUserProfile, updateUserProfile } from "./services/userService.js";
import {
  getWishlistSummary,
  addWishlistTarget,
  removeWishlistTarget,
  setMaterialOwnedQty,
} from "./services/wishlistService.js";
import { getUnlockOverview, setStepCompleted } from "./services/unlockService.js";
import { getDecoFarming } from "./services/decoFarmingService.js";
import { getCalcReference, searchCalcWeapons } from "./services/calcService.js";
import { exportBackup, localStamp, restoreBackup } from "./services/backupService.js";
import {
  addBuildToWishlist,
  getBuildById,
  getBuildCatalog,
  getBuilds,
  getPlaybook,
  getPlaybookIndex,
} from "./services/buildService.js";
import { getCanteenOverview, setIngredientsUnlocked, planPlatter } from "./services/canteenService.js";
import {
  getGuidingLandsOverview,
  getGuidingLandsPlan,
  setRegionLevels,
  setTotalCap,
} from "./services/guidingLandsService.js";

const profilePatchSchema = z.object({
  hunter_mr: z.number().int().min(1).max(999).optional(),
  hunter_hr: z.number().int().min(1).max(999).optional(),
  control_scheme: z.enum(["xbox", "ps", "pc"]).optional(),
});

const wishlistAddSchema = z.object({
  target_type: z.enum(["charm", "weapon", "armor", "item"]),
  target_id: z.string().min(1),
  title: z.string().optional(),
  from_level: z.number().int().min(0).max(20).nullable().optional(),
  to_level: z.number().int().min(1).max(99).nullable().optional(),
});

const ownedQtySchema = z.object({
  owned_qty: z.number().int().min(0).max(999),
});

const stepCompletedSchema = z.object({
  completed: z.boolean(),
});

const ingredientsSchema = z.object({
  ids: z.array(z.string().min(1).max(80)).min(1).max(200),
  unlocked: z.boolean(),
});

const regionLevel = z.number().int().min(1).max(7);
const glLevelsSchema = z.object({
  levels: z
    .object({
      Forest: regionLevel.optional(),
      Wildspire: regionLevel.optional(),
      Coral: regionLevel.optional(),
      Rotted: regionLevel.optional(),
      Volcanic: regionLevel.optional(),
      Tundra: regionLevel.optional(),
    })
    .strict(),
});

const glCapSchema = z.object({
  total_cap: z.number().int().min(6).max(42),
});

export function createApp(dbs: DbHandles, port = 3470): Hono {
  const app = new Hono();

  app.use("/api/*", cors());

  app.get("/api/health", (c) => {
    const counts = {
      items: (dbs.gameDb.prepare("SELECT COUNT(*) AS c FROM items").get() as { c: number }).c,
      monsters: (dbs.gameDb.prepare("SELECT COUNT(*) AS c FROM monsters").get() as { c: number }).c,
      charms: (dbs.gameDb.prepare("SELECT COUNT(*) AS c FROM charms").get() as { c: number }).c,
      weapons: (dbs.gameDb.prepare("SELECT COUNT(*) AS c FROM weapons").get() as { c: number }).c,
      armors: (dbs.gameDb.prepare("SELECT COUNT(*) AS c FROM armors").get() as { c: number }).c,
      quests: (dbs.gameDb.prepare("SELECT COUNT(*) AS c FROM quests").get() as { c: number }).c,
    };

    const guideCounts = {
      unlock_chains: (dbs.gameDb.prepare("SELECT COUNT(*) AS c FROM guides.unlock_chains").get() as { c: number }).c,
      canteen_ingredients: (dbs.gameDb.prepare("SELECT COUNT(*) AS c FROM guides.canteen_ingredients").get() as { c: number }).c,
      gl_spawn_rows: (dbs.gameDb.prepare("SELECT COUNT(*) AS c FROM guides.gl_spawn_table").get() as { c: number }).c,
    };

    const lanInterfaces = getLanInterfaces();
    return c.json({
      guide_counts: guideCounts,
      app: "Hunter's Ledger",
      status: "ok",
      counts,
      lan_urls: lanInterfaces.map((i) => `http://${i.ip}:${port}`),
      lan_interfaces: lanInterfaces.map((i) => ({ url: `http://${i.ip}:${port}`, name: i.name, virtual: i.virtual })),
      profile: getUserProfile(dbs.userDb),
    });
  });

  app.get("/api/search", (c) => {
    const q = c.req.query("q") ?? "";
    const type = c.req.query("type");
    const limitRaw = c.req.query("limit");
    const limit = limitRaw ? Number.parseInt(limitRaw, 10) : 20;
    return c.json(searchEntities(dbs.gameDb, q, type, Number.isNaN(limit) ? 20 : limit));
  });

  app.get("/api/browse/materials", (c) => {
    const q = c.req.query("q") ?? "";
    const rank = c.req.query("rank") ?? "";
    return c.json({ items: browseMaterials(dbs.gameDb, q, rank) });
  });

  app.get("/api/browse/charms", (c) => {
    const q = c.req.query("q") ?? "";
    return c.json({ items: browseCharms(dbs.gameDb, q) });
  });

  app.get("/api/browse/weapons", (c) => {
    const weaponType = c.req.query("weapon_type") ?? "";
    const q = c.req.query("q") ?? "";
    const rank = c.req.query("rank") ?? "";
    return c.json({ items: browseWeapons(dbs.gameDb, weaponType, q, rank) });
  });

  app.get("/api/browse/armors", (c) => {
    const rank = c.req.query("rank") ?? "";
    const armorType = c.req.query("armor_type") ?? "";
    const q = c.req.query("q") ?? "";
    return c.json({ items: browseArmors(dbs.gameDb, rank, armorType, q) });
  });

  app.get("/api/browse/monsters", (c) => {
    const size = c.req.query("size") ?? "large";
    const q = c.req.query("q") ?? "";
    return c.json({ items: browseMonsters(dbs.gameDb, size, q) });
  });

  app.get("/api/items/:idOrSlug/farming-plan", (c) => {
    const data = getItemFarmingPlan(dbs.gameDb, c.req.param("idOrSlug"));
    if (!data) {
      return c.json({ error: "Material tidak ditemukan di database lokal." }, 404);
    }
    return c.json(data);
  });

  app.get("/api/charms/:idOrSlug/tree", (c) => {
    const fromRaw = c.req.query("from");
    const toRaw = c.req.query("to");
    const fromLevel = fromRaw !== undefined ? Number.parseInt(fromRaw, 10) : undefined;
    const toLevel = toRaw !== undefined ? Number.parseInt(toRaw, 10) : undefined;
    const data = getCharmTree(
      dbs.gameDb,
      c.req.param("idOrSlug"),
      fromLevel !== undefined && !Number.isNaN(fromLevel) ? fromLevel : undefined,
      toLevel !== undefined && !Number.isNaN(toLevel) ? toLevel : undefined
    );
    if (!data) {
      return c.json({ error: "Charm tidak ditemukan di database lokal." }, 404);
    }
    return c.json(data);
  });

  app.get("/api/weapons/:idOrSlug/tree", (c) => {
    const fromRaw = c.req.query("from");
    const fromStep = fromRaw !== undefined ? Number.parseInt(fromRaw, 10) : undefined;
    const data = getWeaponTree(
      dbs.gameDb,
      c.req.param("idOrSlug"),
      fromStep !== undefined && !Number.isNaN(fromStep) ? fromStep : undefined
    );
    if (!data) {
      return c.json({ error: "Senjata tidak ditemukan di database lokal." }, 404);
    }
    return c.json(data);
  });

  app.get("/api/armors/:idOrSlug", (c) => {
    const data = getArmorDetail(dbs.gameDb, c.req.param("idOrSlug"));
    if (!data) {
      return c.json({ error: "Armor tidak ditemukan di database lokal." }, 404);
    }
    return c.json(data);
  });

  app.get("/api/monsters/:idOrSlug", (c) => {
    const data = getMonsterDetail(dbs.gameDb, c.req.param("idOrSlug"));
    if (!data) {
      return c.json({ error: "Monster tidak ditemukan di database lokal." }, 404);
    }
    return c.json(data);
  });

  app.get("/api/user/profile", (c) => {
    return c.json(getUserProfile(dbs.userDb));
  });

  app.put("/api/user/profile", async (c) => {
    const body = await c.req.json().catch(() => null);
    const parsed = profilePatchSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: "Input profil tidak valid.", details: parsed.error.flatten() }, 400);
    }
    return c.json(updateUserProfile(dbs.userDb, parsed.data));
  });

  app.get("/api/wishlist", (c) => {
    return c.json(getWishlistSummary(dbs.gameDb, dbs.userDb));
  });

  app.post("/api/wishlist/targets", async (c) => {
    const body = await c.req.json().catch(() => null);
    const parsed = wishlistAddSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: "Target wishlist tidak valid.", details: parsed.error.flatten() }, 400);
    }
    const created = addWishlistTarget(dbs.gameDb, dbs.userDb, parsed.data);
    return c.json(created, 201);
  });

  app.delete("/api/wishlist/targets/:id", (c) => {
    const id = Number.parseInt(c.req.param("id"), 10);
    if (Number.isNaN(id)) {
      return c.json({ error: "ID wishlist tidak valid." }, 400);
    }
    const deleted = removeWishlistTarget(dbs.userDb, id);
    if (!deleted) {
      return c.json({ error: "Target wishlist tidak ditemukan." }, 404);
    }
    return c.json({ deleted: true, id });
  });

  app.put("/api/wishlist/materials/:itemId", async (c) => {
    const itemId = Number.parseInt(c.req.param("itemId"), 10);
    if (Number.isNaN(itemId)) {
      return c.json({ error: "ID material tidak valid." }, 400);
    }
    const body = await c.req.json().catch(() => null);
    const parsed = ownedQtySchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: "Jumlah dimiliki tidak valid." }, 400);
    }
    return c.json(setMaterialOwnedQty(dbs.userDb, itemId, parsed.data.owned_qty));
  });

  app.get("/api/unlocks", (c) => {
    return c.json(getUnlockOverview(dbs.gameDb, dbs.userDb));
  });

  app.put("/api/unlocks/steps/:stepId", async (c) => {
    const body = await c.req.json().catch(() => null);
    const parsed = stepCompletedSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: "Status langkah tidak valid." }, 400);
    }
    const result = setStepCompleted(dbs.gameDb, dbs.userDb, c.req.param("stepId"), parsed.data.completed);
    if (!result) {
      return c.json({ error: "Langkah unlock tidak ditemukan." }, 404);
    }
    return c.json(result);
  });

  app.get("/api/canteen", (c) => {
    return c.json(getCanteenOverview(dbs.gameDb, dbs.userDb));
  });

  app.put("/api/canteen/ingredients", async (c) => {
    const body = await c.req.json().catch(() => null);
    const parsed = ingredientsSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: "Daftar bahan tidak valid." }, 400);
    }
    const result = setIngredientsUnlocked(dbs.gameDb, dbs.userDb, parsed.data.ids, parsed.data.unlocked);
    if (result.updated.length === 0) {
      return c.json({ error: "Bahan canteen tidak ditemukan.", unknown: result.unknown }, 404);
    }
    return c.json(result);
  });

  app.get("/api/canteen/platter", (c) => {
    const raw = c.req.query("skills") ?? "";
    const names = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 6);
    if (names.length === 0) {
      return c.json({ error: "Pilih minimal satu skill Felyne." }, 400);
    }
    return c.json(planPlatter(dbs.gameDb, dbs.userDb, names));
  });

  app.get("/api/builds/catalog", (c) => c.json(getBuildCatalog(dbs.gameDb)));

  app.get("/api/builds", (c) => {
    const weapon = c.req.query("weapon");
    if (!weapon) return c.json({ error: "Parameter weapon wajib diisi." }, 400);
    const known = getBuildCatalog(dbs.gameDb).weapon_types.some((w) => w.key === weapon);
    if (!known) return c.json({ error: `Jenis senjata '${weapon}' tidak dikenal.` }, 404);
    return c.json(
      getBuilds(dbs.gameDb, { weapon_type: weapon, stage: c.req.query("stage") ?? null, context: c.req.query("context") ?? null })
    );
  });

  app.get("/api/builds/:id", (c) => {
    const build = getBuildById(dbs.gameDb, c.req.param("id"));
    if (!build) return c.json({ error: "Build tidak ditemukan." }, 404);
    return c.json(build);
  });

  app.post("/api/builds/:id/wishlist", (c) => {
    const result = addBuildToWishlist(dbs.gameDb, dbs.userDb, c.req.param("id"));
    if (!result) return c.json({ error: "Build tidak ditemukan." }, 404);
    return c.json(result);
  });

  app.get("/api/backup", (c) => {
    const file = exportBackup(dbs.userDb);
    const day = localStamp().slice(0, 10);
    c.header("Content-Disposition", `attachment; filename="hunters-ledger-backup-${day}.json"`);
    c.header("Cache-Control", "no-store");
    return c.json(file);
  });

  app.post("/api/backup/restore", async (c) => {
    const body = await c.req.json().catch(() => null);
    if (body === null) return c.json({ error: "Isi file bukan JSON yang valid." }, 400);
    const result = restoreBackup(dbs.userDb, dbs.userDbPath, body);
    if (!result.ok) return c.json({ error: result.error }, 400);
    return c.json(result);
  });

  app.get("/api/calc/reference", (c) => c.json(getCalcReference(dbs.gameDb)));

  app.get("/api/calc/weapons", (c) =>
    c.json({ weapons: searchCalcWeapons(dbs.gameDb, c.req.query("q") ?? null, c.req.query("slug") ?? null) }),
  );

  app.get("/api/decorations/farming", (c) => {
    const result = getDecoFarming(dbs.gameDb, c.req.query("deco") ?? null);
    if (!result) return c.json({ error: "Dekorasi tidak ditemukan." }, 404);
    return c.json(result);
  });

  app.get("/api/playbooks", (c) => c.json(getPlaybookIndex(dbs.gameDb)));

  app.get("/api/playbooks/:weapon", (c) => {
    const pb = getPlaybook(dbs.gameDb, c.req.param("weapon"));
    if (!pb) return c.json({ error: "Playbook untuk senjata ini belum tersedia." }, 404);
    return c.json(pb);
  });

  app.get("/api/guiding-lands", (c) => {
    return c.json(getGuidingLandsOverview(dbs.gameDb, dbs.userDb));
  });

  app.get("/api/guiding-lands/plan", (c) => {
    return c.json(getGuidingLandsPlan(dbs.gameDb, dbs.userDb));
  });

  app.put("/api/guiding-lands/levels", async (c) => {
    const body = await c.req.json().catch(() => null);
    const parsed = glLevelsSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: "Level region harus angka 1 sampai 7." }, 400);
    }
    return c.json({ levels: setRegionLevels(dbs.userDb, parsed.data.levels) });
  });

  app.put("/api/guiding-lands/cap", async (c) => {
    const body = await c.req.json().catch(() => null);
    const parsed = glCapSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: "Batas total level harus angka 6 sampai 42." }, 400);
    }
    setTotalCap(dbs.userDb, parsed.data.total_cap);
    return c.json({ total_cap: parsed.data.total_cap });
  });

  // Serve compiled frontend assets and SPA routes from the same port for PC + LAN phone access.
  const webDistDir = path.join(PROJECT_ROOT, "web", "dist");
  const webDistRel = path.relative(process.cwd(), webDistDir).replaceAll("\\", "/");
  app.use("/assets/*", serveStatic({ root: webDistRel }));
  app.use("/favicon.svg", serveStatic({ root: webDistRel }));
  app.use("/icons/*", serveStatic({ root: webDistRel }));
  app.use("/img/*", serveStatic({ root: webDistRel }));
  app.use("/manifest.webmanifest", async (c, next) => {
    await next();
    if (c.res.ok) c.res.headers.set("Content-Type", "application/manifest+json");
  });
  app.use("/manifest.webmanifest", serveStatic({ root: webDistRel }));
  // The service worker must never be served from the HTTP cache, or a new build would not reach installed apps.
  app.use("/sw.js", async (c, next) => {
    await next();
    if (c.res.ok) c.res.headers.set("Cache-Control", "no-cache");
  });
  app.use("/sw.js", serveStatic({ root: webDistRel }));
  app.get("*", (c) => {
    if (c.req.path.startsWith("/api/")) {
      return c.json({ error: "Endpoint tidak ditemukan." }, 404);
    }
    const indexPath = path.join(webDistDir, "index.html");
    if (!fs.existsSync(indexPath)) {
      return c.text("Frontend belum dibuild. Jalankan 'npm run build:web' terlebih dahulu.", 503);
    }
    return c.html(fs.readFileSync(indexPath, "utf-8"));
  });

  return app;
}
