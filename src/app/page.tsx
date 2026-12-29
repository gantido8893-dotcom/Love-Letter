import { DEFAULT_CARD } from "@/lib/card";
import { RecipientScene } from "@/components/RecipientScene";

export default function HomePage() {
  return <RecipientScene initialCard={DEFAULT_CARD} />;
}
