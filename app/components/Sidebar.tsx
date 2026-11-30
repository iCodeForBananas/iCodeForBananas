"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import { LogIn, LogOut, Menu } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { useAuth } from "@/app/hooks/useAuth";
import { cn } from "@/app/lib/utils";

const MOBILE_BREAKPOINT = 1024;
const isMobileDevice = () => window.innerWidth < MOBILE_BREAKPOINT;

export type Category = "Music" | "Guitar" | "Trading" | "Tools" | "Education" | "Experiments";

const CATEGORIES: Category[] = ["Music", "Guitar", "Trading", "Tools", "Education", "Experiments"];

export const LINKS: { href: string; text: string; category: Category; auth?: boolean }[] = [
  // Music
  { href: "/songwriter", text: "Songwriter", category: "Music" },
  { href: "/recorder", text: "Recorder", category: "Music" },
  // Guitar
  { href: "/guitar/settings", text: "Settings", category: "Guitar" },
  { href: "/guitar/circle-of-fifths", text: "Circle of Fifths", category: "Guitar" },
  { href: "/guitar/scale-tool", text: "Scale Tool", category: "Guitar" },
  { href: "/guitar/chord-finder", text: "Chord Finder", category: "Guitar" },
  { href: "/guitar/progressions", text: "Chord Progressions", category: "Guitar" },
  { href: "/fretboard-quiz", text: "Fretboard Quiz", category: "Guitar" },
  // Trading
  { href: "/algo-backtest", text: "Backtester", category: "Trading" },
  { href: "/trading-leaderboard", text: "Leaderboard", category: "Trading", auth: true },
  // Tools
  { href: "/workout-tracker", text: "Workout Tracker", category: "Tools", auth: true },
  // Experiments
];

export default function Sidebar() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const { user, signOut } = useAuth();

  // Desktop always shows the full sidebar; only mobile toggles it, as an
  // overlay that starts closed so it never covers the page on load.
  useEffect(() => {
    const checkScreenSize = () => {
      const mobile = isMobileDevice();
      setIsMobile(mobile);
      setIsOpen(!mobile);
    };
    checkScreenSize();
    window.addEventListener("resize", checkScreenSize);
    return () => window.removeEventListener("resize", checkScreenSize);
  }, []);

  const toggle = () => setIsOpen((prev) => !prev);

  const handleLinkClick = () => {
    if (isMobile) setIsOpen(false);
  };

  if (pathname.startsWith("/songwriter/share/")) return null;

  /**
   * Hover used to be four inline style writes per link, which is why the whole
   * sidebar named its own colours: a :hover rule cannot be written inline.
   * With the tokens it is one class list, and the active state is the primary
   * fill with its text.on-primary label.
   */
  const navLinkClass = (href: string) =>
    cn(
      "transition-colors duration-120 ease-ui motion-reduce:transition-none",
      "focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus",
      pathname === href
        ? "bg-primary-solid text-ink-on-primary"
        : "text-ink-muted hover:bg-surface-overlay hover:text-ink-primary"
    );

  const renderLink = (href: string, text: string) => (
    <Link
      key={href}
      href={href}
      onClick={handleLinkClick}
      className={cn("px-3 py-2 whitespace-nowrap text-13 font-medium", navLinkClass(href))}
    >
      {text}
    </Link>
  );

  const widthClass = isOpen ? "w-64 translate-x-0" : "w-0 -translate-x-full overflow-hidden";

  return (
    <>
      {!isOpen && isMobile && (
        <Button
          onClick={toggle}
          variant='secondary'
          size='icon-lg'
          className='fixed top-1 left-1 z-[60] print:hidden'
          aria-label='Open sidebar'
        >
          <Menu className='h-5 w-5' />
        </Button>
      )}

      {isOpen && isMobile && (
        <div
          className='fixed inset-0 z-30 bg-surface-sunken/70 lg:hidden print:hidden'
          onClick={toggle}
        />
      )}

      {/* The rail is one step behind the content it navigates, not in front of
          it: raised is the card plane, and a sidebar that shouted louder than
          the page was what the full-bleed yellow was doing before. */}
      <aside
        className={cn(
          "fixed lg:relative h-screen flex flex-col z-40 print:hidden",
          "border-r border-line-subtle bg-surface-sunken text-ink-primary",
          "transition-[width] duration-200 ease-ui motion-reduce:transition-none",
          widthClass
        )}
      >
        {isMobile && (
          <div className='h-[42px] w-full flex items-center justify-center shrink-0 border-b border-line-subtle'>
            <Button onClick={toggle} variant='ghost' size='icon' aria-label='Close sidebar'>
              <Menu className='h-5 w-5' />
            </Button>
          </div>
        )}

        {isOpen && (
          <div className='flex-1 min-h-0 flex flex-col'>
          <div className='flex-1 p-6 overflow-y-auto'>
          <Link
            href='/'
            className={cn(
              "mb-3 block w-full font-display text-16 font-semibold uppercase text-primary-text",
              "tracking-[0.18em]",
              "focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            )}
          >
            iCodeForBananas
          </Link>

          <nav className='flex flex-col gap-4 mt-6'>
            {CATEGORIES.map((category) => {
              const items = LINKS.filter(
                (link) => link.category === category && (!link.auth || !!user)
              );
              if (items.length === 0) return null;
              return (
                <div key={category} className='flex flex-col'>
                  <p className='px-3 mb-1 text-10 font-semibold uppercase tracking-wider text-ink-muted'>
                    {category}
                  </p>
                  {items.map(({ href, text }) => renderLink(href, text))}
                </div>
              );
            })}
          </nav>
          </div>

          <div className='shrink-0 p-4 border-t border-line-subtle'>
            {user ? (
              <Button variant='secondary' onClick={signOut} className='w-full'>
                <LogOut className='h-4 w-4' />
                Sign out
              </Button>
            ) : (
              <Button asChild variant='secondary' className='w-full'>
                <Link href='/login'>
                  <LogIn className='h-4 w-4' />
                  Sign in
                </Link>
              </Button>
            )}
          </div>
          </div>
        )}
      </aside>
    </>
  );
}
