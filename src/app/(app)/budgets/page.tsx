import { Suspense } from "react";
import { requirePageUser } from "@/lib/session";
import { BudgetsClient } from "@/components/budgets-client";

async function BudgetsLoader() {
  const user = await requirePageUser();
  return <BudgetsClient user={user} />;
}

export default function BudgetsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">
          Loading budgets...
        </div>
      }
    >
      <BudgetsLoader />
    </Suspense>
  );
}
