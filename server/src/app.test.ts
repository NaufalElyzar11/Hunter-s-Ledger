import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { openDatabases, type DbHandles } from "./db/connection.js";
import { createApp } from "./app.js";

describe("Hunter's Ledger Fase 0 & 1 API", () => {
  let dbs: DbHandles;
  let app: ReturnType<typeof createApp>;
  let tmpDir: string;

  before(() => {
    // Tests run against a throwaway user.db so the hunter's real profile and Wishlist are never modified.
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ledger-test-"));
    dbs = openDatabases(undefined, { userDbPath: path.join(tmpDir, "user.db") });
    app = createApp(dbs, 3470);
  });

  after(() => {
    dbs.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("GET /api/health returns database counts and default xbox profile", async () => {
    const res = await app.request("/api/health");
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.app, "Hunter's Ledger");
    assert.equal(body.status, "ok");
    assert.equal(body.counts.items, 1339);
    assert.equal(body.counts.monsters, 93);
    assert.equal(body.counts.charms, 317);
    assert.equal(body.counts.weapons, 3544);
    assert.equal(body.profile.control_scheme, "xbox");
  });

  it("GET /api/search supports Indonesian aliases and runs under 50ms", async () => {
    const res = await app.request("/api/search?q=charm+es");
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.ok(body.took_ms < 50, `Expected search under 50ms, got ${body.took_ms}ms`);
    assert.ok(
      body.results.some((r: { title: string }) => r.title.startsWith("Frost Charm")),
      "Expected Frost Charm in results"
    );
  });

  it("GET /api/items/rathian-mantle/farming-plan ranks Elder Melder and 18% Gold Investigation", async () => {
    const res = await app.request("/api/items/rathian-mantle/farming-plan");
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.item.name, "Rathian Mantle");
    assert.equal(body.strategies[0].kind, "melder");
    assert.match(body.strategies[0].title, /Celestial Wyverian Print/);

    const topHunt = body.strategies.find((s: { kind: string }) => s.kind === "monster_hunt");
    assert.ok(topHunt, "Expected monster_hunt strategy");
    assert.equal(topHunt.best_percentage, 18);
    assert.ok(topHunt.actions.some((a: string) => a.includes("Capture")));
  });

  it("GET /api/items/tempered-icehide/farming-plan resolves Guiding Lands Coral Lv 5+ and Geology tip", async () => {
    const res = await app.request("/api/items/tempered-icehide/farming-plan");
    assert.equal(res.status, 200);
    const body = await res.json();
    const glStrat = body.strategies.find((s: { kind: string }) => s.kind === "guiding_lands_monster");
    assert.ok(glStrat, "Expected guiding_lands_monster strategy");
    assert.match(glStrat.title, /Coral Lv 5\+/);
    assert.ok(glStrat.actions.some((a: string) => a.includes("Geology Lv 1")));
  });

  it("GET /api/items/guiding-reef-crystal/farming-plan resolves Coral Giant Mining Outcrop", async () => {
    const res = await app.request("/api/items/guiding-reef-crystal/farming-plan");
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.guiding_lands_gathering.region, "Coral");
    assert.equal(body.guiding_lands_gathering.node_type, "Giant Mining Outcrop");
    assert.equal(body.strategies[0].kind, "guiding_lands_gathering");
  });

  it("GET /api/items/fatalis-evil-eye/farming-plan marks Fatalis Evil Eye non-meldable", async () => {
    const res = await app.request("/api/items/fatalis-evil-eye/farming-plan");
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.melder, null);
    assert.ok(body.tactical_notes.some((n: string) => n.includes("2nd Head Break")));
  });

  it("GET /api/charms/frost-charm-v/tree aggregates BOM for Lv 2 -> Lv 5 with source hints", async () => {
    const res = await app.request("/api/charms/frost-charm-v/tree?from=2&to=5");
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.max_level, 5);
    assert.equal(body.levels.length, 5);
    assert.deepEqual(body.selected_range, { from_level: 2, to_level: 5 });

    const phantomcore = body.bill_of_materials.find((m: { item_name: string }) => m.item_name === "Phantomcore Ore");
    assert.ok(phantomcore, "Expected Phantomcore Ore in BOM");
    assert.equal(phantomcore.total_quantity, 2);
    assert.deepEqual(phantomcore.needed_at_levels, [4, 5]);

    const tempIcehide = body.bill_of_materials.find((m: { item_name: string }) => m.item_name === "Tempered Icehide");
    assert.ok(tempIcehide, "Expected Tempered Icehide in BOM");
    assert.equal(tempIcehide.total_quantity, 3);
    assert.match(tempIcehide.source_hint, /GL Coral Lv 5\+/);

    const reefCrystal = body.bill_of_materials.find((m: { item_name: string }) => m.item_name === "Guiding Reef Crystal");
    assert.ok(reefCrystal, "Expected Guiding Reef Crystal in BOM");
    assert.match(reefCrystal.source_hint, /GL Coral/);
  });

  it("GET /api/weapons and /api/armors return crafting recipes and browse lists", async () => {
    const wBrowse = await app.request("/api/browse/weapons?weapon_type=gunlance&rank=MR");
    assert.equal(wBrowse.status, 200);
    const wList = await wBrowse.json();
    assert.ok(wList.items.length > 10, "Expected MR Gunlances");

    const firstGl = wList.items[0];
    const wTree = await app.request(`/api/weapons/${firstGl.slug}/tree`);
    assert.equal(wTree.status, 200);
    const wDetail = await wTree.json();
    assert.equal(wDetail.weapon.weapon_type, "gunlance");
    assert.ok(wDetail.steps.length >= 1);

    const aBrowse = await app.request("/api/browse/armors?rank=MR&q=kaiser");
    assert.equal(aBrowse.status, 200);
    const aList = await aBrowse.json();
    assert.ok(aList.items.length >= 3, "Expected MR Kaiser pieces");

    const aRes = await app.request(`/api/armors/${aList.items[0].slug}`);
    assert.equal(aRes.status, 200);
    const aDetail = await aRes.json();
    assert.ok(aDetail.materials.length >= 1);
  });

  it("GET /api/monsters/alatreon returns multi-phase hitzones and Elder Dragon trap immunity", async () => {
    const res = await app.request("/api/monsters/alatreon");
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.monster.name, "Alatreon");
    assert.equal(body.monster.capturable, false);

    const firePhase = body.hitzone_phases.find((p: { phase: string }) => p.phase === "Fire");
    assert.ok(firePhase, "Expected Fire phase hitzones");
    const head = firePhase.parts.find((p: { part_name: string }) => p.part_name === "Head");
    assert.equal(head.cut, 85);
    assert.equal(head.cut_wex, true);
    const arms = firePhase.parts.find((p: { part_name: string }) => p.part_name === "Arms");
    assert.equal(arms.ice, 22);
  });

  it("Wishlist API supports adding Frost Charm, updating owned material, grouping hunt plan, and cleanup", async () => {
    const addRes = await app.request("/api/wishlist/targets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        target_type: "charm",
        target_id: "frost-charm-i",
        from_level: 3,
        to_level: 5,
      }),
    });
    assert.equal(addRes.status, 201);
    const created = await addRes.json();

    const listRes = await app.request("/api/wishlist");
    assert.equal(listRes.status, 200);
    const summary = await listRes.json();
    assert.ok(summary.targets.some((t: { id: number }) => t.id === created.id));
    assert.ok(summary.hunt_plan.some((g: { group_title: string }) => g.group_title.includes("Coral")));

    const reef = summary.materials.find((m: { item_name: string }) => m.item_name === "Guiding Reef Crystal");
    assert.ok(reef, "Expected Guiding Reef Crystal in wishlist BOM");

    const updRes = await app.request(`/api/wishlist/materials/${reef.item_id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ owned_qty: 1 }),
    });
    assert.equal(updRes.status, 200);

    // Clean up test rows so local user.db stays empty after test run.
    await app.request(`/api/wishlist/materials/${reef.item_id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ owned_qty: 0 }),
    });
    const delRes = await app.request(`/api/wishlist/targets/${created.id}`, { method: "DELETE" });
    assert.equal(delRes.status, 200);
  });

  it("PUT /api/user/profile validates input and persists changes cleanly", async () => {
    const bad = await app.request("/api/user/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ control_scheme: "switch" }),
    });
    assert.equal(bad.status, 400);

    const ok = await app.request("/api/user/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hunter_mr: 75, control_scheme: "pc" }),
    });
    assert.equal(ok.status, 200);
    const updated = await ok.json();
    assert.equal(updated.hunter_mr, 75);
    assert.equal(updated.control_scheme, "pc");

    await app.request("/api/user/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hunter_mr: 1, control_scheme: "xbox" }),
    });
  });
});
