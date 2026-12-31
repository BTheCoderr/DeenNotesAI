import { beforeEach, describe, expect, it, vi } from "vitest";

import { AccountChanged, createPremiumSession, type PremiumState } from "./premium-session";

type Info = { of: string; active: boolean };
const plus = new Set<string>();
const kept = new Map<string, boolean>();
let user = "anon";
let online = true;
let hold: Promise<void> | null = null;
let seen: PremiumState[] = [];

const sdk = {
  ready: async () => true,
  currentUser: async () => ({ id: user, anonymous: user === "anon" }),
  logIn: async (id: string) => { await hold; if (!online) throw new Error("offline"); user = id; },
  logOut: async () => { if (user === "anon") throw new Error("already anonymous"); user = "anon"; },
  info: async (): Promise<Info> => { if (!online) throw new Error("offline"); return { of: user, active: plus.has(user) }; },
  active: (info: Info) => info.active,
};
const cache = {
  read: async (owner: string | null) => kept.get(owner ?? "guest") ?? null,
  write: async (owner: string | null, active: boolean) => void kept.set(owner ?? "guest", active),
};
const make = (patienceMs = 4000) => createPremiumSession<Info>({ sdk, cache, changed: (state) => void seen.push(state), patienceMs });

beforeEach(() => {
  plus.clear();
  kept.clear();
  user = "anon";
  online = true;
  hold = null;
  seen = [];
});

describe("Plus follows the account", () => {
  it("never shows one account's Plus to the next", async () => {
    plus.add("a");
    const session = make();
    await session.setOwner("a");
    expect(session.state().entitlement).toBe("premium");
    seen = [];
    await session.setOwner("b");
    expect(seen.every((state) => state.entitlement !== "premium")).toBe(true);
    expect(session.state()).toEqual({ owner: "b", entitlement: "free", hydrated: true });
    online = false;
    await session.setOwner(null);
    expect(session.state().entitlement).toBe("unknown");
  });

  it("keeps Plus when the phone is offline", async () => {
    plus.add("a");
    const session = make();
    await session.setOwner("a");
    online = false;
    await session.refresh();
    expect(session.state()).toMatchObject({ entitlement: "premium", hydrated: true });
    const reopened = make();
    await reopened.setOwner("a");
    expect(reopened.state()).toMatchObject({ entitlement: "premium", hydrated: true });
  });

  it("notices when Plus ends", async () => {
    plus.add("a");
    const session = make();
    await session.setOwner("a");
    plus.delete("a");
    await session.refresh();
    expect(session.state().entitlement).toBe("free");
    expect(kept.get("a")).toBe(false);
  });

  it("drops an answer that arrives after the account changed", async () => {
    plus.add("a");
    let release = () => {};
    hold = new Promise((done) => { release = done; });
    const session = make();
    const first = session.setOwner("a");
    await new Promise((done) => setTimeout(done, 0));
    const second = session.setOwner("b");
    release();
    await Promise.all([first, second]);
    expect(session.state()).toMatchObject({ owner: "b", entitlement: "free" });
    expect(kept.has("a")).toBe(false);
    expect(user).toBe("b");
  });

  it("does not wait forever for the store", async () => {
    hold = new Promise(() => {});
    const session = make(5);
    void session.setOwner("a");
    await vi.waitFor(() => expect(session.state().hydrated).toBe(true));
    expect(session.state().entitlement).toBe("unknown");
  });

  it("ignores news about someone else", async () => {
    const session = make();
    await session.setOwner("a");
    user = "other";
    await session.heard({ of: "other", active: true });
    expect(session.state().entitlement).toBe("free");
  });
});

describe("buying and restoring", () => {
  it("does not charge before the store knows the account", async () => {
    online = false;
    const session = make();
    await session.setOwner("a");
    const buy = vi.fn();
    await expect(session.transact(buy)).rejects.toThrow("offline");
    expect(buy).not.toHaveBeenCalled();
  });

  it("reports whether Plus is really on", async () => {
    const session = make();
    await session.setOwner("a");
    expect((await session.transact(async () => ({ of: "a", active: false }))).active).toBe(false);
    expect(session.state().entitlement).toBe("free");
    expect((await session.transact(async () => ({ of: "a", active: true }))).active).toBe(true);
    expect(session.state().entitlement).toBe("premium");
  });

  it("does not give a finished purchase to whoever signed in meanwhile", async () => {
    const session = make();
    await session.setOwner("a");
    let change: Promise<void> = Promise.resolve();
    const bought = session.transact(async () => {
      change = session.setOwner("b");
      return { of: "a", active: true };
    });
    await expect(bought).rejects.toBeInstanceOf(AccountChanged);
    await change;
    expect(session.state()).toMatchObject({ owner: "b", entitlement: "free" });
  });
});
