import { Suspense } from "react";
import { requirePageUser } from "@/lib/session";
import { TransactionsClient } from "@/components/transactions-client";

async function TransactionsLoader() {
  const user = await requirePageUser();
  return <TransactionsClient user={user} />;
}

export default function TransactionsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">
          Loading transactions...
        </div>
      }
    >
      <TransactionsLoader />
    </Suspense>
  );
}
