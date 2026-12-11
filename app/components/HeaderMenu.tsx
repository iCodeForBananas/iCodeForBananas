"use client";

import Link from "next/link";
import { DropdownMenu } from "@radix-ui/themes";
import { ChevronDown } from "lucide-react";
import { cn } from "@/app/lib/utils";

/**
 * One category's menu in the header. Loaded the first time someone opens a
 * menu (see Header), so the dropdown and its positioning code stay off every
 * page's first load.
 */
export default function HeaderMenu({
  category,
  items,
  pathname,
  triggerClassName,
  defaultOpen,
}: {
  category: string;
  items: { href: string; text: string }[];
  pathname: string;
  triggerClassName: string;
  defaultOpen?: boolean;
}) {
  return (
    <DropdownMenu.Root defaultOpen={defaultOpen}>
      <DropdownMenu.Trigger>
        <button data-track='header-menu.category' type='button' className={triggerClassName}>
          {category}
          <ChevronDown className='h-3.5 w-3.5' aria-hidden />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Content data-track-view='header-menu.dropdown-menu' align='start' className='min-w-48'>
        {items.map(({ href, text }) => (
          <DropdownMenu.Item key={href} asChild>
            <Link data-track='header-menu.tool-link' href={href} aria-current={pathname === href ? "page" : undefined} className={cn(pathname === href && "font-semibold")}>
              {text}
            </Link>
          </DropdownMenu.Item>
        ))}
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  );
}
