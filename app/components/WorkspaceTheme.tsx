"use client";

import { Theme } from "@radix-ui/themes";
import { usePathname } from "next/navigation";
import { workspaceOf } from "@/app/lib/workspaces";

/**
 * Radix Themes for every component in the app, in the look of the workspace
 * the page belongs to (app/lib/workspaces.ts): its accent, its grays, its
 * corners. Pages outside a workspace (the front page, sign-in, settings) get
 * amber on slate. globals.css binds the app's own tokens to this Theme's
 * --accent-* and --gray-*, so Tailwind token classes follow it too.
 *
 * appearance='inherit' reads the dark/light class on <html>, which the inline
 * script in the root layout sets before paint and ThemeContext keeps in step
 * with data-theme, so Radix never renders a theme of its own first.
 */
export default function WorkspaceTheme({ children }: { children: React.ReactNode }) {
  const workspace = workspaceOf(usePathname() ?? "/");
  const theme = workspace?.theme ?? { accentColor: "amber", grayColor: "slate", radius: "medium" };
  return (
    <Theme appearance='inherit' {...theme} panelBackground='solid' hasBackground={false}>
      {children}
    </Theme>
  );
}
