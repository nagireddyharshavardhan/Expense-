import { Suspense } from "react";
import { requirePageUser } from "@/lib/session";
import { SettingsClient } from "@/components/settings-client";

async function SettingsLoader() {
  const user = await requirePageUser();
  return <SettingsClient user={user} />;
}

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">
          Loading settings...
        </div>
      }
    >
      <SettingsLoader />
    </Suspense>
  );
}
