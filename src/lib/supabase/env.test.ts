import { afterEach, expect, test, vi } from "vitest";

import { getSupabaseServiceRoleKey } from "./env";

afterEach(() => vi.unstubAllEnvs());

test("the current secret key wins, and the older key still works alone", () => {
  vi.stubEnv("SUPABASE_SECRET_KEY", " new ");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "old");
  expect(getSupabaseServiceRoleKey()).toBe("new");
  vi.stubEnv("SUPABASE_SECRET_KEY", "");
  expect(getSupabaseServiceRoleKey()).toBe("old");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", " ");
  expect(getSupabaseServiceRoleKey()).toBeUndefined();
});
