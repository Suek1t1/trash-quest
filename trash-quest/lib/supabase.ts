import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

const GUEST_ID_KEY = "trash_quest_guest_user_id";

export async function getCurrentUserId(): Promise<string> {
  try {
    const { data } = await supabase.auth.getUser();
    if (data.user?.id) {
      return data.user.id;
    }
  } catch {
    // 認証未設定時はゲストIDへフォールバック
  }

  if (typeof window === "undefined") {
    return "guest-server";
  }

  let guestId = window.localStorage.getItem(GUEST_ID_KEY);
  if (!guestId) {
    guestId = `guest-${crypto.randomUUID()}`;
    window.localStorage.setItem(GUEST_ID_KEY, guestId);
  }
  return guestId;
}