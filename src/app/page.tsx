import { redirect } from "next/navigation";
import { DashboardClient } from "@/components/DashboardClient";
import { getCurrentUser } from "@/lib/auth";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const store = getStore();
  const documents = await store.listDocumentsForUser(user.id);

  return (
    <DashboardClient
      user={user}
      initialDocuments={documents}
      storageMode={store.mode}
    />
  );
}
