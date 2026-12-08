import { ExpenseApp } from "@/components/expense-app";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getSessionUser();
  return <ExpenseApp initialUser={user} />;
}
