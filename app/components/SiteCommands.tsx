"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { useCommands, type Command } from "@/app/components/ui/command-palette";
import { TOOL_PAGES } from "@/app/lib/seo";
import { LINKS } from "./Header";

/**
 * Every tool in the header, in the command palette on every page: Cmd/Ctrl+K,
 * type a few letters of a tool, Enter. The header's list is the source, so a
 * tool added there is reachable here too; the search keywords from
 * app/lib/seo.ts let "metronome" or "chord identifier" find the right one.
 * Signed-in-only links (Analytics) are left out rather than checked here, so
 * this adds no session check of its own to every page.
 *
 * Rendered after the page inside the provider, so a page's own commands
 * (a song's, the library's) register first and lead the list.
 */
export default function SiteCommands() {
  const router = useRouter();
  const commands = useMemo<Command[]>(
    () => [
      { id: "go-home", label: "Home", group: "Go to", run: () => router.push("/") },
      ...LINKS.filter((link) => !link.auth).map((link) => {
        const seo = TOOL_PAGES.find((t) => t.path === link.href);
        return {
          id: `go-${link.href.slice(1).replace(/\//g, "-")}`,
          label: link.text,
          group: "Go to",
          hint: link.mode,
          keywords: seo ? `${seo.title} ${seo.keywords.join(" ")}` : undefined,
          run: () => router.push(link.href),
        };
      }),
    ],
    [router]
  );
  useCommands("site", commands);
  return null;
}
