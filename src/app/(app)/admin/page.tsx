import { Suspense } from "react";
import { requireAdminPageUser } from "@/lib/session";
import { AdminClient } from "@/components/admin-client";

async function AdminLoader() {
  const user = await requireAdminPageUser();
  return <AdminClient user={user} />;
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">
          Loading admin stats...
        </div>
      }
    >
      <AdminLoader />
    </Suspense>
  );
}
