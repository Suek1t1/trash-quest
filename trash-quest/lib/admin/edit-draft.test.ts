import assert from "node:assert/strict";
import test from "node:test";
import { defaultItemImageUrl } from "../item-image.ts";
import { adminEditSnapshot } from "./edit-draft.ts";
import { itemNumbers } from "./items.ts";

test("編集は保存される値を比較し、不正な一時入力も変更として扱う", () => {
  const form = new FormData();
  form.set("name", "薬");
  form.set("price", "10");
  form.set("image_mode", "keep");
  form.append("skill_ids", "a");
  form.append("skill_ids", "b");
  const current = () => adminEditSnapshot(form, itemNumbers, "/img/custom.png");
  const initial = current();

  form.set("name", " 薬 ");
  form.set("price", "010");
  form.delete("skill_ids");
  form.append("skill_ids", "b");
  form.append("skill_ids", "a");
  assert.equal(current(), initial);

  form.set("price", "1e1");
  assert.notEqual(current(), initial);
  form.set("price", "10");
  form.delete("skill_ids");
  form.append("skill_ids", "b");
  assert.notEqual(current(), initial);
  form.append("skill_ids", "a");
  assert.equal(current(), initial);
});

test("モードを選んだだけでは画像を変更せず、入力や維持への差し戻しを区別する", () => {
  const form = new FormData();
  const current = (imageUrl = "/img/custom.png") => adminEditSnapshot(form, itemNumbers, imageUrl);
  form.set("image_mode", "keep");
  const initial = current();
  const initialDefault = current(defaultItemImageUrl);
  const legacyBlank = current("");

  form.set("image_mode", "upload");
  assert.equal(current(), initial);
  form.set("image_file", new File([], "selected.png"));
  assert.notEqual(current(), initial);
  form.delete("image_file");
  assert.equal(current(), initial);

  form.set("image_mode", "url");
  form.set("image_url", " /img/custom.png ");
  assert.equal(current(), initial);
  form.set("image_url", "不正なURL");
  assert.notEqual(current(), initial);
  form.set("image_mode", "keep");
  form.delete("image_url");
  assert.equal(current(), initial);

  form.set("image_mode", "default");
  assert.notEqual(current(), initial);
  assert.equal(current(defaultItemImageUrl), initialDefault);
  assert.notEqual(current(""), legacyBlank);
});
