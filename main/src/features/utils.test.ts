import { describe, expect, test } from "vitest";
import Utils, { Deferred } from "./utils";

describe("Utils", () => {
  test("generateUrlParams", () => {
    const value = Utils.generateUrlParams({ "key 1": "value 1" });
    expect(value).toBe("key%201=value%201");
  });

  test("SingleQueued", async () => {
    const inner = async (a: string, prom: Promise<void>) => {
      await prom;
      return a;
    };
    const fn = Utils.SingleQueued(inner);

    const def1 = Deferred.create<void>();
    const def2 = Deferred.create<void>();
    const def3 = Deferred.create<void>();
    const ret1 = fn("1", def1);
    const ret2 = fn("2", def2);
    const ret3 = fn("3", def3);
    def1.resolve();
    def2.resolve();
    def3.resolve();
    expect(await ret1).toBe("1");
    expect(await ret2).toBe(null);
    expect(await ret3).toBe("3");
  });

  test("escapeRegex", () => {
    expect(Utils.escapeRegex("[a.b\\]")).toBe("\\[a\\.b\\\\\\]");
  });
});
