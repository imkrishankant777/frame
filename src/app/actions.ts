"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { serverClient, configured } from "@/lib/supabase/server";
import { schemas, settingsSchema, username } from "@/lib/validation";
import type { Entity } from "@/lib/domain";

function friendly(error: { code?: string; message: string }) {
  if (error.code === "23505")
    return "That username or version already exists. Please choose another.";
  if (error.code === "23503")
    return "This change conflicts with existing project or payment history.";
  if (error.code === "42501") return "You do not have access to this record.";
  return "We couldn’t save your changes. Check your connection and try again.";
}
async function context() {
  if (!configured()) throw new Error("Connect Supabase before saving data.");
  const supabase = await serverClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Your session ended. Please sign in again.");
  return { supabase, user };
}
export async function saveEntity(
  entity: Entity,
  values: Record<string, unknown>,
  id?: string,
) {
  try {
    if (!(entity in schemas)) return { error: "Unknown record type." };
    if (id && !z.uuid().safeParse(id).success)
      return { error: "Invalid record." };
    const parsed = schemas[entity].safeParse(values);
    if (!parsed.success) return { error: parsed.error.issues[0].message };
    const { supabase, user } = await context();
    const payload: Record<string, unknown> = {
      ...parsed.data,
      user_id: user.id,
    };
    const query = id
      ? supabase
          .from(entity)
          .update(payload)
          .eq("id", id)
          .eq("user_id", user.id)
      : supabase.from(entity).insert(payload);
    const { data, error } = await query.select().single();
    if (error) return { error: friendly(error) };
    revalidatePath("/", "layout");
    return { data };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Unable to save.",
    };
  }
}
export async function quickAction(
  entity: Entity,
  id: string,
  action: string,
  value?: string,
) {
  try {
    if (!z.uuid().safeParse(id).success) return { error: "Invalid record." };
    const { supabase, user } = await context();
    if (entity === "thumbnail_versions" && action === "final") {
      const { error } = await supabase.rpc("select_final", { target_id: id });
      if (error) return { error: friendly(error) };
    } else {
      let payload: Record<string, unknown>;
      if (
        ["clients", "projects", "payments"].includes(entity) &&
        ["archive", "restore"].includes(action)
      )
        payload = {
          archived_at: action === "archive" ? new Date().toISOString() : null,
        };
      else if (
        entity === "payments" &&
        action === "paid" &&
        value &&
        z.iso.date().safeParse(value).success
      )
        payload = { status: "Paid", paid_date: value };
      else if (
        entity === "revisions" &&
        action === "status" &&
        ["Requested", "Working", "Sent", "Approved"].includes(value || "")
      )
        payload = { status: value };
      else if (
        entity === "thumbnail_versions" &&
        action === "status" &&
        ["Working", "Sent", "Selected", "Rejected"].includes(value || "")
      )
        payload = { status: value };
      else return { error: "Invalid action." };
      const { error } = await supabase
        .from(entity)
        .update(payload)
        .eq("id", id)
        .eq("user_id", user.id)
        .select("id")
        .single();
      if (error) return { error: friendly(error) };
    }
    revalidatePath("/", "layout");
    return { success: true };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Unable to update.",
    };
  }
}
export async function saveSettings(values: Record<string, unknown>) {
  const parsed = settingsSchema.safeParse(values);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  try {
    const { supabase, user } = await context();
    const v = parsed.data;
    const profile = await supabase
      .from("profiles")
      .update({ name: v.name, username: v.username })
      .eq("user_id", user.id);
    if (profile.error) return { error: friendly(profile.error) };
    const settings = await supabase
      .from("user_settings")
      .update({
        business_name: v.business_name,
        default_currency: v.default_currency,
        default_price: v.default_price,
        theme: v.theme,
      })
      .eq("user_id", user.id);
    if (settings.error) return { error: friendly(settings.error) };
    if (v.email !== user.email) {
      const { error } = await supabase.auth.updateUser(
        { email: v.email },
        {
          emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/callback`,
        },
      );
      if (error)
        return { error: "Profile saved, but email change failed. Try again." };
    }
    revalidatePath("/", "layout");
    return {
      success: true,
      message:
        v.email !== user.email
          ? "Saved. Check your inboxes to confirm the email change."
          : "Settings saved.",
    };
  } catch {
    return { error: "Unable to save settings. Please sign in again." };
  }
}
export async function setTheme(theme: string) {
  if (!["System", "Light", "Dark"].includes(theme)) return;
  const { supabase, user } = await context();
  const { error } = await supabase
    .from("user_settings")
    .update({ theme })
    .eq("user_id", user.id);
  if (error) return { error: "Theme could not be saved." };
  revalidatePath("/", "layout");
}
export async function authenticate(
  mode: string,
  values: Record<string, string>,
) {
  if (!configured())
    return {
      error:
        "Supabase is not configured yet. Follow the setup guide to enable your account.",
    };
  const supabase = await serverClient();
  const origin = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  if (mode === "signup") {
    const parsed = z
      .object({
        name: z.string().trim().min(1).max(200),
        username,
        email: z.email(),
        password: z.string().min(10).max(128),
      })
      .safeParse(values);
    if (!parsed.success) return { error: parsed.error.issues[0].message };
    const { error, data } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        data: { name: parsed.data.name, username: parsed.data.username },
        emailRedirectTo: origin + "/auth/callback",
      },
    });
    if (error)
      return {
        error:
          "Unable to create your account. Try a different username, or sign in if you already have an account.",
      };
    if (data.session) redirect("/");
    return {
      success: "Check your email to confirm your account, then sign in.",
    };
  }
  if (mode === "forgot-password") {
    if (!z.email().safeParse(values.email).success)
      return { error: "Enter a valid email address." };
    await supabase.auth.resetPasswordForEmail(values.email, {
      redirectTo: origin + "/auth/callback?next=/reset-password",
    });
    return {
      success:
        "If an account exists for this email, a reset link is on its way.",
    };
  }
  if (mode === "reset-password") {
    if (
      !values.password ||
      values.password.length < 10 ||
      values.password.length > 128
    )
      return { error: "Use a password between 10 and 128 characters." };
    const jar = await cookies();
    if (jar.get("frame-recovery")?.value !== "1")
      return { error: "Open a fresh password-reset link from your email." };
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user)
      return { error: "This reset link expired. Please request a new one." };
    const { error } = await supabase.auth.updateUser({
      password: values.password,
    });
    if (error)
      return {
        error:
          "Password could not be updated. Request a new link or choose a different password.",
      };
    jar.delete("frame-recovery");
    await supabase.auth.signOut();
    redirect("/login?reset=done");
  }
  if (mode === "login") {
    if (
      !values.identifier ||
      !values.password ||
      values.identifier.length > 254 ||
      values.password.length > 128
    )
      return { error: "Enter your username or email and password." };
    let email = values.identifier.trim().toLowerCase();
    if (!email.includes("@")) {
      if (!process.env.SUPABASE_SERVICE_ROLE_KEY)
        return {
          error:
            "Username login is not configured. Sign in with your email instead.",
        };
      const admin = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
        { auth: { persistSession: false, autoRefreshToken: false } },
      );
      const { data } = await admin.rpc("login_email", {
        login_username: email,
      });
      email = typeof data === "string" ? data : "unknown-login@invalid.example";
    }
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password: values.password,
    });
    if (error)
      return {
        error:
          "The username/email or password is incorrect, or your email still needs confirmation.",
      };
    redirect("/");
  }
  return { error: "Unsupported action." };
}
export async function logout() {
  const supabase = await serverClient();
  await supabase.auth.signOut();
  redirect("/login");
}
