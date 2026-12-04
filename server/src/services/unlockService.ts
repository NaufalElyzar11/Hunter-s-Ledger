import type { DatabaseSync } from "node:sqlite";
import { getQuestMetaMap, type QuestMeta } from "./questMeta.js";

interface ChainRow {
  id: string;
  category: string;
  title: string;
  reward_name: string;
  summary: string;
  tool_id: number | null;
  availability_note: string;
  sort_order: number;
}

interface StepRow {
  step_id: string;
  chain_id: string;
  step_order: number;
  kind: string;
  title: string;
  detail: string;
  milestone: string;
  quest_id: number | null;
  depends_on_json: string;
  items_json: string;
}

interface ToolRow {
  id: number;
  slug: string;
  name: string;
  description: string;
  tool_type: string;
}

export type StepStatus = "done" | "next" | "locked";

export interface UnlockStepView {
  step_id: string;
  order: number;
  kind: string;
  title: string;
  detail: string;
  milestone: string;
  depends_on: string[];
  items: Array<{ item_id: number; item_slug: string; item_name: string; qty: number }>;
  quest: QuestMeta | null;
  completed: boolean;
  status: StepStatus;
}

export interface UnlockChainView {
  id: string;
  category: string;
  title: string;
  reward_name: string;
  summary: string;
  availability_note: string;
  tool: ToolRow | null;
  steps: UnlockStepView[];
  completed_count: number;
  total_steps: number;
  next_step_ids: string[];
}

function readMeta<T>(gameDb: DatabaseSync, key: string, fallback: T): T {
  const row = gameDb.prepare("SELECT value_json FROM guides.guide_meta WHERE key = ?").get(key) as
    | { value_json: string }
    | undefined;
  if (!row) return fallback;
  try {
    return JSON.parse(row.value_json) as T;
  } catch {
    return fallback;
  }
}

export function getCompletedStepIds(userDb: DatabaseSync): Set<string> {
  const rows = userDb
    .prepare("SELECT step_id FROM unlock_progress WHERE completed = 1")
    .all() as unknown as Array<{ step_id: string }>;
  return new Set(rows.map((r) => r.step_id));
}

function loadSteps(gameDb: DatabaseSync): StepRow[] {
  return gameDb
    .prepare(
      `SELECT step_id, chain_id, step_order, kind, title, detail, milestone, quest_id, depends_on_json, items_json
       FROM guides.unlock_steps ORDER BY chain_id, step_order`
    )
    .all() as unknown as StepRow[];
}

function buildChainViews(gameDb: DatabaseSync, completed: Set<string>, onlyChainId?: string): UnlockChainView[] {
  const chains = (
    onlyChainId
      ? gameDb.prepare("SELECT * FROM guides.unlock_chains WHERE id = ?").all(onlyChainId)
      : gameDb.prepare("SELECT * FROM guides.unlock_chains ORDER BY sort_order").all()
  ) as unknown as ChainRow[];

  const steps = loadSteps(gameDb).filter((s) => !onlyChainId || s.chain_id === onlyChainId);
  const questMeta = getQuestMetaMap(
    gameDb,
    steps.map((s) => s.quest_id).filter((id): id is number => id !== null)
  );

  const itemIds = new Set<number>();
  for (const s of steps) {
    for (const it of JSON.parse(s.items_json) as Array<{ item_id: number }>) itemIds.add(it.item_id);
  }
  const itemSlugs = new Map<number, string>();
  if (itemIds.size > 0) {
    const ids = Array.from(itemIds);
    const rows = gameDb
      .prepare(`SELECT id, slug FROM items WHERE id IN (${ids.map(() => "?").join(", ")})`)
      .all(...ids) as unknown as Array<{ id: number; slug: string }>;
    for (const r of rows) itemSlugs.set(r.id, r.slug);
  }

  const toolStmt = gameDb.prepare("SELECT id, slug, name, description, tool_type FROM tools WHERE id = ?");

  return chains.map((chain) => {
    const chainSteps = steps.filter((s) => s.chain_id === chain.id);
    const views: UnlockStepView[] = chainSteps.map((s) => {
      const dependsOn = JSON.parse(s.depends_on_json) as string[];
      const done = completed.has(s.step_id);
      const ready = dependsOn.every((d) => completed.has(d));
      const items = (JSON.parse(s.items_json) as Array<{ item_id: number; item_name: string; qty: number }>).map((it) => ({
        ...it,
        item_slug: itemSlugs.get(it.item_id) ?? String(it.item_id),
      }));
      return {
        step_id: s.step_id,
        order: s.step_order,
        kind: s.kind,
        title: s.title,
        detail: s.detail,
        milestone: s.milestone,
        depends_on: dependsOn,
        items,
        quest: s.quest_id !== null ? questMeta.get(s.quest_id) ?? null : null,
        completed: done,
        status: done ? "done" : ready ? "next" : "locked",
      };
    });

    return {
      id: chain.id,
      category: chain.category,
      title: chain.title,
      reward_name: chain.reward_name,
      summary: chain.summary,
      availability_note: chain.availability_note,
      tool: chain.tool_id !== null ? ((toolStmt.get(chain.tool_id) as unknown as ToolRow | undefined) ?? null) : null,
      steps: views,
      completed_count: views.filter((v) => v.completed).length,
      total_steps: views.length,
      next_step_ids: views.filter((v) => v.status === "next").map((v) => v.step_id),
    };
  });
}

export function getUnlockOverview(gameDb: DatabaseSync, userDb: DatabaseSync) {
  const completed = getCompletedStepIds(userDb);
  const chains = buildChainViews(gameDb, completed);
  const totalSteps = chains.reduce((acc, c) => acc + c.total_steps, 0);
  const doneSteps = chains.reduce((acc, c) => acc + c.completed_count, 0);
  return {
    general_note: readMeta(gameDb, "tools_general_note", ""),
    summary: {
      chains: chains.length,
      chains_completed: chains.filter((c) => c.completed_count === c.total_steps).length,
      steps_total: totalSteps,
      steps_completed: doneSteps,
    },
    chains,
  };
}

function collectAncestors(stepId: string, deps: Map<string, string[]>, acc: Set<string>): void {
  for (const parent of deps.get(stepId) ?? []) {
    if (!acc.has(parent)) {
      acc.add(parent);
      collectAncestors(parent, deps, acc);
    }
  }
}

function collectDescendants(stepId: string, children: Map<string, string[]>, acc: Set<string>): void {
  for (const child of children.get(stepId) ?? []) {
    if (!acc.has(child)) {
      acc.add(child);
      collectDescendants(child, children, acc);
    }
  }
}

/**
 * Marks a step done (plus every prerequisite before it) or not done (plus every step that depends on it),
 * so the checklist never shows a later quest as finished while an earlier requirement is open.
 */
export function setStepCompleted(gameDb: DatabaseSync, userDb: DatabaseSync, stepId: string, completedFlag: boolean) {
  const all = loadSteps(gameDb);
  const target = all.find((s) => s.step_id === stepId);
  if (!target) return null;

  const chainSteps = all.filter((s) => s.chain_id === target.chain_id);
  const deps = new Map<string, string[]>();
  const children = new Map<string, string[]>();
  for (const s of chainSteps) {
    const d = JSON.parse(s.depends_on_json) as string[];
    deps.set(s.step_id, d);
    for (const parent of d) {
      const list = children.get(parent) ?? [];
      list.push(s.step_id);
      children.set(parent, list);
    }
  }

  const affected = new Set<string>([stepId]);
  if (completedFlag) collectAncestors(stepId, deps, affected);
  else collectDescendants(stepId, children, affected);

  const upsert = userDb.prepare(
    `INSERT INTO unlock_progress (step_id, completed, updated_at) VALUES (?, ?, datetime('now'))
     ON CONFLICT(step_id) DO UPDATE SET completed = excluded.completed, updated_at = datetime('now')`
  );
  userDb.exec("BEGIN");
  try {
    for (const id of affected) upsert.run(id, completedFlag ? 1 : 0);
    userDb.exec("COMMIT");
  } catch (err) {
    userDb.exec("ROLLBACK");
    throw err;
  }

  const completed = getCompletedStepIds(userDb);
  const [chain] = buildChainViews(gameDb, completed, target.chain_id);
  return { changed_step_ids: Array.from(affected), chain };
}
