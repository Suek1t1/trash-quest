import assert from "node:assert/strict";
import test from "node:test";
import { readCharacterFields } from "./characters.ts";

function characterForm() {
  const form = new FormData();
  const values = { name: " 勇者 ", base_max_hp: "100", base_max_mp: "0", base_attack: "12", base_defense: "0" };
  for (const [key, value] of Object.entries(values)) form.set(key, value);
  return form;
}

test("キャラクターの基礎値と選択済みのスキルIDだけを保存する", () => {
  const form = characterForm();
  form.set("role", "存在しない属性");
  for (const skill of ["boa", "mukiki", "boa"]) form.append("skill_ids", skill);
  assert.deepEqual(readCharacterFields(form), {
    values: { name: "勇者", base_max_hp: 100, base_max_mp: 0, base_attack: 12, base_defense: 0, skills: ["boa", "mukiki"] },
  });
});

test("紐付けをすべて解除でき、不正なスキルIDと基礎HPは拒否する", () => {
  const cleared = readCharacterFields(characterForm());
  assert.ok("values" in cleared);
  assert.deepEqual(cleared.values.skills, []);

  const invalidSkill = characterForm();
  invalidSkill.append("skill_ids", " ");
  assert.ok("error" in readCharacterFields(invalidSkill));

  const invalidHp = characterForm();
  invalidHp.set("base_max_hp", "0");
  assert.ok("error" in readCharacterFields(invalidHp));
});
