import { Suspense } from "react";
import { requirePageUser } from "@/lib/session";
import { DashboardClient } from "@/components/dashboard-client";

async function DashboardLoader() {
  const user = await requirePageUser();
  return <DashboardClient user={user} />;
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">
          Loading dashboard...
        </div>
      }
    >
      <DashboardLoader />
    </Suspense>
  );
}
