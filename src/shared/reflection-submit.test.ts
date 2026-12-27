import { test, expect } from "vitest";
import { canCraft, createSubmissionGuard } from "./reflection-submit";

test("requires actual notes even with a recording", () => {
  expect(canCraft("   ", true, true)).toBe(false);
  expect(canCraft("note", true, false)).toBe(false);
  expect(canCraft("note", true, true)).toBe(true);
  expect(canCraft("note", false, false)).toBe(true);
});

test("only one tap reaches the provider while access is being checked", async () => {
  const submit = createSubmissionGuard();
  let calls = 0;
  const send = async () => { await Promise.resolve(); calls++; };
  await Promise.all([submit(send), submit(send)]);
  expect(calls).toBe(1);
  await expect(submit(async () => { throw new Error("offline"); })).rejects.toThrow();
  await submit(send);
  expect(calls).toBe(2);
});
