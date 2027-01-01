import { describe, expect, it } from "vitest";

import {
  findActiveNavItem,
  findSecondaryPage,
  navigationSections,
  visibleSections,
} from "../navigation";
import type { UserRead } from "../../types/auth";

const user = { id: "u1", email: "a@b.c", is_superuser: false } as UserRead;
const admin = { ...user, is_superuser: true } as UserRead;

describe("visibleSections", () => {
  it("shows Explore and the workshop to visitors", () => {
    expect(visibleSections(null).map((s) => s.id)).toEqual(["explore", "workshop"]);
  });

  it("adds Contribute for signed-in users", () => {
    expect(visibleSections(user).map((s) => s.id)).toEqual(["explore", "workshop", "contribute"]);
  });

  it("adds Administration for superusers", () => {
    expect(visibleSections(admin).map((s) => s.id)).toEqual(["explore", "workshop", "contribute", "admin"]);
  });
});

describe("the workshop", () => {
  it("lists its tools from the easiest to the hardest", () => {
    const workshop = navigationSections.find((section) => section.id === "workshop");
    expect(workshop?.items.map((item) => item.path)).toEqual(["/chat", "/watch", "/meta-analysis"]);
  });
});

describe("findActiveNavItem", () => {
  const all = navigationSections;

  it.each([
    ["/", "/"],
    ["/entities", "/entities"],
    ["/entities/fibromyalgia", "/entities"],
    ["/entities/new", "/entities/new"],
    ["/sources/new", "/sources/new"],
    ["/sources/abc/edit", "/sources"],
    ["/relations/batch", "/relations/batch"],
    ["/review-queue", "/review-queue"],
  ])("selects the longest match for %s", (pathname, expected) => {
    expect(findActiveNavItem(pathname, all)?.item.path).toBe(expected);
  });

  it("does not treat a shared prefix as a match", () => {
    // "/sourcesX" must not match "/sources"
    expect(findActiveNavItem("/sourcesX", all)).toBeNull();
  });

  it("falls back to the parent list when the specific entry is not visible", () => {
    expect(findActiveNavItem("/sources/new", visibleSections(null))?.item.path).toBe("/sources");
  });

  it("does not mark Home active on other pages", () => {
    expect(findActiveNavItem("/search", all)).toBeNull();
  });
});

describe("findSecondaryPage", () => {
  it("names pages outside the sidebar", () => {
    expect(findSecondaryPage("/search")?.labelFallback).toBe("Search");
    expect(findSecondaryPage("/profile")?.labelFallback).toBe("Profile");
    expect(findSecondaryPage("/entities")).toBeNull();
  });
});
