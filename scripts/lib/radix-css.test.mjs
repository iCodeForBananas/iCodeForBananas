import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { OUTPUT, buildRadixCss } from "./radix-css.mjs";

describe("app/radix.css", () => {
  it("is up to date with the components and props the app uses (run `npm run radix:css`)", () => {
    expect(fs.readFileSync(OUTPUT, "utf8") === buildRadixCss()).toBe(true);
  });

  it("keeps what the app renders and drops what it never does", () => {
    const css = buildRadixCss();
    expect(css).toContain(".rt-Button");
    expect(css).toContain(".rt-DropdownMenuContent");
    expect(css).toContain("rt-r-gap-");
    expect(css).not.toContain(".rt-AvatarRoot");
    expect(css).not.toContain(".rt-TabsList");
  });
});
