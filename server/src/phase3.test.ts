import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { openDatabases, type DbHandles } from "./db/connection.js";
import { createApp } from "./app.js";

type Json = Record<string, any>;

function groupHas(body: Json, gid: string, monster: string): boolean {
  return body.groups.find((g: Json) => g.id === gid).monsters.some((m: Json) => m.name === monster);
}

describe("Hunter's Ledger Fase 3 API (Build Explorer, Playbook)", () => {
  let dbs: DbHandles;
  let app: ReturnType<typeof createApp>;
  let tmpDir: string;

  before(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ledger-phase3-"));
    dbs = openDatabases(undefined, { userDbPath: path.join(tmpDir, "user.db") });
    app = createApp(dbs, 3470);
  });

  after(() => {
    dbs.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("GET /api/builds/catalog lists 14 weapon types, stages, contexts and matchup swaps", async () => {
    const res = await app.request("/api/builds/catalog");
    assert.equal(res.status, 200);
    const body = (await res.json()) as Json;
    assert.equal(body.weapon_types.length, 14);
    const gs = body.weapon_types.find((w: Json) => w.key === "great-sword");
    assert.ok(gs.build_count >= 10);
    assert.equal(gs.has_playbook, true);
    assert.deepEqual(
      body.contexts.map((c: Json) => c.key),
      ["general", "anti-alatreon-fire", "anti-alatreon-ice", "anti-fatalis"]
    );
    const vaal = body.matchups.find((m: Json) => m.id === "vaal-hazak");
    assert.equal(vaal.skill, "Effluvia Resistance");
    assert.equal(vaal.level, 3);
  });

  it("GET /api/builds filters by stage and context and returns computed skills", async () => {
    const res = await app.request("/api/builds?weapon=great-sword&context=anti-fatalis");
    assert.equal(res.status, 200);
    const body = (await res.json()) as Json;
    assert.equal(body.builds.length, 1);
    const b = body.builds[0];
    assert.equal(b.weapon.name, "Black Fatalis Blade");
    const ha = b.meta.skills.find((s: Json) => s.skill_name === "Heavy Artillery");
    assert.equal(ha.level, 2);
    assert.equal(b.armor.length, 5);
    assert.ok(b.set_bonuses.some((x: Json) => x.skill === "Inheritance" && x.active));
    assert.ok(b.budget.decorations.every((d: Json) => d.slot <= 3), "budget uses only Lv 1-3 decorations");
    // Progression path covers the general build of each curated stage in order.
    assert.deepEqual(
      body.progression.map((p: Json) => p.stage),
      ["low-rank", "high-rank", "early-mr", "mid-mr", "pre-shara", "post-story", "pre-fatalis", "endgame"]
    );

    const lb = (await (await app.request("/api/builds/gs-pre-fatalis")).json()) as Json;
    const agi = lb.meta.skills.find((s: Json) => s.skill_name === "Agitator");
    assert.equal(agi.cap, 7, "Agitator Secret from 2 Raging Brachy pieces lifts the cap to 7");
    assert.ok(lb.tools.some((t: Json) => t.name === "Temporal Mantle+" && t.unlock_chain_id));

    const bad = await app.request("/api/builds?weapon=spear");
    assert.equal(bad.status, 404);
  });

  it("Batch 2 builds match weapon mechanics (shelling type, phial, Artillery cap)", async () => {
    const gl = (await (await app.request("/api/builds?weapon=gunlance&stage=post-story")).json()) as Json;
    assert.equal(gl.builds[0].weapon.shelling, "wide 6");
    assert.equal(gl.builds[0].archetype.id, "gl-wide");
    const cbEnd = (await (await app.request("/api/builds/cb-endgame")).json()) as Json;
    const art = cbEnd.meta.skills.find((s: Json) => s.skill_name === "Artillery");
    assert.equal(art.cap, 5, "Inheritance lifts Artillery to Lv 5");
    assert.equal(art.level, 5);
    const cbPre = (await (await app.request("/api/builds/cb-pre-fatalis")).json()) as Json;
    assert.equal(cbPre.weapon.phial, "impact");
    assert.equal(cbPre.archetype.id, "cb-saed");
    const lance = (await (await app.request("/api/builds/lance-endgame")).json()) as Json;
    assert.equal(lance.meta.skills.find((s: Json) => s.skill_name === "Offensive Guard").level, 3);
  });

  it("Batch 3 ranged builds carry focus ammo and coatings from game data", async () => {
    const lbg = (await (await app.request("/api/builds/lbg-endgame")).json()) as Json;
    assert.deepEqual(lbg.focus_ammo, { ammo: "pierce", level: 2 });
    const row = lbg.weapon.ranged.ammo.find((a: Json) => a.ammo === "pierce" && a.level === 2);
    assert.equal(row.rapid, true);
    assert.equal(lbg.archetype.id, "lbg-rapid");
    const hbg = (await (await app.request("/api/builds?weapon=heavy-bowgun&context=anti-alatreon-fire")).json()) as Json;
    assert.equal(hbg.builds[0].focus_ammo.ammo, "freeze");
    assert.equal(hbg.builds[0].meta.skills.find((s: Json) => s.skill_name === "Ice Attack").level, 6);
    const bow = (await (await app.request("/api/builds/bow-endgame")).json()) as Json;
    assert.equal(bow.coating, "power");
    assert.ok(bow.weapon.ranged.coatings.includes("power"));
    const tree = (await (await app.request("/api/weapons/vor-buster/tree")).json()) as Json;
    assert.equal(tree.ranged.kind, "bowgun");
    assert.equal(tree.ranged.ammo.find((a: Json) => a.ammo === "normal" && a.level === 3).clip, 8);
    const gs = (await (await app.request("/api/weapons/black-fatalis-blade/tree")).json()) as Json;
    assert.equal(gs.ranged, null);
  });

  it("Low Rank and High Rank builds respect rank gear and decoration limits", async () => {
    const lr = (await (await app.request("/api/builds/gs-low-rank")).json()) as Json;
    assert.equal(lr.weapon.name, "Bone Slasher II");
    assert.equal(lr.meta.decorations.length, 0);
    const hr = (await (await app.request("/api/builds?weapon=great-sword&stage=high-rank")).json()) as Json;
    assert.equal(hr.builds.length, 1);
    assert.equal(hr.builds[0].weapon.name, "Purgation's Atrocity");
    assert.ok(hr.builds[0].set_bonuses.some((b: Json) => b.skill === "Master's Touch" && b.active));
    assert.ok(hr.builds[0].budget.decorations.every((d: Json) => d.slot <= 3));
    const cat = (await (await app.request("/api/builds/catalog")).json()) as Json;
    assert.ok(cat.weapon_types.every((w: Json) => w.stages_covered.length === 8), "every weapon covers all 8 stages");
  });

  it("GET /api/decorations/farming ranks sources for a specific jewel from per-jewel odds", async () => {
    const res = await app.request("/api/decorations/farming?deco=attack-jewel-4");
    assert.equal(res.status, 200);
    const body = (await res.json()) as Json;
    assert.equal(body.decoration.rarity, 12);
    assert.deepEqual(body.decoration.odds, [{ source: "Sealed Feystone", kind: "feystone", pct: 0.267 }]);
    // Best purple-box group gives Sealed 40%: 0.4 x 0.267% per box.
    assert.equal(body.decoration.invest[0].chance, 0.107);
    assert.ok(groupHas(body, body.decoration.invest[0].group_id, "Velkhana"));
    // Day of Ruin and similar give 3 guaranteed Sealed Feystones: 1 - (1 - 0.00267)^3.
    assert.equal(body.decoration.quests[0].guaranteed, 0.799);
    const sealed = body.feystones.find((f: Json) => f.name === "Sealed Feystone");
    assert.equal(sealed.complete, true);
    assert.equal(sealed.rates["12"], 8);
    assert.ok(body.conflicts.some((c: Json) => c.feystone === "Sealed Feystone" && c.published["12"] === 3));
    const mysterious = body.feystones.find((f: Json) => f.name === "Mysterious Feystone");
    assert.deepEqual(mysterious.rates, { "5": 85, "6": 15.01 });
    assert.equal(body.quests.MR[0].guaranteed[0].item, "Sealed Feystone");
    assert.ok(body.quests.tickets.some((q: Json) => q.name === "Mew are Number One!"));
    assert.equal(body.feystones.find((f: Json) => f.name === "Gold Melding Ticket").complete, false);
    assert.deepEqual(body.phases.find((p: Json) => p.stage === "high-rank").group_ids, ["hr-2", "hr-3"]);

    const ticket = (await (await app.request("/api/decorations/farming?deco=tenderizer-vitality-jewel-4")).json()) as Json;
    assert.ok(ticket.decoration.odds.some((o: Json) => o.source === "Astral Melding Ticket" && o.kind === "ticket"));
    const once = (await (await app.request("/api/decorations/farming?deco=antidote-jewel-4")).json()) as Json;
    assert.equal(once.decoration.odds.length, 0);
    assert.match(once.decoration.note, /A Queen At Heart/);

    const missing = await app.request("/api/decorations/farming?deco=nope");
    assert.equal(missing.status, 404);
    const search = (await (await app.request("/api/search?q=tenderizer%20jewel")).json()) as Json;
    assert.ok(search.results.some((r: Json) => r.entity_type === "decoration"));
  });

  it("True Fatalis Gunlance uses its corrected Normal Lv 7 shelling", async () => {
    const b = (await (await app.request("/api/builds/gl-endgame")).json()) as Json;
    assert.equal(b.archetype.id, "gl-normal");
    assert.equal(b.weapon.shelling, "normal 7");
  });

  it("POST /api/builds/:id/wishlist adds weapon, 5 armor pieces and the charm", async () => {
    const res = await app.request("/api/builds/ls-endgame/wishlist", { method: "POST" });
    assert.equal(res.status, 200);
    const body = (await res.json()) as Json;
    assert.equal(body.added.length, 7);
    const wl = (await (await app.request("/api/wishlist")).json()) as Json;
    assert.ok(wl.targets.some((t: Json) => t.target_type === "weapon" && t.target_id === "fatalis-zaggespanon"));
    assert.ok(wl.targets.some((t: Json) => t.target_type === "charm" && t.to_level === 5));
    const missing = await app.request("/api/builds/nope/wishlist", { method: "POST" });
    assert.equal(missing.status, 404);
  });

  it("GET /api/playbooks/:weapon returns archetypes, combos with control tokens, and linked builds", async () => {
    const idx = (await (await app.request("/api/playbooks")).json()) as Json;
    assert.equal(idx.weapons.length, 14);
    assert.equal(idx.weapons.filter((w: Json) => w.available).length, 14);

    const res = await app.request("/api/playbooks/long-sword");
    assert.equal(res.status, 200);
    const pb = (await res.json()) as Json;
    assert.equal(pb.clutch.tenderize_hits, 2);
    const iai = pb.archetypes.find((a: Json) => a.id === "ls-iai");
    const counter = iai.combos.find((c: Json) => c.situation === "neutral");
    assert.deepEqual(counter.steps[1].tokens, ["R2", "X"]);
    const tokenMap = Object.fromEntries(pb.control_tokens.map((t: Json) => [t.token, t]));
    assert.equal(tokenMap.R2.xbox, "RT");
    assert.equal(tokenMap.T.ps, "△");
    assert.ok(iai.builds.length >= 1);

    const gs = (await (await app.request("/api/playbooks/great-sword")).json()) as Json;
    const frost = gs.archetypes.find((a: Json) => a.id === "gs-frostcraft");
    assert.ok(frost.builds.some((b: Json) => b.id === "gs-frostcraft"));

    const gl = (await (await app.request("/api/playbooks/gunlance")).json()) as Json;
    assert.deepEqual(
      gl.archetypes.map((a: Json) => a.id),
      ["gl-normal", "gl-long", "gl-wide", "gl-slaplance"]
    );
    assert.equal(gl.clutch.weight, "light");
    const cb = (await (await app.request("/api/playbooks/charge-blade")).json()) as Json;
    assert.equal(cb.clutch.tenderize_hits, 1);

    const none = await app.request("/api/playbooks/spear");
    assert.equal(none.status, 404);
  });

  it("GET /api/search finds builds and playbooks", async () => {
    const res = await app.request("/api/search?q=playbook%20long");
    const body = (await res.json()) as Json;
    assert.ok(body.results.some((r: Json) => r.entity_type === "playbook" && r.slug === "long-sword"));
    const res2 = await app.request("/api/search?q=anti%20fatalis");
    const body2 = (await res2.json()) as Json;
    assert.ok(body2.results.some((r: Json) => r.entity_type === "build"));
  });
});
