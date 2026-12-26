import { getServerSession } from "@/lib/auth";
import { loadDashboardData } from "@/lib/dashboard-data";
import { Landing } from "@/components/Landing";
import { Dashboard } from "@/components/Dashboard";

export const dynamic = "force-dynamic";

/**
 * `/` serves two audiences:
 *   - signed out → public marketing page with Log in / Sign up buttons
 *   - signed in  → the personal dashboard (scoped to this user's rows only)
 */
export default async function HomePage() {
  const session = await getServerSession();

  if (!session) {
    return <Landing />;
  }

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
