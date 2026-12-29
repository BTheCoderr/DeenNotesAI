import { describe, expect, it, vi } from "vitest";

import { safeBack } from "./safe-back";

describe("safe back", () => {
  it("returns to Today when there is no history", () => {
    const replace = vi.fn();
    safeBack(
      { canGoBack: () => false, canDismiss: () => false, dismiss: vi.fn(), back: vi.fn(), replace },
      { canGoBack: () => false, goBack: vi.fn() },
    );
    expect(replace).toHaveBeenCalledWith("/(tabs)");
  });

  it("prefers the current stack when it can go back", () => {
    const goBack = vi.fn();
    const replace = vi.fn();
    safeBack(
      { canGoBack: () => true, canDismiss: () => false, dismiss: vi.fn(), back: vi.fn(), replace },
      { canGoBack: () => true, goBack },
    );
    expect(goBack).toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
  });
});
