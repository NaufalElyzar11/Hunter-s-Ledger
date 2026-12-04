import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { openDatabases, type DbHandles } from "./db/connection.js";
import { createApp } from "./app.js";

type Json = Record<string, any>;

describe("Hunter's Ledger Fase 4 API (kalkulator, backup, PWA)", () => {
  let dbs: DbHandles;
  let app: ReturnType<typeof createApp>;
  let tmpDir: string;

  before(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ledger-phase4-"));
    dbs = openDatabases(undefined, { userDbPath: path.join(tmpDir, "user.db") });
    app = createApp(dbs, 3470);
  });

  after(() => {
    dbs.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("GET /api/calc/reference parses skill numbers from in-game descriptions", async () => {
    const res = await app.request("/api/calc/reference");
    assert.equal(res.status, 200);
    const body = (await res.json()) as Json;
    assert.equal(body.weapon_classes.length, 14);
    assert.equal(body.weapon_classes.find((w: Json) => w.key === "great-sword").multiplier, 4.8);
    assert.deepEqual(body.crit, { positive_bonus_pct: 25, negative_penalty_pct: 25 });
    const skill = (name: string) => body.skills.find((s: Json) => s.name === name);
    assert.equal(skill("Critical Eye").max_level, 7);
    assert.equal(skill("Critical Eye").levels[6].affinity, 40);
    const wex3 = skill("Weakness Exploit").levels[2];
    assert.deepEqual([wex3.affinity, wex3.affinity_wound], [30, 20]);
    assert.equal(skill("Critical Boost").levels[2].crit_bonus, 40);
    const ab4 = skill("Attack Boost").levels[3];
    assert.deepEqual([ab4.attack, ab4.affinity], [12, 5]);
    assert.equal(skill("Agitator").levels[6].attack, 28);
    const guard = body.reference.find((r: Json) => r.skill === "Guard");
    assert.equal(guard.levels.length, 5);
    assert.ok(body.reference.some((r: Json) => r.skill === "Evade Window"));
  });

  it("GET /api/calc/weapons finds weapons by name and by slug", async () => {
    const found = (await (await app.request("/api/calc/weapons?q=true%20fatalis%20gun")).json()) as Json;
    const tf = found.weapons.find((w: Json) => w.name === "True Fatalis Gunlance");
    assert.ok(tf);
    assert.equal(tf.attack, 897);
    const bySlug = (await (await app.request(`/api/calc/weapons?slug=${tf.slug}`)).json()) as Json;
    assert.equal(bySlug.weapons.length, 1);
    const short = (await (await app.request("/api/calc/weapons?q=a")).json()) as Json;
    assert.equal(short.weapons.length, 0);
  });

  it("backup export and restore round-trip every user table and keep a safety copy", async () => {
    await app.request("/api/user/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hunter_mr: 250, hunter_hr: 999, control_scheme: "pc" }),
    });
    const exp = await app.request("/api/backup");
    assert.equal(exp.status, 200);
    assert.match(exp.headers.get("content-disposition") ?? "", /hunters-ledger-backup-\d{4}-\d{2}-\d{2}\.json/);
    const file = (await exp.json()) as Json;
    assert.equal(file.format, "hunters-ledger-backup");
    assert.equal(file.tables.user_profile[0].hunter_mr, 250);
    assert.equal(file.tables.guiding_lands_levels.length, 6);

    await app.request("/api/user/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hunter_mr: 5, hunter_hr: 10, control_scheme: "xbox" }),
    });
    const res = await app.request("/api/backup/restore", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(file),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as Json;
    assert.equal(body.counts.user_profile, 1);
    assert.ok(fs.existsSync(path.join(tmpDir, body.safety_copy)), "safety copy written next to user.db");
    const profile = (await (await app.request("/api/user/profile")).json()) as Json;
    assert.equal(profile.hunter_mr ?? profile.profile?.hunter_mr, 250);
  });

  it("backup restore rejects foreign files and unknown columns without touching data", async () => {
    const bad = await app.request("/api/backup/restore", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ format: "something-else", version: 1, tables: {} }),
    });
    assert.equal(bad.status, 400);
    const file = (await (await app.request("/api/backup")).json()) as Json;
    file.tables.user_profile[0].evil = "x";
    const cols = await app.request("/api/backup/restore", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(file),
    });
    assert.equal(cols.status, 400);
    assert.match(((await cols.json()) as Json).error, /evil/);
    const broken = (await (await app.request("/api/backup")).json()) as Json;
    broken.tables.user_profile[0].control_scheme = "gamecube";
    const rolled = await app.request("/api/backup/restore", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(broken),
    });
    assert.equal(rolled.status, 400);
    const profile = (await (await app.request("/api/user/profile")).json()) as Json;
    assert.equal(profile.hunter_mr ?? profile.profile?.hunter_mr, 250, "failed restore rolls back");
  });

  it("serves the PWA manifest and service worker", async () => {
    const m = await app.request("/manifest.webmanifest");
    assert.equal(m.status, 200);
    assert.match(m.headers.get("content-type") ?? "", /application\/manifest\+json/);
    assert.equal(((await m.json()) as Json).display, "standalone");
    const sw = await app.request("/sw.js");
    assert.equal(sw.status, 200);
    assert.equal(sw.headers.get("cache-control"), "no-cache");
    const icon = await app.request("/icons/icon-192.png");
    assert.equal(icon.status, 200);
  });
});
