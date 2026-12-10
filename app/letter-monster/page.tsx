import ToolJsonLd from "@/app/components/ToolJsonLd";
import { toolMetadata } from "@/app/lib/seo";
import LetterMonsterClient from "./LetterMonsterClient";

export const metadata = toolMetadata("/letter-monster");

export default function LetterMonsterPage() {
  return (
    <>
      <ToolJsonLd path='/letter-monster' />
      <LetterMonsterClient />
    </>
  );
}
