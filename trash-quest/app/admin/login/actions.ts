"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { checkAdmin } from "@/lib/admin/auth";
import { adminCookieOptions, getAdminSupabase, isAdminCookie } from "@/lib/admin/supabase";

const loginFailed = "ログインできませんでした。入力内容を確認してください。";
const unavailable = "現在ログインできません。時間をおいてもう一度お試しください。";

async function closeAdminSession(supabase: Awaited<ReturnType<typeof getAdminSupabase>>) {
  try {
    await supabase?.auth.signOut({ scope: "local" });
  } finally {
    const store = await cookies();
    for (const { name } of store.getAll()) {
      if (isAdminCookie(name)) {
        store.set(name, "", { ...adminCookieOptions, maxAge: 0 });
      }
    }
  }
}

export async function loginAdmin(_previous: string | null, formData: FormData): Promise<string | null> {
  const email = formData.get("email");
  const password = formData.get("password");
  if (typeof email !== "string" || !email.trim() || typeof password !== "string" || !password) {
    return "メールアドレスとパスワードを入力してください。";
  }

  const supabase = await getAdminSupabase(true);
  if (!supabase) return unavailable;

  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) {
    return error.name === "AuthRetryableFetchError" || (error.status ?? 0) >= 500
      ? unavailable
      : loginFailed;
  }

  const access = await checkAdmin(supabase);
  if (access.status !== "admin") {
    await closeAdminSession(supabase);
    return access.status === "unavailable" ? unavailable : loginFailed;
  }

  redirect("/admin");
}

export async function logoutAdmin() {
  await closeAdminSession(await getAdminSupabase(true));
  redirect("/admin/login");
}
