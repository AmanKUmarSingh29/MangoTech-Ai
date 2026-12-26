import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/auth";
import { loadDashboardData } from "@/lib/dashboard-data";
import { Dashboard } from "@/components/Dashboard";

export const dynamic = "force-dynamic";

/** Dedicated dashboard route (signed-out visitors are sent to the landing page). */
export default async function DashboardPage() {
  const session = await getServerSession();
  if (!session) redirect("/");

  const data = await loadDashboardData(session.id);

  return (
    <Dashboard
      user={{
        id: session.id,
        name: session.name,
        email: session.email,
        avatarUrl: session.avatarUrl ?? null,
        emailVerified: session.emailVerified,
        createdAt: session.createdAt,
      }}
      {...data}
    />
  );
}
