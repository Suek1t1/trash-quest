import Image from "next/image";
import { requireAdmin } from "@/lib/admin/auth";
import { deleteItem } from "@/lib/admin/item-actions";
import { isGameImageUrl } from "@/lib/admin/images";
import { AdminFeedback } from "../components/admin-fields";
import { DeleteMasterForm } from "../components/delete-master-form";
import { ItemForm } from "./item-form";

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

  return (
    <>
      <h1 className="text-2xl font-semibold">アイテム管理</h1>
      {deleted === "1" && <AdminFeedback state={{ status: "success", message: "アイテムを削除しました。" }} />}
      <details className="mt-4 rounded-lg border border-slate-200 bg-white p-4">
        <summary className="cursor-pointer font-medium">アイテムを追加</summary>
        <div className="mt-4"><ItemForm /></div>
      </details>
      {error && <p role="alert" className="mt-4 text-red-700">アイテム一覧を取得できませんでした。</p>}
      {items?.length === 0 && <p className="mt-4">アイテムはまだ登録されていません。</p>}
      {!!items?.length && (
        <ul aria-label="アイテム一覧" className="mt-5 grid items-start gap-3 lg:grid-cols-2">
          {items.map((item) => (
            <li key={item.item_id} className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 text-sm">
              <div className="flex items-start gap-3">
                {isGameImageUrl(item.image_url) && (
                  <Image src={item.image_url} alt="" width={56} height={56} unoptimized className="h-14 w-14 shrink-0 object-contain" />
                )}
                <div className="min-w-0">
                  <h2 className="break-words font-semibold">{item.name}</h2>
                  <p className="break-all font-mono text-xs text-slate-600">{item.item_id}</p>
                  {item.description && <p className="mt-1 break-words">{item.description}</p>}
                </div>
              </div>
              <dl className="grid grid-cols-3 gap-2">
                <div><dt>価格</dt><dd className="tabular-nums">{item.price}</dd></div>
                <div><dt>HP回復量</dt><dd className="tabular-nums">{item.heal_hp}</dd></div>
                <div><dt>MP回復量</dt><dd className="tabular-nums">{item.heal_mp}</dd></div>
              </dl>
              <details>
                <summary className="cursor-pointer" aria-label={`${item.name}を編集`}>編集</summary>
                <div className="mt-3"><ItemForm item={item} /></div>
              </details>
              <DeleteMasterForm remove={deleteItem.bind(null, item.item_id)} name={item.name} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
