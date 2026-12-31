import { beforeEach, expect, it, vi } from "vitest";

const store = vi.hoisted(() => new Map<string, string>());
const phone = vi.hoisted(() => ({ fail: false }));
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: async (key: string) => { if (phone.fail) throw new Error("busy"); return store.get(key) ?? null; },
    setItem: async (key: string, value: string) => { if (phone.fail) throw new Error("busy"); store.set(key, value); },
    removeItem: async (key: string) => void store.delete(key),
  },
}));

type Store = typeof import("./rest-mode-store");
let rest: Store;
beforeEach(async () => {
  store.clear();
  phone.fail = false;
  vi.resetModules();
  rest = await import("./rest-mode-store");
});

it("keeps the choice from before accounts and after closing the app", async () => {
  store.set("deennotes.mobile.rest.v1", "1");
  await rest.loadRestMode(null);
  expect(rest.restState()).toMatchObject({ paused: true, ready: true });
  vi.resetModules();
  rest = await import("./rest-mode-store");
  await rest.loadRestMode(null);
  expect(rest.restState().paused).toBe(true);
});

it("follows a guest into their account and never reaches the next account", async () => {
  await rest.loadRestMode(null);
  await rest.setRestPaused(true);
  await rest.loadRestMode("a");
  expect(rest.restState().paused).toBe(true);
  await rest.loadRestMode("b");
  expect(rest.restState().paused).toBe(false);
  await rest.loadRestMode(null);
  expect(rest.restState().paused).toBe(false);
  await rest.loadRestMode("a");
  expect(rest.restState().paused).toBe(true);
});

it("reads again after a failure and does not claim a change it could not keep", async () => {
  phone.fail = true;
  await rest.loadRestMode("a");
  expect(rest.restState()).toMatchObject({ ready: false, error: true });
  phone.fail = false;
  await rest.loadRestMode("a");
  expect(rest.restState()).toMatchObject({ ready: true, error: false });
  phone.fail = true;
  await rest.setRestPaused(true);
  expect(rest.restState()).toMatchObject({ paused: false, error: true, busy: false });
});
