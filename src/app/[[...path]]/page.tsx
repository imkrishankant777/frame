import { redirect, notFound } from "next/navigation";
import { configured } from "@/lib/supabase/server";
import { loadData } from "@/lib/data";
import Workspace from "@/components/workspace";
import AuthForm from "@/components/auth-form";
export const dynamic = "force-dynamic";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ path?: string[] }>;
  searchParams: Promise<{ error?: string; reset?: string }>;
}) {
  const { path = [] } = await params;
  const page = path[0] || "dashboard";
  if (["login", "signup", "forgot-password", "reset-password"].includes(page)) {
    const query = await searchParams;
    return (
      <AuthForm
        key={page}
        mode={page}
        configured={configured()}
        initialError={
          query.error === "link"
            ? "This email link is invalid or has expired. Request a new link and open it in the same browser."
            : ""
        }
        initialSuccess={
          query.reset === "done"
            ? "Your password has been updated. Sign in with your new password."
            : ""
        }
      />
    );
  }
  if (
    !["dashboard", "clients", "projects", "payments", "settings"].includes(
      page,
    ) ||
    path.length > 2
  )
    notFound();
  if (!configured()) return <AuthForm mode="login" configured={false} />;
  const data = await loadData();
  if (!data) redirect("/login");
  return <Workspace initial={data} page={page} id={path[1]} />;
}
