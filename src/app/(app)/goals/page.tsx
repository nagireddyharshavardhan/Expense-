import { Suspense } from "react";
import { requirePageUser } from "@/lib/session";
import { GoalsClient } from "@/components/goals-client";

async function GoalsLoader() {
  const user = await requirePageUser();
  return <GoalsClient user={user} />;
}

export default function GoalsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">
          Loading goals...
        </div>
      }
    >
      <GoalsLoader />
    </Suspense>
  );
}
