import { describe, expect, it } from "vitest";
import {
  badgeClassesForCategory,
  categorizeExtension,
  extensionOf,
  iconForFileName,
} from "./fileIcons";

describe("extensionOf", () => {
  it("returns lowercase extension", () => {
    expect(extensionOf("clip.WAV")).toBe("wav");
    expect(extensionOf("mesh.fbx")).toBe("fbx");
  });

  it("returns empty when missing", () => {
    expect(extensionOf("README")).toBe("");
    expect(extensionOf(".hidden")).toBe("");
  });
});

describe("categorizeExtension", () => {
  it("classifies common gamedev types", () => {
    expect(categorizeExtension("fbx")).toBe("model");
    expect(categorizeExtension("wav")).toBe("audio");
    expect(categorizeExtension("png")).toBe("image");
    expect(categorizeExtension("uproject")).toBe("code");
  });
});

describe("iconForFileName", () => {
  it("returns a renderable icon reference", () => {
    const Icon = iconForFileName("x.fbx");
    expect(Icon).toBeTruthy();
    expect(["function", "object"]).toContain(typeof Icon);
  });
});

describe("badgeClassesForCategory", () => {
  it("includes tailwind tokens", () => {
    expect(badgeClassesForCategory("model")).toContain("amber");
  });
});
