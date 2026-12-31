import type { EntitlementState } from "./presentation-policy";

/** What the store SDK must offer. Kept small so account changes can be tested without a store. */
export type StoreSdk<Info> = {
  /** False when the SDK could not start. */
  ready: () => Promise<boolean>;
  currentUser: () => Promise<{ id: string; anonymous: boolean }>;
  logIn: (id: string) => Promise<unknown>;
  logOut: () => Promise<unknown>;
  info: () => Promise<Info>;
  active: (info: Info) => boolean;
};

export type PremiumCache = {
  read: (owner: string | null) => Promise<boolean | null>;
  write: (owner: string | null, active: boolean) => Promise<void>;
};

export type PremiumState = {
  owner: string | null | undefined;
  entitlement: EntitlementState;
  /** False until this account has an answer, or the wait for one is over. */
  hydrated: boolean;
};

/** The account changed while the store was answering, so the answer is not about the person here now. */
export class AccountChanged extends Error {}

/**
 * Keeps one answer to "does this person have Plus", tied to the signed-in account.
 * An answer that arrives after the account changed is dropped, and no answer at all never takes Plus away.
 */
export function createPremiumSession<Info>({ sdk, cache, changed, patienceMs = 4000 }: { sdk: StoreSdk<Info>; cache: PremiumCache; changed: (state: PremiumState) => void; patienceMs?: number }) {
  let state: PremiumState = { owner: undefined, entitlement: "unknown", hydrated: false };
  let turn = 0;
  let queue: Promise<unknown> = Promise.resolve();

  function set(patch: Partial<PremiumState>) {
    state = { ...state, ...patch };
    changed(state);
  }
  /** Sign-ins, sign-outs and purchases go to the store one at a time. */
  function inOrder<T>(work: () => Promise<T>): Promise<T> {
    const next = queue.then(work);
    queue = next.catch(() => {});
    return next;
  }
  /** Makes sure the store knows who this is. Throws when it does not. */
  async function identify(owner: string | null, mine: number) {
    if (!(await sdk.ready())) throw new Error("Store unavailable");
    if (mine !== turn) throw new AccountChanged();
    const user = await sdk.currentUser();
    if (owner ? user.id !== owner : !user.anonymous) await (owner ? sdk.logIn(owner) : sdk.logOut());
    if (mine !== turn) throw new AccountChanged();
  }
  function accept(info: Info, mine: number) {
    if (mine !== turn || state.owner === undefined) return;
    const active = sdk.active(info);
    set({ entitlement: active ? "premium" : "free", hydrated: true });
    void cache.write(state.owner, active).catch(() => {});
  }
  function currentOwner(): string | null {
    if (state.owner === undefined) throw new Error("Not signed in or out yet");
    return state.owner;
  }

  async function refresh(): Promise<void> {
    if (state.owner === undefined) return;
    const owner = state.owner;
    const mine = turn;
    try {
      const info = await inOrder(async () => {
        await identify(owner, mine);
        return sdk.info();
      });
      accept(info, mine);
    } catch {
      // Offline or unreachable. What was known before stays.
      if (mine === turn) set({ hydrated: true });
    }
  }

  return {
    state: () => state,
    refresh,
    /** Call when the account is known and whenever it changes. */
    async setOwner(owner: string | null): Promise<void> {
      if (state.owner === owner) return;
      const mine = ++turn;
      set({ owner, entitlement: "unknown", hydrated: false });
      const patience = setTimeout(() => {
        if (mine === turn && !state.hydrated) set({ hydrated: true });
      }, patienceMs);
      const known = await cache.read(owner).catch(() => null);
      if (mine === turn && known !== null && state.entitlement === "unknown") set({ entitlement: known ? "premium" : "free" });
      if (mine === turn) await refresh();
      clearTimeout(patience);
    },
    /** The store also reports changes by itself, without saying about whom. */
    async heard(info: Info): Promise<void> {
      if (state.owner === undefined) return;
      const owner = state.owner;
      const mine = turn;
      const user = await inOrder(() => sdk.currentUser()).catch(() => null);
      if (user && (owner ? user.id === owner : user.anonymous)) accept(info, mine);
    },
    /** Runs a purchase or a restore for the person here now, and says whether Plus is on afterwards. */
    async transact(action: () => Promise<Info>): Promise<{ info: Info; active: boolean }> {
      const owner = currentOwner();
      const mine = turn;
      const info = await inOrder(async () => {
        await identify(owner, mine);
        return action();
      });
      if (mine !== turn) throw new AccountChanged();
      accept(info, mine);
      return { info, active: sdk.active(info) };
    },
  };
}
