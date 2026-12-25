import { redirect } from "next/navigation";
import { LoginView } from "@/components/LoginView";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) {
    redirect("/");
  }
  return <LoginView />;
}
