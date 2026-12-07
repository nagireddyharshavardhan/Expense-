import { Suspense } from "react";
import { requirePageUser } from "@/lib/session";
import { RecurringClient } from "@/components/recurring-client";

async function RecurringLoader() {
  const user = await requirePageUser();
  return <RecurringClient user={user} />;
}

export default function RecurringPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">
          Loading recurring rules...
        </div>
      }
    >
      <RecurringLoader />
    </Suspense>
  );
}
