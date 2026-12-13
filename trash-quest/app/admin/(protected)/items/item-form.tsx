"use client";

import { useActionState } from "react";
import { createItem, updateItem } from "@/lib/admin/item-actions";
import { itemNumbers } from "@/lib/admin/items";
import type { ItemMaster } from "@/lib/use-game-data";
import { AdminFeedback, AdminNumberFields, adminInputClass, adminSaveClass } from "../components/admin-fields";
import { GameImageFields } from "../components/game-image-fields";

export function ItemForm({ item }: { item?: ItemMaster }) {
  const [state, action, pending] = useActionState(item ? updateItem.bind(null, item.item_id) : createItem, null);

  return (
    <form action={action} className="space-y-3">
      <fieldset disabled={pending} className="grid gap-3 text-sm sm:grid-cols-2">
        {!item && (
          <label className="block font-medium">
            ID
            <input name="item_id" required className={adminInputClass} />
          </label>
        )}
        <label className="block font-medium">
          名前
          <input name="name" defaultValue={item?.name} required className={adminInputClass} />
        </label>
        <label className="block font-medium sm:col-span-2">
          説明文
          <textarea name="description" defaultValue={item?.description} rows={2} className={adminInputClass} />
        </label>
        <AdminNumberFields fields={itemNumbers} record={item} />
        <GameImageFields imageUrl={item?.image_url} />
      </fieldset>
      <button type="submit" disabled={pending} className={adminSaveClass}>
        {pending ? "保存中…" : item ? "変更を保存" : "アイテムを追加"}
      </button>
      <AdminFeedback state={state} />
    </form>
  );
}
