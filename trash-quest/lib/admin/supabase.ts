import "server-only";

import { createServerClient, type CookieMethodsServer } from "@supabase/ssr";
import { cookies } from "next/headers";

export const adminCookieOptions = {
  name: "trash-quest-admin-auth",
  path: "/admin",
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
} as const;

export function isAdminCookie(name: string) {
  return name === adminCookieOptions.name || name.startsWith(`${adminCookieOptions.name}.`);
}

export function createAdminSupabase(cookieMethods: CookieMethodsServer) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;

  return createServerClient(url, key, {
    cookieOptions: adminCookieOptions,
    cookies: cookieMethods,
  });
}

export async function getAdminSupabase(writable = false) {
  const store = await cookies();

  return createAdminSupabase({
    getAll: () => store.getAll(),
    setAll(updates) {
      // The Proxy persists refreshes made for Server Components.
      if (writable) {
        for (const { name, value, options } of updates) {
          store.set(name, value, options);
        }
      }
    },
  });
}
