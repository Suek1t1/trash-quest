import assert from "node:assert/strict";
import test from "node:test";
import { integerMax, isMasterId } from "./fields.ts";
import { readSkillFields } from "./skills.ts";

function skillForm(overrides: Record<string, string> = {}) {
  const form = new FormData();
  const fields = { name: " 検証スキル ", mp_cost: "0", power: String(integerMax), unlock_level: "1", ...overrides };
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  return form;
}

test("スキルフォームの編集対象を実カラムに絞り、整数の境界値を受け付ける", () => {
  const form = skillForm({ skill_id: "別のID", created_at: "送信側の値" });
  assert.deepEqual(readSkillFields(form), {
    values: { name: "検証スキル", mp_cost: 0, power: integerMax, unlock_level: 1 },
  });
});

test("空のID・名前、欠けた数値、範囲外や整数でない値を拒否する", () => {
  assert.equal(isMasterId(" "), false);
  assert.equal(isMasterId(new Blob()), false);
  assert.equal(isMasterId("skill-01"), true);

  const missing = skillForm();
  missing.delete("power");
  assert.ok("error" in readSkillFields(missing));

  const invalidValues: Record<string, string>[] = [
    { name: " " },
    { mp_cost: "-1" },
    { power: "1.5" },
    { power: String(integerMax + 1) },
    { unlock_level: "0" },
  ];
  for (const overrides of invalidValues) {
    assert.ok("error" in readSkillFields(skillForm(overrides)));
  }
});
