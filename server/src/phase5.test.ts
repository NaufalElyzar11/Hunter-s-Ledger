import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openDatabases, type DbHandles } from "./db/connection.js";
import { createApp } from "./app.js";

type Json = Record<string, any>;

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const imgDir = path.join(repoRoot, "web", "public", "img");

describe("Hunter's Ledger Fase 5 (gambar dan data pendukung tampilan)", () => {
  let dbs: DbHandles;
  let app: ReturnType<typeof createApp>;
  let tmpDir: string;

  before(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ledger-phase5-"));
    dbs = openDatabases(undefined, { userDbPath: path.join(tmpDir, "user.db") });
    app = createApp(dbs, 3470);
  });

  after(() => {
    dbs.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("image manifest only points at files that exist and at monsters and items in game.db", () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(imgDir, "manifest.json"), "utf8")) as Json;
    for (const group of ["monsters", "items", "weapons", "armor", "ui", "regions"]) {
      const entries = Object.values(manifest[group] as Record<string, string>);
      assert.ok(entries.length > 0, `manifest.${group} is empty`);
      for (const rel of entries) {
        assert.ok(fs.existsSync(path.join(imgDir, rel)), `missing image file ${rel}`);
      }
    }

    const monsterSlugs = new Set(
      (dbs.gameDb.prepare("SELECT slug FROM monsters").all() as { slug: string }[]).map((r) => r.slug)
    );
    for (const slug of Object.keys(manifest.monsters)) assert.ok(monsterSlugs.has(slug), `unknown monster ${slug}`);
    assert.ok(manifest.monsters["rathalos"], "Rathalos portrait expected");
    assert.equal(manifest.monsters["fatalis"], undefined, "Fatalis has no portrait in the dataset; no stand-in image");

    const itemSlugs = new Set(
      (dbs.gameDb.prepare("SELECT slug FROM items").all() as { slug: string }[]).map((r) => r.slug)
    );
    const itemKeys = Object.keys(manifest.items);
    assert.ok(itemKeys.length > 1300);
    for (const slug of itemKeys) assert.ok(itemSlugs.has(slug), `unknown item ${slug}`);
    assert.equal(Object.keys(manifest.weapons).length, 14);
  });

  it("wishlist hunt plan carries the monster slug so the app can show its portrait", async () => {
    const addRes = await app.request("/api/wishlist/targets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ target_type: "charm", target_id: "attack-charm-i", from_level: 0, to_level: 3 }),
    });
    assert.equal(addRes.status, 201);
    const summary = (await (await app.request("/api/wishlist")).json()) as Json;
    const hunts = summary.hunt_plan.filter((g: Json) => g.group_type === "monster_hunt");
    assert.ok(hunts.length > 0, "Expected at least one monster hunt group");
    for (const g of hunts) {
      assert.equal(typeof g.monster_slug, "string");
      const row = dbs.gameDb.prepare("SELECT name FROM monsters WHERE slug = ?").get(g.monster_slug) as { name: string } | undefined;
      assert.ok(row, `hunt group points at unknown monster ${g.monster_slug}`);
    }
  });
});
