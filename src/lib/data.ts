import "server-only";
import { serverClient } from "./supabase/server";
import type { Data, Row } from "./domain";
export async function loadData(): Promise<Data | null> {
  const supabase = await serverClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  async function all(table: string): Promise<Row[]> {
    const rows: Row[] = [];
    for (let start = 0; ; start += 1000) {
      const { data, error } = await supabase
        .from(table)
        .select("*")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false })
        .order("id")
        .range(start, start + 999);
      if (error)
        throw new Error(
          "Your workspace could not be loaded. Check the database setup and try again.",
        );
      rows.push(...data);
      if (data.length < 1000) return rows;
    }
  }
  const [
    clients,
    projects,
    thumbnail_versions,
    revisions,
    payments,
    profiles,
    settings,
  ] = await Promise.all(
    [
      "clients",
      "projects",
      "thumbnail_versions",
      "revisions",
      "payments",
      "profiles",
      "user_settings",
    ].map(all),
  );
  if (!profiles[0] || !settings[0])
    throw new Error(
      "Your account profile is missing. Check the signup database trigger.",
    );
  return {
    clients,
    projects,
    thumbnail_versions,
    revisions,
    payments,
    profile: profiles[0],
    settings: settings[0],
    email: user.email || "",
  };
}
