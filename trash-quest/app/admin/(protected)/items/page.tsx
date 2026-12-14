import { requireAdmin } from "@/lib/admin/auth";
import { ItemList } from "./item-list";

export default async function AdminItemsPage({
  searchParams,
}: {
  searchParams: Promise<{ deleted?: string | string[] }>;
}) {
  const supabase = await requireAdmin();
  const { deleted } = await searchParams;
  const { data: items, error } = await supabase
    .from("items")
    .select("item_id, name, description, price, heal_hp, heal_mp, image_url")
    .order("item_id");

  return <ItemList items={items} error={!!error} deleted={deleted === "1"} />;
}
