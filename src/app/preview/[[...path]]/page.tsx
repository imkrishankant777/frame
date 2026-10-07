import { notFound } from "next/navigation";
import Workspace from "@/components/workspace";
import { previewData } from "@/lib/preview";
export const dynamic = "force-dynamic";
export default async function Preview({
  params,
}: {
  params: Promise<{ path?: string[] }>;
}) {
  const { path = [] } = await params;
  const page = path[0] || "dashboard";
  if (
    !["dashboard", "clients", "projects", "payments", "settings"].includes(page)
  )
    notFound();
  return <Workspace initial={previewData()} page={page} id={path[1]} demo />;
}
