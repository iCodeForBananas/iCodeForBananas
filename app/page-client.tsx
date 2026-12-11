"use client";

import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  Building2,
  Check,
  Clock,
  Hammer,
  Info,
  KeyRound,
  Mail,
  MessageSquare,
  Palette,
  Rocket,
  Store,
} from "lucide-react";
import { Popover } from "@radix-ui/themes";
import { Button } from "@/app/components/ui/button";
import { track } from "@/app/lib/analytics";
import { cn } from "@/app/lib/utils";

/*
 * Placeholders to fill in. Prices and the contact address are left blank on
 * purpose rather than guessed; each one renders as written until it's changed.
 */
const CONTACT_EMAIL = "hello@example.com";
const PRICE = {
  starter: "$___",
  growth: "$___",
  hourly: "$___ / hr",
  business: "Quoted per project",
};

const contactHref = (subject: string) => `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}`;

const focusRing =
  "focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

const card = "flex flex-col rounded-lg border border-line-subtle bg-surface-raised";

const ctaPrimary = cn(
  "inline-flex items-center justify-center gap-2 rounded-md bg-primary-solid px-5 py-3 text-15 font-semibold text-ink-on-primary transition-opacity duration-120 ease-ui hover:opacity-90 motion-reduce:transition-none",
  focusRing,
);
const ctaSecondary = cn(
  "inline-flex items-center justify-center gap-2 rounded-md border border-line-strong px-5 py-3 text-15 font-semibold text-ink-primary transition-colors duration-120 ease-ui hover:bg-surface-overlay motion-reduce:transition-none",
  focusRing,
);

type Step = { title: string; icon: LucideIcon; info: string };

const STEPS: Step[] = [
  {
    title: "Quick call",
    icon: MessageSquare,
    info: "A short conversation about what you sell, how you take payment and how you ship or hand things over. No forms to fill in first.",
  },
  {
    title: "Store built",
    icon: Hammer,
    info: "Products, payments, shipping or pickup, taxes and the pages every store needs, set up on a standard platform rather than custom code you'd depend on me for.",
  },
  {
    title: "Handoff",
    icon: KeyRound,
    info: "You get the accounts, the passwords and a walkthrough of the everyday jobs: adding a product, changing a price, running a sale, editing a page.",
  },
  {
    title: "Hourly help",
    icon: Clock,
    info: "When you want something bigger, or would rather not do it yourself, book time by the hour. No retainer and no monthly contract.",
  },
];

type Package = { name: string; price: string; info: string; points: string[]; featured?: boolean };

const PACKAGES: Package[] = [
  {
    name: "Starter store",
    price: PRICE.starter,
    info: "For a maker, artist or shop with a small catalog who wants to start selling online quickly.",
    points: ["Up to a small catalog of products", "Payments and checkout", "Shipping or local pickup", "Homepage, about and policy pages", "Handoff walkthrough"],
    featured: true,
  },
  {
    name: "Growth store",
    price: PRICE.growth,
    info: "For an established local business with a larger catalog, product options or more than one way to fulfill orders.",
    points: ["Larger catalog and product options", "Collections and navigation", "Discounts and gift cards", "Email signup", "Handoff walkthrough"],
  },
  {
    name: "Consulting",
    price: PRICE.hourly,
    info: "After setup, book an hour whenever you need one: a new feature, a fix, a second pair of eyes, or a lesson.",
    points: ["Changes you'd rather not make", "Advice before you change something", "Training for you or staff", "Booked as needed"],
  },
];

const AUDIENCES: { title: string; icon: LucideIcon; info: string }[] = [
  { title: "Local businesses", icon: Store, info: "Shops, cafes and services that want to take orders or bookings online alongside the counter." },
  { title: "Artists and makers", icon: Palette, info: "Prints, music, merch and handmade work, with a store that looks like yours and is simple to keep stocked." },
  { title: "Small businesses", icon: Rocket, info: "A small team that needs a real store live soon, without hiring a developer to run it." },
];

const OWNERSHIP: { title: string; info: string }[] = [
  { title: "Your accounts", info: "The store, domain and payment accounts are in your name from day one. I'm a guest you can remove." },
  { title: "Standard tools", info: "Built on a mainstream store platform, so any help guide, video or other developer can pick it up." },
  { title: "Edit it yourself", info: "Products, prices, photos, pages and sales are all things you change from the store's own admin, no code." },
  { title: "Help when you want it", info: "Hourly consultation is there when you need it, never a requirement to keep the store running." },
];

type Service = { title: string; info: string };

const BUSINESS_SERVICES: Service[] = [
  { title: "Discovery and requirements", info: "Workshops with your team to map products, channels, fulfillment, roles and what launch needs to include." },
  { title: "Platform selection", info: "Comparing store platforms against your catalog size, integrations, regions and budget, with a written recommendation." },
  { title: "Catalog and data migration", info: "Moving products, variants, customers and order history from your current system, with checks that nothing is lost." },
  { title: "Payments, tax and shipping", info: "Payment providers, tax rules by region, shipping rates, carriers and returns configured and tested." },
  { title: "Inventory and POS integration", info: "Connecting stock across locations, warehouses and in-person point of sale so counts stay in sync." },
  { title: "ERP, CRM and accounting", info: "Linking orders and customers to the systems your finance and sales teams already use." },
  { title: "Custom theme and branding", info: "A theme built to your brand guidelines, with components your team can rearrange without code." },
  { title: "Wholesale and B2B pricing", info: "Customer-specific price lists, net terms and bulk ordering where your platform supports it." },
  { title: "SEO and redirects", info: "Keeping search rankings through a move: URL redirects, metadata and a sitemap." },
  { title: "Analytics and tracking", info: "Sales reporting and conversion tracking set up so you can see what's working from launch." },
  { title: "Staff accounts and permissions", info: "Roles for each team, so people can do their job in the admin without access to everything." },
  { title: "Training and documentation", info: "Sessions for your staff and written guides for the tasks they'll do every week." },
  { title: "Launch and QA", info: "Test orders, a launch checklist and someone on hand for the first days after go-live." },
];

function trackCta(item: string) {
  track("select_content", { content_type: "cta", item_id: item });
}

/** A heading's explanation, one click away, so the page reads as headings rather than paragraphs. */
function InfoPopover({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Popover.Root>
      <Popover.Trigger>
        <Button data-track='home.info' variant='ghost' size='icon-sm' aria-label={`About ${label}`} title={`About ${label}`}>
          <Info className='h-4 w-4' aria-hidden />
        </Button>
      </Popover.Trigger>
      <Popover.Content data-track-view='home.info' align='start' width='20rem' maxWidth='calc(100vw - 2rem)'>
        <p className='text-13 text-ink-primary'>{children}</p>
      </Popover.Content>
    </Popover.Root>
  );
}

function SectionHeading({ id, eyebrow, title, info }: { id: string; eyebrow: string; title: string; info?: string }) {
  return (
    <div className='flex flex-col gap-1'>
      <p className='text-12 font-semibold uppercase tracking-[0.14em] text-primary-text'>{eyebrow}</p>
      <div className='flex items-center gap-1'>
        <h2 id={id} className='font-display text-24 font-semibold sm:text-32'>
          {title}
        </h2>
        {info && <InfoPopover label={title}>{info}</InfoPopover>}
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <main data-track-view='home.page' className='flex-1 bg-surface-base'>
      {/* Hero */}
      <section data-track-view='home.hero' className='border-b border-line-subtle bg-surface-sunken'>
        <div className='mx-auto flex max-w-6xl flex-col gap-6 px-4 py-14 sm:px-6 sm:py-20'>
          <p className='text-12 font-semibold uppercase tracking-[0.14em] text-primary-text'>Freelance store building</p>
          <h1 className='max-w-3xl font-display text-32 font-semibold leading-tight sm:text-48'>
            Your online store, set up fast. Yours to run.
          </h1>
          <p className='max-w-2xl text-17 text-ink-muted'>
            Efficient store builds for local businesses, artists and small teams. You get a store you can change yourself, and
            hourly help whenever you want it.
          </p>
          <div className='flex flex-wrap gap-3'>
            <a data-track='home.start-store' href={contactHref("New store")} onClick={() => trackCta("start-store")} className={ctaPrimary}>
              <Mail className='h-4 w-4' aria-hidden />
              Start your store
            </a>
            <a data-track='home.larger-business' href='#business' onClick={() => trackCta("larger-business")} className={ctaSecondary}>
              <Building2 className='h-4 w-4' aria-hidden />
              Larger business
            </a>
          </div>
        </div>
      </section>

      <div className='mx-auto flex max-w-6xl flex-col gap-16 px-4 py-14 sm:px-6 sm:py-20'>
        {/* Who it's for */}
        <section data-track-view='home.audience' aria-labelledby='audience-heading' className='flex flex-col gap-5'>
          <SectionHeading
            id='audience-heading'
            eyebrow='Who it’s for'
            title='Small and local first'
            info='Most stores need the same handful of things done well. Keeping the scope tight is what makes the build fast and the price fixed.'
          />
          <div className='grid gap-4 sm:grid-cols-3'>
            {AUDIENCES.map(({ title, icon: Icon, info }) => (
              <div key={title} className={cn(card, "gap-3 p-5")}>
                <Icon className='h-5 w-5 text-primary-text' aria-hidden />
                <div className='flex items-center gap-1'>
                  <h3 className='font-display text-17 font-semibold'>{title}</h3>
                  <InfoPopover label={title}>{info}</InfoPopover>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section data-track-view='home.process' aria-labelledby='process-heading' className='flex flex-col gap-5'>
          <SectionHeading
            id='process-heading'
            eyebrow='How it works'
            title='Four steps, then it’s yours'
            info='The goal is a store you run, not a project that never ends. Help stays available afterward, by the hour.'
          />
          <ol className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
            {STEPS.map(({ title, icon: Icon, info }, i) => (
              <li key={title} className={cn(card, "gap-3 p-5")}>
                <div className='flex items-center justify-between'>
                  <span className='flex h-10 w-10 items-center justify-center rounded-md bg-primary-solid text-ink-on-primary'>
                    <Icon className='h-5 w-5' aria-hidden />
                  </span>
                  <span className='text-13 font-semibold text-ink-muted'>{i + 1}</span>
                </div>
                <div className='flex items-center gap-1'>
                  <h3 className='font-display text-17 font-semibold'>{title}</h3>
                  <InfoPopover label={title}>{info}</InfoPopover>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* Ownership */}
        <section data-track-view='home.ownership' aria-labelledby='ownership-heading' className='flex flex-col gap-5'>
          <SectionHeading
            id='ownership-heading'
            eyebrow='You’re in control'
            title='Built to hand over'
            info='Every choice in the build favors you being able to run the store on your own once it’s live.'
          />
          <ul className='grid gap-3 sm:grid-cols-2'>
            {OWNERSHIP.map(({ title, info }) => (
              <li key={title} className={cn(card, "flex-row items-center gap-3 px-5 py-4")}>
                <Check className='h-5 w-5 shrink-0 text-primary-text' aria-hidden />
                <span className='font-semibold'>{title}</span>
                <InfoPopover label={title}>{info}</InfoPopover>
              </li>
            ))}
          </ul>
        </section>

        {/* Packages */}
        <section data-track-view='home.packages' aria-labelledby='packages-heading' className='flex flex-col gap-5'>
          <SectionHeading
            id='packages-heading'
            eyebrow='Packages'
            title='Simple, fixed-scope builds'
            info='Each build has a set scope and a set price, agreed before any work starts. Anything beyond it is billed hourly, only if you ask for it.'
          />
          <div className='grid gap-4 md:grid-cols-3'>
            {PACKAGES.map(({ name, price, info, points, featured }) => (
              <div
                key={name}
                className={cn(card, "gap-4 p-6", featured && "border-primary-solid ring-1 ring-primary-solid")}
              >
                <div className='flex items-center gap-1'>
                  <h3 className='font-display text-20 font-semibold'>{name}</h3>
                  <InfoPopover label={name}>{info}</InfoPopover>
                </div>
                <p className='font-display text-32 font-semibold'>{price}</p>
                <ul className='flex flex-col gap-2 text-15 text-ink-muted'>
                  {points.map((p) => (
                    <li key={p} className='flex items-start gap-2'>
                      <Check className='mt-0.5 h-4 w-4 shrink-0 text-primary-text' aria-hidden />
                      {p}
                    </li>
                  ))}
                </ul>
                <a
                  data-track='home.package'
                  href={contactHref(name)}
                  onClick={() => trackCta(`package:${name}`)}
                  className={cn(featured ? ctaPrimary : ctaSecondary, "mt-auto")}
                >
                  {name === "Consulting" ? "Book an hour" : "Get started"}
                  <ArrowRight className='h-4 w-4' aria-hidden />
                </a>
              </div>
            ))}
          </div>
        </section>

        {/* Larger businesses */}
        <section
          id='business'
          data-track-view='home.business'
          aria-labelledby='business-heading'
          className='flex scroll-mt-20 flex-col gap-5 rounded-lg border border-line-subtle bg-surface-sunken p-6 sm:p-8'
        >
          <SectionHeading
            id='business-heading'
            eyebrow='Larger businesses'
            title='Services for a bigger build'
            info='A larger store is a project, not a package. These are the services it usually needs; you pick the ones that apply and get a quote for that scope.'
          />
          <ul className='grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3'>
            {BUSINESS_SERVICES.map(({ title, info }) => (
              <li key={title} className='flex items-center gap-2 py-1'>
                <Check className='h-4 w-4 shrink-0 text-primary-text' aria-hidden />
                <span className='text-15'>{title}</span>
                <InfoPopover label={title}>{info}</InfoPopover>
              </li>
            ))}
          </ul>
          <div className='flex flex-wrap items-center gap-4'>
            <a
              data-track='home.request-quote'
              href={contactHref("Larger store project")}
              onClick={() => trackCta("request-quote")}
              className={ctaPrimary}
            >
              Request a quote
              <ArrowRight className='h-4 w-4' aria-hidden />
            </a>
            <span className='text-13 text-ink-muted'>{PRICE.business}</span>
          </div>
        </section>

        {/* Closing call to action */}
        <section data-track-view='home.contact' aria-labelledby='contact-heading' className='flex flex-col items-start gap-4'>
          <SectionHeading id='contact-heading' eyebrow='Get in touch' title='Ready to start selling?' />
          <a data-track='home.email' href={contactHref("New store")} onClick={() => trackCta("email")} className={ctaPrimary}>
            <Mail className='h-4 w-4' aria-hidden />
            {CONTACT_EMAIL}
          </a>
        </section>
      </div>
    </main>
  );
}
