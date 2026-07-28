import { DuesClient } from "@/components/dues/dues-client";
import { listDues, summarizeDues } from "@/lib/domain/dues";
import { toDateInputValue } from "@/lib/domain/dates";

export const dynamic = "force-dynamic";

export default async function DuesPage() {
  const dues = await listDues();

  return (
    <DuesClient
      initialDues={dues}
      initialSummary={summarizeDues(dues)}
      today={toDateInputValue()}
    />
  );
}
