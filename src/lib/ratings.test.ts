import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/db", () => ({ db: () => ({}), schema: {} }));

const { publicName } = await import("./ratings");

describe("public review names", () => {
  it("shows first name and last initial only", () => {
    expect(publicName("Sita Shrestha")).toBe("Sita S.");
    expect(publicName("  Ram Bahadur Gurung ")).toBe("Ram G.");
    expect(publicName("Anita")).toBe("Anita");
    expect(publicName("")).toBe("Customer");
  });
});
