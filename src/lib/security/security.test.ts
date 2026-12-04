import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
import { hit, _resetAll } from "./rate-limit";
import { safeUrl } from "./url";
import { sniffImage } from "./image";

describe("rate limit", () => {
  it("blocks after the limit and resets after the window", () => {
    _resetAll();
    for (let i = 0; i < 3; i++) expect(hit("k", 3, 1000, 0).ok).toBe(true);
    expect(hit("k", 3, 1000, 10).ok).toBe(false);
    expect(hit("k", 3, 1000, 1001).ok).toBe(true);
  });
});

describe("safeUrl", () => {
  it("keeps web links and relative paths", () => {
    expect(safeUrl("https://www.tiktok.com/@x")).toBe("https://www.tiktok.com/@x");
    expect(safeUrl("/media/abc")).toBe("/media/abc");
  });
  it("drops script and protocol-relative links", () => {
    expect(safeUrl("javascript:alert(1)")).toBe("");
    expect(safeUrl(" JavaScript:alert(1)")).toBe("");
    expect(safeUrl("data:text/html,<script>")).toBe("");
    expect(safeUrl("//evil.example")).toBe("");
  });
});

describe("sniffImage", () => {
  it("recognises real images and rejects HTML", () => {
    expect(sniffImage(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(sniffImage(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe("image/png");
    expect(sniffImage(new TextEncoder().encode("<html><script>"))).toBeNull();
  });
});
