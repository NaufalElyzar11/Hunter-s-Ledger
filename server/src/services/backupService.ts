import fs from "node:fs";
import path from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import { ensureUserSchema } from "../db/connection.js";

// Export / restore of every user.db table as one JSON file (Fase 4).

export const BACKUP_FORMAT = "hunters-ledger-backup";
export const BACKUP_VERSION = 1;

/** Every table in user.db that holds the hunter's own progress, in restore order. */
export const USER_TABLES = [
  "user_profile",
  "wishlist_targets",
  "wishlist_material_progress",
  "unlock_progress",
  "canteen_progress",
  "guiding_lands_levels",
  "user_settings",
] as const;

type Cell = string | number | null;
type Row = Record<string, Cell>;

const cell = z.union([z.string().max(2000), z.number().finite(), z.null()]);
const backupSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  version: z.literal(BACKUP_VERSION),
  exported_at: z.string().max(64),
  tables: z.object(
    Object.fromEntries(USER_TABLES.map((t) => [t, z.array(z.record(cell)).max(20000)])) as Record<
      (typeof USER_TABLES)[number],
      z.ZodArray<z.ZodRecord<z.ZodString, typeof cell>>
    >,
  ),
});

export type BackupFile = z.infer<typeof backupSchema>;

function columnsOf(userDb: DatabaseSync, table: string): string[] {
  return (userDb.prepare(`PRAGMA table_info(${table})`).all() as unknown as Array<{ name: string }>).map((c) => c.name);
}

/** Local date-time stamp (the PC's own clock) for file names, e.g. 2026-12-05_01-03-34. */
export function localStamp(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`;
}

export function exportBackup(userDb: DatabaseSync): BackupFile {
  const tables = {} as BackupFile["tables"];
  for (const t of USER_TABLES) {
    tables[t] = userDb.prepare(`SELECT * FROM ${t}`).all() as unknown as Row[];
  }
  return { format: BACKUP_FORMAT, version: BACKUP_VERSION, exported_at: new Date().toISOString(), tables };
}

export function summarizeBackup(file: BackupFile) {
  return Object.fromEntries(USER_TABLES.map((t) => [t, file.tables[t].length])) as Record<(typeof USER_TABLES)[number], number>;
}

export type RestoreResult =
  | { ok: true; counts: Record<string, number>; safety_copy: string }
  | { ok: false; error: string };

/**
 * Replaces every user table with the rows in the backup inside one transaction. The current data is
 * written to <user.db folder>/backups/ first, so a wrong file can be undone.
 */
export function restoreBackup(userDb: DatabaseSync, userDbPath: string, body: unknown): RestoreResult {
  const parsed = backupSchema.safeParse(body);
  if (!parsed.success) {
    return { ok: false, error: "File bukan backup Hunter's Ledger yang valid (format atau versi tidak dikenal)." };
  }
  const file = parsed.data;

  for (const t of USER_TABLES) {
    const cols = new Set(columnsOf(userDb, t));
    for (const row of file.tables[t]) {
      const unknown = Object.keys(row).filter((k) => !cols.has(k));
      if (unknown.length) return { ok: false, error: `Tabel ${t} berisi kolom yang tidak dikenal: ${unknown.join(", ")}.` };
    }
  }

  const backupDir = path.join(path.dirname(userDbPath), "backups");
  fs.mkdirSync(backupDir, { recursive: true });
  const stamp = localStamp();
  const safetyPath = path.join(backupDir, `sebelum-restore-${stamp}.json`);
  fs.writeFileSync(safetyPath, JSON.stringify(exportBackup(userDb), null, 2), "utf-8");

  userDb.exec("BEGIN");
  try {
    for (const t of [...USER_TABLES].reverse()) userDb.exec(`DELETE FROM ${t}`);
    for (const t of USER_TABLES) {
      for (const row of file.tables[t]) {
        const keys = Object.keys(row);
        if (!keys.length) continue;
        userDb
          .prepare(`INSERT INTO ${t} (${keys.join(", ")}) VALUES (${keys.map(() => "?").join(", ")})`)
          .run(...keys.map((k) => row[k]));
      }
    }
    userDb.exec("COMMIT");
  } catch (err) {
    userDb.exec("ROLLBACK");
    const msg = err instanceof Error ? err.message : String(err);
    return { ok: false, error: `Restore dibatalkan, data lama tetap utuh. Penyebab: ${msg}` };
  }
  // Re-seed the singleton profile row and Guiding Lands regions if the backup lacked them.
  ensureUserSchema(userDb);
  return { ok: true, counts: summarizeBackup(file), safety_copy: path.relative(path.dirname(userDbPath), safetyPath).replaceAll("\\", "/") };
}
