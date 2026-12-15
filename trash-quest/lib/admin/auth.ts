import "server-only";

import { notFound } from "next/navigation";
import { cache } from "react";
import { getAdminSupabase } from "./supabase";

type AdminClient = NonNullable<Awaited<ReturnType<typeof getAdminSupabase>>>;
type AdminAccess =
  | { status: "admin"; supabase: AdminClient }
  | { status: "signed-out" | "forbidden" | "unavailable" };

export async function checkAdmin(supabase: AdminClient | null): Promise<AdminAccess> {
  if (!supabase) return { status: "unavailable" };

  const { data, error } = await supabase.auth.getUser();
  if (error) {
    if (error.name === "AuthSessionMissingError" || error.status === 401 || error.status === 403) {
      return { status: "signed-out" };
    }
    return { status: "unavailable" };
  }
  if (!data.user) return { status: "signed-out" };

  const permission = await supabase.rpc("current_user_is_admin");
  if (permission.error) return { status: "unavailable" };
  if (permission.data !== true) return { status: "forbidden" };

  return { status: "admin", supabase };
}

const getAdminContext = cache(async () => checkAdmin(await getAdminSupabase()));

export async function requireAdmin() {
  const access = await getAdminContext();
  if (access.status !== "admin") notFound();
  return access.supabase;
}
