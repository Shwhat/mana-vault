import { afterEach, describe, expect, it, vi } from "vitest";
import { newUuid } from "./uuid";

afterEach(() => vi.unstubAllGlobals());

describe("newUuid", () => {
  it("uses the native UUID generator when available", () => {
    const randomUUID = vi.fn(() => "native-id");
    vi.stubGlobal("crypto", { randomUUID });
    expect(newUuid()).toBe("native-id");
    expect(randomUUID).toHaveBeenCalledOnce();
  });

  it("creates distinct RFC 4122 version 4 IDs with secure random bytes when randomUUID is unavailable", () => {
    const getRandomValues = vi.fn((bytes: Uint8Array) => {
      bytes.fill(getRandomValues.mock.calls.length);
      return bytes;
    });
    vi.stubGlobal("crypto", { getRandomValues });
    expect(newUuid()).toBe("01010101-0101-4101-8101-010101010101");
    expect(newUuid()).toBe("02020202-0202-4202-8202-020202020202");
  });
});
