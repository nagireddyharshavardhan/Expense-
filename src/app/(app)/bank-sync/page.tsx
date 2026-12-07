import { Suspense } from "react";
import { requirePageUser } from "@/lib/session";
import { BankSyncClient } from "@/components/bank-sync-client";

async function BankSyncLoader() {
  const user = await requirePageUser();
  return <BankSyncClient user={user} />;
}

export default function BankSyncPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">
          Loading bank sync...
        </div>
      }
    >
      <BankSyncLoader />
    </Suspense>
  );
}
