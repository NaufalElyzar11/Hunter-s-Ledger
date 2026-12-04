import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { openDatabases, type DbHandles } from "./db/connection.js";
import { createApp } from "./app.js";

type Json = Record<string, any>;

describe("Hunter's Ledger Fase 2 API (Unlocks, Canteen, Guiding Lands)", () => {
  let dbs: DbHandles;
  let app: ReturnType<typeof createApp>;
  let tmpDir: string;

  const put = (url: string, body: unknown) =>
    app.request(url, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

  before(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ledger-phase2-"));
    dbs = openDatabases(undefined, { userDbPath: path.join(tmpDir, "user.db") });
    app = createApp(dbs, 3470);
  });

  after(() => {
    dbs.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("GET /api/unlocks returns verified chains with quest facts from game.db", async () => {
    const res = await app.request("/api/unlocks");
    assert.equal(res.status, 200);
    const body = (await res.json()) as Json;
    assert.equal(body.chains.length, 24);
    assert.deepEqual(
      Array.from(new Set(body.chains.map((c: Json) => c.category))).sort(),
      ["facility", "progression", "specialized_tool"]
    );

    const temporal = body.chains.find((c: Json) => c.id === "tool-temporal-mantle");
    assert.ok(temporal, "Expected Temporal Mantle chain");
    assert.equal(temporal.tool.name, "Temporal Mantle+");
    assert.deepEqual(
      temporal.steps.map((s: Json) => s.title),
      ["Teostra the Infernal", "The Blazing Sun", "Pandora's Arena", "No Remorse, No Surrender", "Divine Surge"]
    );
    assert.equal(temporal.steps[0].status, "next");
    assert.equal(temporal.steps[1].status, "locked");

    const divine = temporal.steps[4].quest;
    assert.equal(divine.rank, "MR");
    assert.equal(divine.stars, 6);
    assert.equal(divine.location, "Coral Highlands");
    assert.deepEqual(
      divine.objective_monsters.map((m: Json) => m.name).sort(),
      ["Kirin", "Namielle"]
    );

    const dragonproof = body.chains.find((c: Json) => c.id === "tool-dragonproof-mantle");
    const delivery = dragonproof.steps.find((s: Json) => s.kind === "delivery");
    assert.deepEqual(
      delivery.items.map((i: Json) => `${i.item_name} x${i.qty}`),
      ["Teostra Fellwing x1", "Daora Fellwing x1"]
    );
  });

  it("PUT /api/unlocks/steps cascades prerequisites forward and dependents backward", async () => {
    const done = await put("/api/unlocks/steps/temporal-4", { completed: true });
    assert.equal(done.status, 200);
    const doneBody = (await done.json()) as Json;
    assert.deepEqual(
      doneBody.chain.steps.map((s: Json) => s.status),
      ["done", "done", "done", "done", "next"]
    );

    const undo = await put("/api/unlocks/steps/temporal-2", { completed: false });
    const undoBody = (await undo.json()) as Json;
    assert.deepEqual(
      undoBody.chain.steps.map((s: Json) => s.status),
      ["done", "next", "locked", "locked", "locked"]
    );

    assert.equal((await put("/api/unlocks/steps/tidak-ada", { completed: true })).status, 404);
    assert.equal((await put("/api/unlocks/steps/temporal-1", { completed: "ya" })).status, 400);

    await put("/api/unlocks/steps/temporal-1", { completed: false });
  });

  it("Facility chains gate Botanical slot 4 and the Boaboa Tailraider Signal behind their prerequisites", async () => {
    const body = (await (await app.request("/api/unlocks")).json()) as Json;
    const botanical = body.chains.find((c: Json) => c.id === "facility-botanical-research");
    assert.equal(botanical.total_steps, 13);
    const slot4 = botanical.steps.find((s: Json) => s.step_id === "botanical-slot4");
    assert.equal(slot4.status, "locked");
    assert.equal(slot4.quest.name, "Secret of the Ooze");
    assert.equal(slot4.quest.rank, "MR");
    assert.equal(slot4.quest.stars, 3);
    assert.equal(slot4.quest.location, "Elder's Recess");

    const softSoil = botanical.steps.find((s: Json) => s.step_id === "botanical-softsoil");
    assert.deepEqual(softSoil.items.map((i: Json) => `${i.item_name} x${i.qty}`), ["Dragonbone Relic x3"]);

    // Ticking slot 4 marks every Botanical upgrade before it (13 steps in total).
    const done = (await (await put("/api/unlocks/steps/botanical-slot4", { completed: true })).json()) as Json;
    assert.equal(done.changed_step_ids.length, 13);
    assert.equal(done.chain.completed_count, 13);
    await put("/api/unlocks/steps/botanical-slot2", { completed: false });
    await put("/api/unlocks/steps/botanical-box1", { completed: false });
    for (const id of ["botanical-slot3", "botanical-box2", "botanical-box3", "botanical-catalyst", "botanical-mega", "botanical-choice", "botanical-thick", "botanical-ancient"]) {
      await put(`/api/unlocks/steps/${id}`, { completed: false });
    }

    const palico = body.chains.find((c: Json) => c.id === "facility-palico-gadgets");
    const boaboa = palico.steps.find((s: Json) => s.step_id === "palico-boaboa-2");
    assert.equal(boaboa.quest.name, "By Our Powers Combined");
    assert.deepEqual(boaboa.quest.objective_monsters.map((m: Json) => m.name), ["Beotodus"]);
    const coral = palico.steps.find((s: Json) => s.step_id === "palico-coral");
    assert.deepEqual(coral.quest.objective_monsters.map((m: Json) => m.name), ["Tzitzi-Ya-Ku"]);
    assert.deepEqual(
      palico.steps.find((s: Json) => s.step_id === "palico-boaboa-1").depends_on,
      ["palico-gajalaka-2", "palico-boaboa-story"]
    );

    const search = (await (await app.request("/api/search?q=palico+gadget")).json()) as Json;
    assert.ok(search.results.some((r: Json) => r.slug === "facility-palico-gadgets"));
  });

  it("GET /api/guiding-lands returns the Lv 1-7 spawn matrix and progress-based level cap", async () => {
    const res = await app.request("/api/guiding-lands");
    assert.equal(res.status, 200);
    const body = (await res.json()) as Json;
    assert.deepEqual(
      body.regions.map((r: Json) => r.region),
      ["Forest", "Wildspire", "Coral", "Rotted", "Volcanic", "Tundra"]
    );
    assert.equal(body.max_region_level, 4);
    assert.equal(body.total_cap, 27);
    assert.equal(body.current_total, 6);

    const coral = body.regions.find((r: Json) => r.region === "Coral");
    const lv5 = coral.spawn_levels.find((l: Json) => l.level === 5);
    assert.ok(lv5.monsters.some((m: Json) => m.name === "Legiana" && m.tempered === true));
    const lv1 = coral.spawn_levels.find((l: Json) => l.level === 1);
    assert.ok(lv1.monsters.every((m: Json) => m.tempered === false));

    const forest = body.regions.find((r: Json) => r.region === "Forest");
    const exclusive = forest.exclusive_monsters.map((m: Json) => m.name).sort();
    assert.deepEqual(exclusive, ["Great Jagras", "Scarred Yian Garuga", "Tobi-Kadachi", "Yian Garuga"]);

    const volcanic = body.regions.find((r: Json) => r.region === "Volcanic");
    assert.equal(volcanic.unlock_quest, "Reveal Thyself, Destroyer");
    assert.equal(volcanic.unlocked_in_progress, false);

    assert.deepEqual(
      body.augments.weapon_slots.map((s: Json) => `${s.rarity}:${s.default_slots}`),
      ["10:5", "11:4", "12:3"]
    );
    const r12 = body.augments.armor_recipes.find((r: Json) => r.rarity === 12);
    assert.equal(r12.zenny, 60000);
    assert.deepEqual(
      r12.materials.map((m: Json) => `${m.item_name} x${m.qty}`),
      ["Great Spiritvein Gem x1", "Pure Dragon Blood x2"]
    );
    const recipes = body.augments.weapon_recipes as Json[];
    assert.equal(recipes.length, 71);
    const r10Attack1 = recipes.find((r) => r.rarity === 10 && r.augment === "Attack Increase" && r.level === 1);
    assert.equal(r10Attack1.slot_cost, 3);
    assert.equal(r10Attack1.research_points, 400);
    assert.deepEqual(
      r10Attack1.materials.map((m: Json) => `${m.item_name} x${m.qty}`),
      ["Flickering Flamepelt x9", "Fierce Dragonvein Bone x3", "Wasteland Cragbone x5"]
    );
    assert.ok(r10Attack1.materials.every((m: Json) => typeof m.item_slug === "string" && m.item_slug.length > 0));
    const r12Extra = recipes.filter((r) => r.rarity === 12 && r.augment === "Extra Slots");
    assert.deepEqual(r12Extra.map((r) => r.slots_added), [1, 1, 1]);
    assert.ok(body.augments.weapon_conflicts.length >= 5);

    // Ticking the MR 99 cap quest marks the earlier cap quests and lifts the region cap to Lv 7.
    await put("/api/unlocks/steps/glmr-mr99", { completed: true });
    const after99 = (await (await app.request("/api/guiding-lands")).json()) as Json;
    assert.equal(after99.max_region_level, 7);
    assert.ok(after99.level_caps.every((c: Json) => c.done === true));
    await put("/api/unlocks/steps/glmr-paean", { completed: false });
  });

  it("PUT /api/guiding-lands/levels and /cap validate and persist", async () => {
    assert.equal((await put("/api/guiding-lands/levels", { levels: { Coral: 9 } })).status, 400);
    assert.equal((await put("/api/guiding-lands/levels", { levels: { Moon: 3 } })).status, 400);

    const ok = await put("/api/guiding-lands/levels", { levels: { Coral: 7, Tundra: 5 } });
    assert.equal(ok.status, 200);
    const okBody = (await ok.json()) as Json;
    assert.equal(okBody.levels.Coral, 7);
    assert.equal(okBody.levels.Tundra, 5);

    assert.equal((await put("/api/guiding-lands/cap", { total_cap: 3 })).status, 400);
    assert.equal((await put("/api/guiding-lands/cap", { total_cap: 28 })).status, 200);
    const overview = (await (await app.request("/api/guiding-lands")).json()) as Json;
    assert.equal(overview.total_cap, 28);
    assert.equal(overview.current_total, 7 + 5 + 4);

    await put("/api/guiding-lands/levels", { levels: { Coral: 1, Tundra: 1 } });
    await put("/api/guiding-lands/cap", { total_cap: 27 });
  });

  it("GET /api/guiding-lands/plan turns Wishlist materials into region level targets", async () => {
    const add = await app.request("/api/wishlist/targets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ target_type: "charm", target_id: "frost-charm-i", from_level: 3, to_level: 5 }),
    });
    assert.equal(add.status, 201);
    const created = (await add.json()) as Json;

    const res = await app.request("/api/guiding-lands/plan");
    assert.equal(res.status, 200);
    const plan = (await res.json()) as Json;

    const icehide = plan.materials.find((m: Json) => m.item_name === "Tempered Icehide");
    assert.ok(icehide, "Expected Tempered Icehide in GL plan");
    assert.equal(icehide.best.region, "Coral");
    assert.equal(icehide.best.min_level, 5);
    assert.equal(icehide.best.tempered, true);

    const reef = plan.materials.find((m: Json) => m.item_name === "Guiding Reef Crystal");
    assert.equal(reef.best.source, "gathering");
    assert.equal(reef.best.region, "Coral");

    const coral = plan.regions.find((r: Json) => r.region === "Coral");
    assert.ok(coral.required_level >= 5);
    assert.equal(coral.meets, false);
    assert.equal(coral.above_progress_cap, true);
    assert.equal(typeof plan.fits_cap, "boolean");

    await app.request(`/api/wishlist/targets/${created.id}`, { method: "DELETE" });
  });

  it("Canteen API tracks ingredients and plans a 6-slot platter", async () => {
    const res = await app.request("/api/canteen");
    assert.equal(res.status, 200);
    const body = (await res.json()) as Json;
    assert.equal(body.summary.total, 114);
    assert.equal(body.summary.unlocked, 0);
    assert.equal(body.groups.length, 9);
    const prep = body.groups.find((g: Json) => g.key === "Preparation");
    assert.equal(prep.drink_only, true);
    assert.deepEqual(prep.skills.map((s: Json) => s.name), ["Felyne Cleats", "Felyne Tailor", "Felyne Safeguard"]);

    const tequila = body.ingredients.find((i: Json) => i.name === "Tequila de Locos");
    assert.equal(tequila.unlock.kind, "delivery");
    const alembic = body.ingredients.find((i: Json) => i.name === "Entrancing Alembic");
    assert.equal(alembic.unlock.account_item.name, "Snow White");
    const gulp = body.ingredients.find((i: Json) => i.name === "Greathorn's Gulp");
    assert.equal(gulp.unlock.quest.rank, "MR");

    const notReady = (await (await app.request("/api/canteen/platter?skills=Felyne%20Safeguard")).json()) as Json;
    assert.equal(notReady.ready, false);
    assert.equal(notReady.picks[0].missing_count, 6);

    const prepIds = body.ingredients.filter((i: Json) => i.group_key === "Preparation").map((i: Json) => i.id);
    const bulk = await put("/api/canteen/ingredients", { ids: prepIds, unlocked: true });
    assert.equal(bulk.status, 200);

    const ready = (await (await app.request("/api/canteen/platter?skills=Felyne%20Safeguard")).json()) as Json;
    assert.equal(ready.ready, true);
    assert.equal(ready.picks[0].ingredients.length, 6);
    assert.ok(ready.picks[0].ingredients.every((i: Json) => i.food_type === "Drink"));
    assert.equal(ready.free_slots, 0);

    const tooMany = (await (await app.request("/api/canteen/platter?skills=Felyne%20Moxie,Felyne%20Bombardier")).json()) as Json;
    assert.equal(tooMany.total_required, 10);
    assert.equal(tooMany.fits, false);

    const sameGroup = (await (await app.request("/api/canteen/platter?skills=Felyne%20Acrobat,Felyne%20Moxie")).json()) as Json;
    assert.equal(sameGroup.requested.length, 1);
    assert.equal(sameGroup.requested[0].name, "Felyne Moxie");
    assert.ok(sameGroup.warnings.length > 0);

    assert.equal((await put("/api/canteen/ingredients", { ids: ["bukan-bahan"], unlocked: true })).status, 404);
    assert.equal((await app.request("/api/canteen/platter")).status, 400);

    await put("/api/canteen/ingredients", { ids: prepIds, unlocked: false });
  });

  it("GET /api/search finds Fase 2 guide entries alongside game data under 50ms", async () => {
    const safeguard = (await (await app.request("/api/search?q=safeguard")).json()) as Json;
    assert.ok(safeguard.took_ms < 50, `Expected search under 50ms, got ${safeguard.took_ms}ms`);
    assert.ok(safeguard.results.some((r: Json) => r.entity_type === "canteen_skill" && r.title === "Felyne Safeguard"));

    const temporal = (await (await app.request("/api/search?q=temporal+mantle")).json()) as Json;
    assert.ok(temporal.results.some((r: Json) => r.entity_type === "unlock" && r.slug === "tool-temporal-mantle"));

    const guideOnly = (await (await app.request("/api/search?q=coral&type=guide")).json()) as Json;
    assert.ok(guideOnly.results.length > 0);
    assert.ok(guideOnly.results.every((r: Json) => ["unlock", "gl_region", "canteen_skill", "canteen_ingredient", "tool", "build", "playbook"].includes(r.entity_type)));

    const charm = (await (await app.request("/api/search?q=charm+es")).json()) as Json;
    assert.ok(charm.results.some((r: Json) => String(r.title).startsWith("Frost Charm")), "Fase 1 alias search must keep working");
  });
});
