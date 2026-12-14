"use client";

import { itemNumbers } from "@/lib/admin/items";
import type { ItemMaster } from "@/lib/use-game-data";
import { AdminNumberFields, adminInputClass } from "../components/admin-fields";
import { GameImageFields } from "../components/game-image-fields";

export function ItemForm({ item }: { item?: ItemMaster }) {
  return (
    <div className="space-y-4 text-sm">
      <GameImageFields folder="items" imageUrl={item?.image_url}>
        {!item && (
          <label className="block font-medium">
            ID
            <input name="item_id" required className={adminInputClass} data-dialog-focus />
          </label>
        )}
        <label className="block font-medium">
          名前
          <input name="name" defaultValue={item?.name} required className={adminInputClass} data-dialog-focus={item ? "" : undefined} />
        </label>
      </GameImageFields>
      <label className="block font-medium">
        説明文
        <textarea name="description" defaultValue={item?.description} rows={2} className={adminInputClass} />
      </label>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <AdminNumberFields fields={itemNumbers} record={item} />
      </div>
    </div>
  );
}
