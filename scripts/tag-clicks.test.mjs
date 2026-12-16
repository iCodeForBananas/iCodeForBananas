import { describe, expect, it } from "vitest";
import { scopeOf, slug, untagged } from "./tag-clicks.mjs";

describe("tag-clicks", () => {
  it("scopes names by the file's place in the app", () => {
    expect(scopeOf("app/music/songwriter/TopBar.tsx")).toBe("songwriter.top-bar");
    expect(scopeOf("app/music/songwriter/[id]/edit/page-client.tsx")).toBe("songwriter.edit");
    expect(scopeOf("app/components/Header.tsx")).toBe("header");
    expect(scopeOf("app/page-client.tsx")).toBe("home");
    expect(scopeOf("app/workout/timer/TimerContent.tsx")).toBe("timer");
  });

  it("slugs labels without trailing filler words", () => {
    expect(slug("Add a line at the")).toBe("add-a-line-at");
    expect(slug("Sign in")).toBe("sign-in");
  });

  // The Analytics workspace's journeys are only as good as the names on the
  // controls. A new button fails here until `node scripts/tag-clicks.mjs` names it.
  it("finds every clickable element in the app tagged", () => {
    expect(untagged()).toEqual([]);
  });
});
