import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const currentDir = path.dirname(fileURLToPath(import.meta.url));
export const PROJECT_ROOT = path.resolve(currentDir, "../../..");
export const STORAGE_DIR = path.join(PROJECT_ROOT, "storage");

export const GL_REGIONS = ["Forest", "Wildspire", "Coral", "Rotted", "Volcanic", "Tundra"] as const;

export interface DbHandles {
  gameDb: DatabaseSync;
  userDb: DatabaseSync;
  /** Absolute path of user.db; backups made before a restore are written next to it. */
  userDbPath: string;
  close: () => void;
}

export interface OpenOptions {
  /** Override the read-write user database path (used by tests so the real user.db is never touched). */
  userDbPath?: string;
}

/**
 * Creates every user.db table the server relies on. Safe to run on each start:
 * it only adds what is missing, so older user.db files from Fase 1 keep their data.
 */
export function ensureUserSchema(userDb: DatabaseSync): void {
  userDb.exec(`
    CREATE TABLE IF NOT EXISTS user_profile (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      hunter_mr INTEGER NOT NULL DEFAULT 1,
      hunter_hr INTEGER NOT NULL DEFAULT 1,
      control_scheme TEXT NOT NULL DEFAULT 'xbox' CHECK (control_scheme IN ('xbox', 'ps', 'pc')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    INSERT OR IGNORE INTO user_profile (id, hunter_mr, hunter_hr, control_scheme) VALUES (1, 1, 1, 'xbox');

    CREATE TABLE IF NOT EXISTS wishlist_targets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      target_type TEXT NOT NULL CHECK (target_type IN ('charm', 'weapon', 'armor', 'item', 'build')),
      target_id TEXT NOT NULL,
      title TEXT NOT NULL,
      from_level INTEGER,
      to_level INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS wishlist_material_progress (
      item_id INTEGER PRIMARY KEY,
      owned_qty INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS unlock_progress (
      step_id TEXT PRIMARY KEY,
      completed INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS canteen_progress (
      ingredient_id TEXT PRIMARY KEY,
      unlocked INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS guiding_lands_levels (
      region TEXT PRIMARY KEY,
      level INTEGER NOT NULL DEFAULT 1 CHECK (level BETWEEN 1 AND 7)
    );

    CREATE TABLE IF NOT EXISTS user_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const seedRegion = userDb.prepare("INSERT OR IGNORE INTO guiding_lands_levels (region, level) VALUES (?, 1)");
  for (const region of GL_REGIONS) {
    seedRegion.run(region);
  }
}

export function openDatabases(storageDir: string = STORAGE_DIR, options: OpenOptions = {}): DbHandles {
  const gamePath = path.join(storageDir, "game.db");
  const guidesPath = path.join(storageDir, "guides.db");
  const userPath = options.userDbPath ?? path.join(storageDir, "user.db");

  const gameDb = new DatabaseSync(gamePath, { readOnly: true });
  const escapedGuides = guidesPath.replaceAll("\\", "/").replaceAll("'", "''");
  gameDb.exec(`ATTACH DATABASE '${escapedGuides}' AS guides`);

  const userDb = new DatabaseSync(userPath);
  userDb.exec("PRAGMA journal_mode = WAL");
  userDb.exec("PRAGMA foreign_keys = ON");
  ensureUserSchema(userDb);

  return {
    gameDb,
    userDb,
    userDbPath: path.resolve(userPath),
    close: () => {
      gameDb.close();
      userDb.close();
    },
  };
}
