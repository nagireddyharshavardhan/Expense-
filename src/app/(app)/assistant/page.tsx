import { Suspense } from "react";
import { requirePageUser } from "@/lib/session";
import { AppShell } from "@/components/app-shell";
import { AiChatPanel } from "@/components/ai-chat-panel";

async function AssistantLoader() {
  const user = await requirePageUser();
  return (
    <AppShell user={user}>
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            AI Financial Assistant
          </h1>
          <p className="text-sm text-muted-foreground">
            Analyze spending trends, compare months, plan savings goals, or log expenses naturally
          </p>
        </div>
        <AiChatPanel currency={user.currency} />
      </div>
    </AppShell>
  );
}

export default function AssistantPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">
          Loading AI assistant...
        </div>
      }
    >
      <AssistantLoader />
    </Suspense>
  );
}
