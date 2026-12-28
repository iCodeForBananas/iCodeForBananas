import type { Metadata } from "next";
import GrantInvoiceClient from "./GrantInvoiceClient";

export const metadata: Metadata = {
  title: "Grant invoice backup builder (prototype)",
  description: "Match each grant cost to a budget line and its proof, then download one packet per invoice.",
  robots: { index: false, follow: false },
};

export default function GrantInvoicePage() {
  return <GrantInvoiceClient />;
}
