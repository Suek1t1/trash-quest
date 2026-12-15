"use client";

import Image from "next/image";
import { adminEditSnapshot } from "@/lib/admin/edit-draft";
import { isMasterId } from "@/lib/admin/fields";
import { readGameImageInput } from "@/lib/admin/image-fields";
import { isGameImageUrl } from "@/lib/admin/images";
import { createItem, deleteItem, updateItem } from "@/lib/admin/item-actions";
import { itemNumbers, readItemFields } from "@/lib/admin/items";
import { getItemImageUrl } from "@/lib/item-image";
import type { ItemMaster } from "@/lib/use-game-data";
import { AdminMasterList } from "../components/admin-master-list";
import { ItemForm } from "./item-form";

export function ItemList({ items, error, deleted }: { items: ItemMaster[] | null; error: boolean; deleted: boolean }) {
  return (
    <AdminMasterList
      section="items"
      rows={items}
      error={error}
      deleted={deleted}
      getId={(item) => item.item_id}
      create={createItem}
      update={updateItem}
      remove={deleteItem}
      renderFields={(item) => <ItemForm item={item} />}
      editSnapshot={(form, item) => adminEditSnapshot(form, itemNumbers, item.image_url)}
      validateFields={(form, item) => {
        if (!item && !isMasterId(form.get("item_id"))) return "アイテムIDを入力してください。";
        const fields = readItemFields(form);
        if ("error" in fields) return fields.error;
        const image = readGameImageInput(form, "items", !!item);
        return "error" in image ? image.error : undefined;
      }}
      renderRows={(rows, actions) => (
        <ul aria-label="アイテム一覧" className="grid gap-4 md:grid-cols-2">
          {rows.map((item) => (
            <li key={item.item_id} className="flex min-w-0 flex-col gap-4 rounded-lg border border-slate-200 bg-white p-4 text-sm">
              <div className="flex items-start gap-3">
                {isGameImageUrl(getItemImageUrl(item.image_url)) && (
                  <Image src={getItemImageUrl(item.image_url)} alt="" width={56} height={56} unoptimized className="h-14 w-14 shrink-0 object-contain" />
                )}
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold break-words text-slate-950">{item.name}</h2>
                  <p className="font-mono text-xs break-all text-slate-600">{item.item_id}</p>
                  {item.description && <p className="mt-2 break-words text-slate-700">{item.description}</p>}
                </div>
              </div>
              <dl className="grid grid-cols-3 gap-2 rounded-md bg-slate-50 p-3">
                {itemNumbers.map(({ name, label }) => (
                  <div key={name} className="min-w-0">
                    <dt className="text-xs text-slate-600">{label}</dt>
                    <dd className="font-semibold break-all tabular-nums">{item[name]}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-auto border-t border-slate-200 pt-3">{actions(item, true)}</div>
            </li>
          ))}
        </ul>
      )}
    />
  );
}
