import assert from "node:assert/strict";
import test from "node:test";
import { integerMax } from "./fields.ts";
import { readItemFields } from "./items.ts";

function itemForm(overrides: Record<string, string> = {}) {
  const form = new FormData();
  const fields = { name: " 回復薬 ", description: "", price: "25", heal_hp: "0", heal_mp: "1", ...overrides };
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  return form;
}

test("アイテム編集は既存のカラムだけを保存する", () => {
  assert.deepEqual(readItemFields(itemForm({ item_id: "変更不可", kind: "存在しない属性" })), {
    values: { name: "回復薬", description: "", price: 25, heal_hp: 0, heal_mp: 1 },
  });
});

test("アイテムの空欄・不正な整数・DBの上限超過を拒否する", () => {
  const examples: Record<string, string>[] = [
    { name: " " }, { price: "1.5" }, { heal_hp: "-1" }, { heal_mp: String(integerMax + 1) },
  ];
  for (const fields of examples) {
    assert.ok("error" in readItemFields(itemForm(fields)));
  }
});
