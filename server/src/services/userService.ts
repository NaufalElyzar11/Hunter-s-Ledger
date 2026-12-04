import type { DatabaseSync } from "node:sqlite";

export type ControlScheme = "xbox" | "ps" | "pc";

export interface UserProfile {
  hunter_mr: number;
  hunter_hr: number;
  control_scheme: ControlScheme;
  updated_at: string;
}

export function getUserProfile(userDb: DatabaseSync): UserProfile {
  const row = userDb
    .prepare("SELECT hunter_mr, hunter_hr, control_scheme, updated_at FROM user_profile WHERE id = 1")
    .get() as unknown as UserProfile | undefined;

  if (!row) {
    userDb.exec("INSERT OR IGNORE INTO user_profile (id, hunter_mr, hunter_hr, control_scheme) VALUES (1, 1, 1, 'xbox')");
    return userDb
      .prepare("SELECT hunter_mr, hunter_hr, control_scheme, updated_at FROM user_profile WHERE id = 1")
      .get() as unknown as UserProfile;
  }
  return row;
}

export function updateUserProfile(
  userDb: DatabaseSync,
  patch: Partial<Pick<UserProfile, "hunter_mr" | "hunter_hr" | "control_scheme">>
): UserProfile {
  const current = getUserProfile(userDb);
  const nextMr = patch.hunter_mr ?? current.hunter_mr;
  const nextHr = patch.hunter_hr ?? current.hunter_hr;
  const nextControl = patch.control_scheme ?? current.control_scheme;

  userDb
    .prepare(
      `UPDATE user_profile
       SET hunter_mr = ?, hunter_hr = ?, control_scheme = ?, updated_at = datetime('now')
       WHERE id = 1`
    )
    .run(nextMr, nextHr, nextControl);

  return getUserProfile(userDb);
}
