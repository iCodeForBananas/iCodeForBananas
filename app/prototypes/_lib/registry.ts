/** Every prototype under /prototypes, newest first. The index page reads this list. */
export interface Prototype {
  /** Permanent: the page lives at /prototypes/<slug>. */
  slug: string;
  name: string;
  description: string;
  /** YYYY-MM-DD */
  created: string;
}

export const PROTOTYPES: Prototype[] = [
  {
    slug: "grant-invoice",
    name: "Grant invoice backup builder",
    description: "Match each grant cost to a budget line and its proof, fix the gaps, then download one packet per invoice.",
    created: "2026-12-28",
  },
];
