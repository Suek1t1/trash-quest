"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { getCharacterStats, savePlayer } from "@/lib/player";
import { usePlayer } from "@/lib/use-player";
import {
  BattleEnemyInstance,
  buildStageEnemies,
  createStageClearResult,
  DamageRecord,
  StageClearResult,
} from "@/lib/rpg";
import { GameData, StageMaster } from "@/lib/use-game-data";

export interface BattlePartyMember {
  character_id: string;
  name: string;
  image_url: string;
  level: number;
  max_hp: number;
  current_hp: number;
  max_mp: number;
  current_mp: number;
  attack: number;
  defense: number;
  skills?: {
    skill_id: string;
    name: string;
    mp_cost: number;
    power: number;
  }[];
}

export interface BattleItemEntry {
  item_id: string;
  name: string;
  quantity: number;
  heal_hp?: number;
  heal_mp?: number;
}

type PlannedAction =
  | { kind: "attack" }
  | {
      kind: "skill";
      skillId: string;
      skillName: string;
      mpCost: number;
      power: number;
    }
  | {
      kind: "item";
      itemId: string;
      itemName: string;
      targetCharacterId: string;
      healHp: number;
      healMp: number;
    };

interface BattleViewProps {
  stage: StageMaster;
  stageIndex?: number;
  gameData?: GameData | null;
  party?: BattlePartyMember[];
  items?: BattleItemEntry[];
  onStageClear: (result: StageClearResult) => void;
  onRetreat: () => void;
}

// 👦 👦
//  👦 👦 の2段千鳥重ね配置（奥2人も手前2人も黄色い地面に立つ高さ）
const FORMATION_OFFSETS: { x: number; bottom: number; z: number }[] = [
  { x: 0, bottom: 34, z: 10 }, // 1人目（奥・左）
  { x: 46, bottom: -6, z: 20 }, // 2人目（手前・やや右／足元が少しUIと重なる位置）
  { x: 96, bottom: 34, z: 12 }, // 3人目（奥・右）
  { x: 142, bottom: -6, z: 22 }, // 4人目（手前・右端／足元が少しUIと重なる位置）
];

interface CommandChoiceItem {
  key: string;
  label: string;
  sub?: string;
  disabled?: boolean;
  onClick: () => void;
}

function RightHalfCommandPanel({ choices }: { choices: CommandChoiceItem[] }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [centeredIdx, setCenteredIdx] = useState<number>(0);

  const handleScroll = () => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const centerY = rect.top + rect.height / 2;

    let closest = 0;
    let minDist = Infinity;
    const buttons = el.querySelectorAll<HTMLButtonElement>("[data-cmd-idx]");
    buttons.forEach((btn) => {
      const bRect = btn.getBoundingClientRect();
      const bCenter = bRect.top + bRect.height / 2;
      const dist = Math.abs(centerY - bCenter);
      if (dist < minDist) {
        minDist = dist;
        closest = Number(btn.dataset.cmdIdx ?? 0);
      }
    });
    setCenteredIdx(closest);
  };

  useEffect(() => {
    setCenteredIdx(0);
    if (containerRef.current) {
      containerRef.current.scrollTop = 0;
    }
  }, [choices]);

  return (
    <div
      className="fixed inset-y-0 right-0 w-1/2 z-40 flex flex-col justify-center items-center pr-6 sm:pr-12 pl-4 pointer-events-auto"
      onClick={(e) => e.stopPropagation()}
    >
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="w-full max-w-md max-h-[84vh] overflow-y-auto py-8 px-4 flex flex-col items-center gap-3.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {choices.map((choice, idx) => {
          const isCenter = idx === centeredIdx;
          return (
            <button
              key={choice.key}
              data-cmd-idx={idx}
              type="button"
              disabled={choice.disabled}
              onClick={choice.onClick}
              onMouseEnter={() => setCenteredIdx(idx)}
              className={`w-full py-3.5 px-6 rounded-full border-2 font-black tracking-wider transition-all duration-200 flex items-center justify-center gap-3 ${
                isCenter
                  ? "scale-105 text-lg sm:text-xl shadow-[0_0_20px_rgba(212,166,74,0.45),0_8px_20px_rgba(0,0,0,0.75)]"
                  : "scale-95 text-base sm:text-lg opacity-85 shadow-[0_6px_14px_rgba(0,0,0,0.65)]"
              } ${
                choice.disabled
                  ? "bg-slate-900/80 border-slate-600/70 text-slate-400 cursor-not-allowed"
                  : isCenter
                  ? "bg-gradient-to-b from-[#332618] to-[#1b130b] hover:from-[#42311f] hover:to-[#24190e] border-[#f0c467] text-[#fff2cf] cursor-pointer"
                  : "bg-[#1b140d]/85 hover:bg-[#281e13]/90 border-[#b68938]/80 text-[#e9d5a7] cursor-pointer"
              }`}
            >
              <span>{choice.label}</span>
              {choice.sub && (
                <span
                  className={`text-xs sm:text-sm font-extrabold px-2.5 py-0.5 rounded-full ${
                    isCenter
                      ? "bg-amber-400/20 text-amber-300 border border-amber-300/40"
                      : "bg-black/40 text-amber-200/80"
                  }`}
                >
                  {choice.sub}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const ZOOM_SCALE = 2.4;

const wait = (ms: number) =>
  new Promise<void>((resolve) => {
    window.setTimeout(resolve, ms);
  });

export default function BattleView({
  stage,
  stageIndex = 0,
  gameData = null,
  party: propParty,
  items: initialItems,
  onStageClear,
  onRetreat,
}: BattleViewProps) {
  const player = usePlayer();

  const playerPartyMembers = useMemo<BattlePartyMember[]>(() => {
    const ids =
      player?.partyIds && player.partyIds.length > 0
        ? player.partyIds.slice(0, 4)
        : [];

    if (ids.length === 0) {
      return (propParty ?? []).slice(0, 4).map((m) => ({ ...m }));
    }

    return ids.map((id) => {
      const stats = getCharacterStats(player, id, gameData);
      const mappedSkills = (stats.skills ?? [])
        .map((skillId, idx) => {
          const sk = gameData?.skills[skillId];
          if (!sk) return null;
          return {
            skill_id: sk.skill_id ?? String(skillId) ?? `skill_${idx}`,
            name: sk.name ?? `魔法${idx + 1}`,
            mp_cost: sk.mp_cost ?? 10,
            power: sk.power ?? 45,
          };
        })
        .filter((s): s is NonNullable<typeof s> => s !== null);

      return {
        character_id: stats.id ?? String(id),
        name: stats.name ?? String(id),
        image_url: stats.image ?? "/img/hero.png",
        level: stats.level ?? 1,
        max_hp: stats.maxHp ?? 120,
        current_hp: stats.maxHp ?? 120,
        max_mp: stats.maxMp ?? 40,
        current_mp: stats.maxMp ?? 40,
        attack: stats.attack ?? 20,
        defense: stats.defense ?? 10,
        skills: mappedSkills,
      };
    });
  }, [player, gameData, propParty]);

  const dbInventoryEntries = useMemo<BattleItemEntry[]>(() => {
    if (initialItems) {
      return initialItems.map((it) => ({ ...it }));
    }
    const entries: BattleItemEntry[] = [];
    for (const [itemId, qty] of Object.entries(player.inventory ?? {})) {
      if (qty <= 0) continue;
      const master = gameData?.items[itemId];
      entries.push({
        item_id: itemId,
        name: master?.name ?? itemId,
        quantity: qty,
        heal_hp: master?.heal_hp ?? 0,
        heal_mp: master?.heal_mp ?? 0,
      });
    }
    return entries;
  }, [player.inventory, gameData, initialItems]);

  const enemies = useMemo<BattleEnemyInstance[]>(() => {
    const built = buildStageEnemies(stage);
    if (built.length > 0) return built;
    return [
      {
        enemy_id: "fallback_slime",
        name: "ゴミスライム",
        image_url: "/img/monster-slime.png",
        level: 1,
        max_hp: 60,
        current_hp: 60,
        attack: 12,
        defense: 4,
        is_boss: false,
      },
    ];
  }, [stage]);

  const [battleIndex, setBattleIndex] = useState<number>(0);
  const [currentEnemy, setCurrentEnemy] = useState<BattleEnemyInstance>(() => ({
    ...enemies[0],
  }));

  const [members, setMembers] = useState<BattlePartyMember[]>(() =>
    playerPartyMembers.map((m) => ({ ...m }))
  );
  const [inventory, setInventory] = useState<BattleItemEntry[]>(() =>
    dbInventoryEntries.map((it) => ({ ...it }))
  );

  const hasActedRef = useRef<boolean>(false);
  useEffect(() => {
    if (!hasActedRef.current && playerPartyMembers.length > 0) {
      setMembers(playerPartyMembers.map((m) => ({ ...m })));
      setDamageMap(
        Object.fromEntries(playerPartyMembers.map((m) => [m.character_id, 0]))
      );
      setPlannedActions({});
      setSelectedCharId(null);
      setFocusPoint(null);
    }
  }, [playerPartyMembers]);

  useEffect(() => {
    if (!hasActedRef.current) {
      setInventory(dbInventoryEntries.map((it) => ({ ...it })));
    }
  }, [dbInventoryEntries]);

  const [plannedActions, setPlannedActions] = useState<Record<string, PlannedAction>>({});
  const [selectedCharId, setSelectedCharId] = useState<string | null>(null);
  const [focusPoint, setFocusPoint] = useState<{ px: number; py: number } | null>(
    null
  );
  const [itemModalCharId, setItemModalCharId] = useState<string | null>(null);

  const [damageMap, setDamageMap] = useState<Record<string, number>>(() =>
    Object.fromEntries(playerPartyMembers.map((m) => [m.character_id, 0]))
  );

  const [attackingCharId, setAttackingCharId] = useState<string | null>(null);
  const [skillEffectCharId, setSkillEffectCharId] = useState<string | null>(null);
  const [enemyHit, setEnemyHit] = useState<boolean>(false);
  const [enemyDefeated, setEnemyDefeated] = useState<boolean>(false);
  const [enemyAttacking, setEnemyAttacking] = useState<boolean>(false);
  const [hitCharId, setHitCharId] = useState<string | null>(null);
  const [floatingPopup, setFloatingPopup] = useState<{
    target: "enemy" | string;
    text: string;
    tone: "damage" | "heal";
  } | null>(null);

  const [warningMessage, setWarningMessage] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [isMarching, setIsMarching] = useState<boolean>(false);
  const [bgScrollPx, setBgScrollPx] = useState<number>(0);
  const [showDanger, setShowDanger] = useState<boolean>(false);
  const [showStageClear, setShowStageClear] = useState<boolean>(false);
  const [menuOpen, setMenuOpen] = useState<boolean>(false);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const charSpriteRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const warningTimerRef = useRef<number | null>(null);

  const triggerPopup = (
    target: "enemy" | string,
    text: string,
    tone: "damage" | "heal"
  ) => {
    setFloatingPopup({ target, text, tone });
    window.setTimeout(() => {
      setFloatingPopup((prev) => (prev?.text === text ? null : prev));
    }, 650);
  };

  const showWarning = (msg: string) => {
    setWarningMessage(msg);
    if (warningTimerRef.current) {
      window.clearTimeout(warningTimerRef.current);
    }
    warningTimerRef.current = window.setTimeout(() => {
      setWarningMessage(null);
    }, 2800);
  };

  useEffect(() => {
    return () => {
      if (warningTimerRef.current) {
        window.clearTimeout(warningTimerRef.current);
      }
    };
  }, []);

  const selectedChar = useMemo(
    () => members.find((m) => m.character_id === selectedCharId) ?? null,
    [members, selectedCharId]
  );

  const isCommandScreenOpen = Boolean(
    selectedChar && focusPoint && !itemModalCharId && !isMarching
  );

  const aliveMembers = useMemo(
    () => members.filter((m) => m.current_hp > 0),
    [members]
  );

  const cameraTransform = useMemo(() => {
    if (!isCommandScreenOpen || !focusPoint) {
      return "translate3d(0%, 0%, 0) scale(1)";
    }
    const tx = (0.25 - ZOOM_SCALE * focusPoint.px) * 100;
    const ty = (0.52 - ZOOM_SCALE * focusPoint.py) * 100;
    return `translate3d(${tx}%, ${ty}%, 0) scale(${ZOOM_SCALE})`;
  }, [isCommandScreenOpen, focusPoint]);

  const formatActionLabel = (act?: PlannedAction): string => {
    if (!act) return "未決定";
    if (act.kind === "attack") return "通常攻撃";
    if (act.kind === "skill") return act.skillName;
    return act.itemName;
  };

  const handleSelectCharacter = (charId: string) => {
    if (isBusy || isMarching || itemModalCharId) return;
    const target = members.find((m) => m.character_id === charId);
    if (!target || target.current_hp <= 0) {
      showWarning("戦闘不能のキャラは行動できません。");
      return;
    }

    if (selectedCharId === charId) {
      setSelectedCharId(null);
      setFocusPoint(null);
      return;
    }

    const viewportEl = viewportRef.current;
    const spriteEl = charSpriteRefs.current[charId];
    if (viewportEl && spriteEl) {
      const vRect = viewportEl.getBoundingClientRect();
      const sRect = spriteEl.getBoundingClientRect();

      let screenCenterX = sRect.left + sRect.width / 2 - vRect.left;
      let screenCenterY = sRect.top + sRect.height / 2 - vRect.top;

      if (isCommandScreenOpen && focusPoint) {
        const curTxPx = (0.25 - ZOOM_SCALE * focusPoint.px) * vRect.width;
        const curTyPx = (0.52 - ZOOM_SCALE * focusPoint.py) * vRect.height;
        screenCenterX = (screenCenterX - curTxPx) / ZOOM_SCALE;
        screenCenterY = (screenCenterY - curTyPx) / ZOOM_SCALE;
      }

      setFocusPoint({
        px: screenCenterX / vRect.width,
        py: screenCenterY / vRect.height,
      });
    } else {
      const idx = members.findIndex((m) => m.character_id === charId);
      setFocusPoint({ px: 0.16 + Math.max(0, idx) * 0.08, py: 0.72 });
    }

    setSelectedCharId(charId);
  };

  const assignAction = (charId: string, action: PlannedAction) => {
    hasActedRef.current = true;
    setPlannedActions((prev) => ({ ...prev, [charId]: action }));
    setSelectedCharId(null);
    setFocusPoint(null);
    setWarningMessage(null);
  };

  const handleUseItemForChar = (
    actorCharId: string,
    item: BattleItemEntry,
    targetCharId: string
  ) => {
    if (item.quantity <= 0) {
      showWarning(`${item.name} の在庫がありません。`);
      return;
    }
    hasActedRef.current = true;
    setPlannedActions((prev) => ({
      ...prev,
      [actorCharId]: {
        kind: "item",
        itemId: item.item_id,
        itemName: item.name,
        targetCharacterId: targetCharId,
        healHp: item.heal_hp ?? 0,
        healMp: item.heal_mp ?? 0,
      },
    }));
    setItemModalCharId(null);
    setWarningMessage(null);
  };

  const handleStartTurn = async () => {
    if (isBusy || isMarching || showStageClear) return;

    const undecided = aliveMembers.filter((m) => !plannedActions[m.character_id]);
    if (undecided.length > 0) {
      showWarning(
        `行動が未決定のキャラがいます（${undecided.map((u) => u.name).join("、")}）`
      );
      return;
    }

    const plannedItemCount: Record<string, number> = {};
    for (const m of aliveMembers) {
      const act = plannedActions[m.character_id];
      if (act?.kind === "item") {
        plannedItemCount[act.itemId] = (plannedItemCount[act.itemId] ?? 0) + 1;
        const inv = inventory.find((i) => i.item_id === act.itemId);
        if (!inv || inv.quantity < plannedItemCount[act.itemId]) {
          showWarning(`「${act.itemName}」の使用数が所持数を超えています。`);
          return;
        }
        const target = members.find(
          (t) => t.character_id === act.targetCharacterId
        );
        if (!target || target.current_hp <= 0) {
          showWarning("アイテムの使用対象が無効です。選び直してください。");
          return;
        }
      }
    }

    hasActedRef.current = true;
    setIsBusy(true);
    setSelectedCharId(null);
    setFocusPoint(null);

    const nextMembers = members.map((m) => ({ ...m }));
    const nextEnemy: BattleEnemyInstance = { ...currentEnemy };
    const nextInventory = inventory.map((i) => ({ ...i }));
    const nextDamageMap = { ...damageMap };
    let inventoryConsumed = false;

    setPlannedActions({});

    for (const actor of nextMembers) {
      if (actor.current_hp <= 0) continue;
      const act = plannedActions[actor.character_id];
      if (!act) continue;

      if (act.kind === "item") {
        const invItem = nextInventory.find((i) => i.item_id === act.itemId);
        const targetChar = nextMembers.find(
          (t) => t.character_id === act.targetCharacterId
        );
        if (invItem && invItem.quantity > 0 && targetChar) {
          invItem.quantity -= 1;
          inventoryConsumed = true;
          setInventory([...nextInventory]);
          let healedAmount = 0;
          if (act.healHp) {
            const before = targetChar.current_hp;
            targetChar.current_hp = Math.min(
              targetChar.max_hp,
              targetChar.current_hp + act.healHp
            );
            healedAmount = targetChar.current_hp - before;
          }
          if (act.healMp) {
            targetChar.current_mp = Math.min(
              targetChar.max_mp,
              targetChar.current_mp + act.healMp
            );
          }
          setMembers([...nextMembers]);
          if (healedAmount > 0) {
            triggerPopup(targetChar.character_id, `+${healedAmount}`, "heal");
          }
          await wait(380);
        }
      } else if (act.kind === "attack" || act.kind === "skill") {
        if (nextEnemy.current_hp <= 0) break;

        setAttackingCharId(actor.character_id);
        if (act.kind === "skill") {
          setSkillEffectCharId(actor.character_id);
          actor.current_mp = Math.max(0, actor.current_mp - act.mpCost);
        }
        await wait(240);

        const rawPower =
          act.kind === "skill" ? actor.attack + act.power : actor.attack;
        const defFactor = act.kind === "skill" ? 0.35 : 0.4;
        const dmg = Math.max(1, rawPower - Math.floor(nextEnemy.defense * defFactor));

        nextEnemy.current_hp = Math.max(0, nextEnemy.current_hp - dmg);
        nextDamageMap[actor.character_id] =
          (nextDamageMap[actor.character_id] ?? 0) + dmg;

        setCurrentEnemy({ ...nextEnemy });
        setMembers([...nextMembers]);
        setDamageMap({ ...nextDamageMap });
        setEnemyHit(true);
        triggerPopup("enemy", `-${dmg}`, "damage");

        await wait(240);
        setEnemyHit(false);
        setAttackingCharId(null);
        setSkillEffectCharId(null);
        await wait(160);
      }

      if (nextEnemy.current_hp <= 0) break;
    }

    if (inventoryConsumed) {
      const updatedRecord: Record<string, number> = { ...player.inventory };
      for (const entry of nextInventory) {
        updatedRecord[entry.item_id] = entry.quantity;
      }
      savePlayer({
        ...player,
        inventory: updatedRecord,
      });
    }

    if (nextEnemy.current_hp <= 0) {
      setEnemyDefeated(true);
      await wait(650);

      if (battleIndex >= enemies.length - 1) {
        setShowStageClear(true);
        await wait(1400);

        const records: DamageRecord[] = nextMembers.map((m) => ({
          character_id: m.character_id,
          name: m.name,
          image_url: m.image_url,
          total_damage: nextDamageMap[m.character_id] ?? 0,
        }));

        const result = createStageClearResult(
          stage,
          stageIndex,
          records,
          gameData
        );
        setIsBusy(false);
        onStageClear(result);
        return;
      }

      const nextIdx = battleIndex + 1;
      const upcomingEnemy = { ...enemies[nextIdx] };

      setIsMarching(true);
      setBgScrollPx((prev) => prev - 540);

      await wait(1100);
      setIsMarching(false);

      if (upcomingEnemy.is_boss) {
        setShowDanger(true);
        await wait(1200);
        setShowDanger(false);
      }

      setBattleIndex(nextIdx);
      setCurrentEnemy(upcomingEnemy);
      setEnemyDefeated(false);
      setIsBusy(false);
      return;
    }

    await wait(260);
    const livingTargets = nextMembers.filter((m) => m.current_hp > 0);
    if (livingTargets.length > 0) {
      const target =
        livingTargets[Math.floor(Math.random() * livingTargets.length)];

      setEnemyAttacking(true);
      await wait(260);

      const enemyDmg = Math.max(
        1,
        nextEnemy.attack - Math.floor(target.defense * 0.5)
      );
      target.current_hp = Math.max(0, target.current_hp - enemyDmg);

      setMembers([...nextMembers]);
      setHitCharId(target.character_id);
      triggerPopup(target.character_id, `-${enemyDmg}`, "damage");

      await wait(260);
      setEnemyAttacking(false);
      setHitCharId(null);
      await wait(160);
    }

    if (nextMembers.every((m) => m.current_hp <= 0)) {
      await wait(650);
      showWarning("パーティが全滅しました。ステージ選択へ戻ります。");
      await wait(1000);
      setIsBusy(false);
      onRetreat();
      return;
    }

    setIsBusy(false);
  };

  const commandChoices = useMemo<CommandChoiceItem[]>(() => {
    if (!selectedChar) return [];
    const list: CommandChoiceItem[] = [
      {
        key: "attack",
        label: "攻撃",
        onClick: () =>
          assignAction(selectedChar.character_id, { kind: "attack" }),
      },
    ];

    const skills = selectedChar.skills ?? [];
    for (let i = 0; i < 4; i++) {
      const sk = skills[i];
      if (sk) {
        const noMp = selectedChar.current_mp < sk.mp_cost;
        list.push({
          key: sk.skill_id,
          label: sk.name,
          sub: `MP ${sk.mp_cost}`,
          disabled: noMp,
          onClick: () =>
            assignAction(selectedChar.character_id, {
              kind: "skill",
              skillId: sk.skill_id,
              skillName: sk.name,
              mpCost: sk.mp_cost,
              power: sk.power,
            }),
        });
      } else {
        list.push({
          key: `empty-skill-${i}`,
          label: `魔法${i + 1}`,
          sub: "未習得",
          disabled: true,
          onClick: () => {},
        });
      }
    }
    return list;
  }, [selectedChar]);

  const enemyHpPercent = Math.max(
    0,
    Math.min(100, (currentEnemy.current_hp / currentEnemy.max_hp) * 100)
  );

  return (
    <div
      ref={viewportRef}
      className="relative h-screen w-full overflow-hidden select-none bg-slate-950 text-white"
      onClick={() => {
        if (selectedCharId) {
          setSelectedCharId(null);
          setFocusPoint(null);
        }
      }}
    >
      <style jsx>{`
        @keyframes partyHop {
          0%,
          100% {
            transform: translateY(0px);
          }
          50% {
            transform: translateY(-18px);
          }
        }
        .animate-party-hop {
          animation: partyHop 0.3s ease-in-out infinite;
        }
        @keyframes blueAuraPulse {
          0%,
          100% {
            transform: scale(0.95);
            opacity: 0.85;
          }
          50% {
            transform: scale(1.22);
            opacity: 1;
          }
        }
        .animate-blue-aura {
          animation: blueAuraPulse 1.1s ease-in-out infinite;
        }
        @keyframes floatUpFade {
          0% {
            transform: translate(-50%, 0px) scale(0.9);
            opacity: 1;
          }
          100% {
            transform: translate(-50%, -36px) scale(1.1);
            opacity: 0;
          }
        }
        .animate-float-popup {
          animation: floatUpFade 0.65s ease-out forwards;
        }
      `}</style>

      {/* カメラレイヤー */}
      <div
        className="relative h-full w-full transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
        style={{
          transform: cameraTransform,
          transformOrigin: "0 0",
        }}
      >
        {/* 右方向にリピートして道がつながる背景 */}
        <div
          className="absolute inset-y-0 -left-[1200px] -right-[1200px] transition-transform duration-1000 ease-linear"
          style={{
            backgroundImage: "url('/img/background-battle.png')",
            backgroundRepeat: "repeat-x",
            backgroundPosition: "0px bottom",
            backgroundSize: "auto 100%",
            transform: `translate3d(${bgScrollPx}px, 0, 0)`,
            imageRendering: "pixelated",
          }}
        />

        {/* バトルフィールド（地面の道にしっかり立たせるため pb-10 sm:pb-12 まで下げる） */}
        <div className="relative z-10 h-full w-full flex items-end justify-between pl-6 sm:pl-14 pr-8 sm:pr-20 pb-10 sm:pb-12">
          {/* 左側：2段ジグザグ重ね配置（👦 👦 / 👦 👦） */}
          <div className="relative w-56 sm:w-64 h-36 sm:h-40 shrink-0">
            {members.map((member, idx) => {
              const offset = FORMATION_OFFSETS[idx] ?? {
                x: idx * 48,
                bottom: 0,
                z: 10 + idx,
              };
              const isSelected = selectedCharId === member.character_id;
              const isDead = member.current_hp <= 0;
              const isAttacking = attackingCharId === member.character_id;
              const isCasting = skillEffectCharId === member.character_id;
              const isHit = hitCharId === member.character_id;
              const planned = plannedActions[member.character_id];

              const charMotionTransform = isAttacking
                ? "translate3d(72px, -10px, 0) scale(1.12)"
                : isHit
                ? "translate3d(-16px, 0px, 0)"
                : "translate3d(0px, 0px, 0)";

              return (
                <div
                  key={member.character_id}
                  style={{
                    left: `${offset.x}px`,
                    bottom: `${offset.bottom}px`,
                    zIndex: isSelected || isAttacking ? 35 : offset.z,
                  }}
                  className={`absolute flex flex-col items-center ${
                    isMarching && !isDead ? "animate-party-hop" : ""
                  }`}
                >
                  {floatingPopup?.target === member.character_id && (
                    <span
                      className={`pointer-events-none absolute -top-5 left-1/2 z-50 text-base font-black animate-float-popup [text-shadow:0_2px_6px_rgba(0,0,0,1)] ${
                        floatingPopup.tone === "heal"
                          ? "text-emerald-300"
                          : "text-rose-400"
                      }`}
                    >
                      {floatingPopup.text}
                    </span>
                  )}

                  {/* 決定済み行動ラベル（キャラ頭上のすぐ近くに配置） */}
                  <div
                    className={`-mb-1 text-[10px] font-extrabold tracking-wide whitespace-nowrap transition-opacity duration-200 [text-shadow:0_2px_4px_rgba(0,0,0,1),0_0_8px_rgba(0,0,0,0.95)] ${
                      !isDead && !isCommandScreenOpen
                        ? "opacity-100"
                        : "opacity-0 pointer-events-none"
                    } ${planned ? "text-emerald-300" : "text-amber-200/85"}`}
                  >
                    {formatActionLabel(planned)}
                  </div>

                  <button
                    ref={(el) => {
                      charSpriteRefs.current[member.character_id] = el;
                    }}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelectCharacter(member.character_id);
                    }}
                    style={{ transform: charMotionTransform }}
                    className={`relative flex flex-col items-center justify-center transition-transform duration-200 ease-out cursor-pointer focus:outline-none ${
                      isDead ? "opacity-40 grayscale cursor-not-allowed" : ""
                    }`}
                  >
                    {isSelected && (
                      <span
                        className="pointer-events-none absolute -inset-3 rounded-full animate-blue-aura"
                        style={{
                          background:
                            "radial-gradient(circle, rgba(56,189,248,0.92) 0%, rgba(37,99,235,0.5) 48%, rgba(37,99,235,0) 75%)",
                          filter: "blur(5px)",
                        }}
                      />
                    )}
                    {isCasting && (
                      <span
                        className="pointer-events-none absolute -inset-4 rounded-full animate-ping"
                        style={{
                          background:
                            "radial-gradient(circle, rgba(125,211,252,0.9) 0%, rgba(56,189,248,0) 70%)",
                        }}
                      />
                    )}
                    <img
                      src={member.image_url}
                      alt={member.name}
                      style={{ imageRendering: "pixelated" }}
                      className={`relative z-10 w-20 h-20 sm:w-24 sm:h-24 object-contain transition-all ${
                        isHit
                          ? "brightness-200 saturate-200"
                          : isSelected
                          ? "drop-shadow-[0_0_10px_rgba(56,189,248,1)] drop-shadow-[0_0_20px_rgba(37,99,235,0.95)]"
                          : "drop-shadow-[0_8px_8px_rgba(0,0,0,0.85)]"
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>

          {/* 右側：敵（地面の道の上にしっかり接地） */}
          <div
            style={{
              transform: enemyAttacking
                ? "translate3d(-64px, -8px, 0) scale(1.1)"
                : enemyHit
                ? "translate3d(18px, 0px, 0)"
                : "translate3d(0px, 0px, 0)",
            }}
            className={`relative flex flex-col items-center mb-3 shrink-0 transition-all duration-300 ease-out ${
              enemyDefeated
                ? "opacity-0 scale-50 pointer-events-none"
                : "opacity-100 scale-100"
            }`}
          >
            {floatingPopup?.target === "enemy" && (
              <span className="pointer-events-none absolute -top-5 left-1/2 z-50 text-xl sm:text-2xl font-black text-amber-300 animate-float-popup [text-shadow:0_3px_8px_rgba(0,0,0,1),0_0_12px_rgba(220,38,38,0.9)]">
                {floatingPopup.text}
              </span>
            )}
            <img
              src={currentEnemy.image_url}
              alt={currentEnemy.name}
              style={{ imageRendering: "pixelated" }}
              className={`object-contain transition-all drop-shadow-[0_12px_14px_rgba(0,0,0,0.85)] ${
                enemyHit ? "brightness-200 saturate-200" : ""
              } ${
                currentEnemy.is_boss
                  ? "w-36 h-36 sm:w-44 sm:h-44"
                  : "w-28 h-28 sm:w-36 sm:h-36"
              }`}
            />
          </div>
        </div>
      </div>

      {/* 画面右半分のコマンド選択UI */}
      {isCommandScreenOpen && selectedChar && (
        <RightHalfCommandPanel choices={commandChoices} />
      )}

      {/* 固定UIレイヤー */}
      {!isCommandScreenOpen && (
        <>
          <div className="fixed top-4 left-4 z-30 flex items-baseline gap-1.5 px-3 py-1 rounded-lg bg-[#18120c]/80 border-2 border-[#d4a64a] shadow-lg">
            <span className="text-[11px] font-bold text-[#e7be62]">BATTLE</span>
            <span className="text-xl font-black text-[#fff3cf]">
              {battleIndex + 1}/{enemies.length}
            </span>
          </div>

          {!isMarching && !enemyDefeated && (
            <div className="fixed top-4 left-1/2 -translate-x-1/2 z-30 w-72 sm:w-96 px-2">
              <div className="flex items-center justify-between text-xs sm:text-sm font-black mb-1 [text-shadow:0_2px_4px_rgba(0,0,0,1),0_0_10px_rgba(0,0,0,0.95)]">
                <span className="text-[#fff1c9] truncate">
                  {currentEnemy.is_boss ? "★ BOSS " : ""}
                  {currentEnemy.name}
                </span>
                <span className="text-white tabular-nums shrink-0 ml-2">
                  {currentEnemy.current_hp} / {currentEnemy.max_hp}
                </span>
              </div>
              <div className="w-full h-3 rounded-full bg-black/55 overflow-hidden shadow-[0_3px_10px_rgba(0,0,0,0.95)]">
                <div
                  className="h-full bg-gradient-to-r from-rose-600 via-red-500 to-amber-400 transition-all duration-300"
                  style={{ width: `${enemyHpPercent}%` }}
                />
              </div>
            </div>
          )}

          <div
            className="fixed top-4 right-4 z-40"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="メニュー"
              className="w-11 h-11 rounded-lg bg-[#18120c]/85 hover:bg-[#2a1f14] border-2 border-[#d4a64a] flex flex-col items-center justify-center gap-1.5 shadow-lg cursor-pointer"
            >
              <span className="w-5 h-0.5 bg-[#f7e7c1]" />
              <span className="w-5 h-0.5 bg-[#f7e7c1]" />
              <span className="w-5 h-0.5 bg-[#f7e7c1]" />
            </button>

            {menuOpen && (
              <div className="mt-2 w-48 rounded-xl bg-[#18120c]/95 border-2 border-[#d4a64a] p-2 shadow-2xl flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onRetreat();
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg bg-rose-950/70 hover:bg-rose-900/80 border border-rose-500/50 text-rose-200 text-sm font-bold cursor-pointer"
                >
                  撤退してステージ選択へ
                </button>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  className="w-full text-left px-3 py-2 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-sm cursor-pointer"
                >
                  閉じる
                </button>
              </div>
            )}
          </div>

          {/* 画面下部：スリムな1重ステータスボックス ＋「アイテム」「行動」ボタン */}
          <div
            className="fixed bottom-2.5 inset-x-3 sm:inset-x-5 z-30 flex items-end justify-between gap-2.5 pointer-events-none"
            onClick={(e) => e.stopPropagation()}
          >
            {/* 味方ステータスボックス（二重枠なし・スリム横1行バー） */}
            <div className="pointer-events-auto flex-1 max-w-2xl rounded-lg bg-[#18120c]/88 border-2 border-[#d4a64a] py-1 shadow-[0_6px_16px_rgba(0,0,0,0.9)]">
              <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#d4a64a]/30">
                {members.map((member) => {
                  const isDead = member.current_hp <= 0;
                  const planned = plannedActions[member.character_id];
                  const hpPct = Math.max(
                    0,
                    Math.min(100, (member.current_hp / member.max_hp) * 100)
                  );
                  const mpPct = Math.max(
                    0,
                    Math.min(100, (member.current_mp / member.max_mp) * 100)
                  );

                  return (
                    <button
                      key={member.character_id}
                      type="button"
                      disabled={isDead || isBusy || isMarching}
                      onClick={() => handleSelectCharacter(member.character_id)}
                      className={`text-left px-2.5 py-0.5 transition-colors cursor-pointer ${
                        isDead
                          ? "opacity-40 cursor-not-allowed"
                          : "hover:bg-white/5"
                      }`}
                    >
                      {/* 1行目：名前と行動済/未 */}
                      <div className="flex items-center justify-between gap-1 mb-0.5">
                        <span className="text-[11px] font-black text-[#fff1c9] truncate leading-tight">
                          {member.name}
                        </span>
                        <span
                          className={`text-[9px] font-extrabold shrink-0 leading-none ${
                            planned ? "text-emerald-300" : "text-amber-200/70"
                          }`}
                        >
                          {planned ? "済" : "未"}
                        </span>
                      </div>

                      {/* 2行目：HP（ラベル＋細バー＋現在値） */}
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <span className="text-[9px] font-bold text-emerald-300 leading-none w-3.5 shrink-0">
                          HP
                        </span>
                        <div className="flex-1 h-1 rounded-full bg-black/75 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-emerald-500 to-lime-400 transition-all duration-300"
                            style={{ width: `${hpPct}%` }}
                          />
                        </div>
                        <span className="text-[9px] font-bold text-emerald-100 tabular-nums leading-none shrink-0">
                          {member.current_hp}
                        </span>
                      </div>

                      {/* 3行目：MP（ラベル＋細バー＋現在値） */}
                      <div className="flex items-center gap-1.5">
                        <span className="text-[9px] font-bold text-sky-300 leading-none w-3.5 shrink-0">
                          MP
                        </span>
                        <div className="flex-1 h-1 rounded-full bg-black/75 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-sky-500 to-cyan-300 transition-all duration-300"
                            style={{ width: `${mpPct}%` }}
                          />
                        </div>
                        <span className="text-[9px] font-bold text-sky-100 tabular-nums leading-none shrink-0">
                          {member.current_mp}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 「アイテム」「行動」ボタン */}
            <div className="pointer-events-auto flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={isBusy || isMarching}
                onClick={() => {
                  const defaultActor = aliveMembers[0]?.character_id ?? null;
                  if (!defaultActor) return;
                  setItemModalCharId(defaultActor);
                }}
                className="px-4 sm:px-5 py-2.5 rounded-lg bg-gradient-to-b from-[#2c3b57] to-[#192336] hover:from-[#394d70] hover:to-[#222f47] border-2 border-sky-400/80 text-sky-100 text-sm font-extrabold shadow-[0_6px_16px_rgba(0,0,0,0.85)] cursor-pointer disabled:opacity-50"
              >
                アイテム
              </button>

              <button
                type="button"
                disabled={isBusy || isMarching}
                onClick={handleStartTurn}
                className="px-6 sm:px-7 py-2.5 rounded-lg bg-gradient-to-b from-[#f5c85c] via-[#df9e28] to-[#b57310] hover:from-[#ffe082] hover:via-[#eba934] hover:to-[#c88216] border-2 border-[#ffe396] text-[#1d1206] text-sm font-black tracking-wider shadow-[0_6px_16px_rgba(0,0,0,0.85)] cursor-pointer disabled:opacity-50"
              >
                行動
              </button>
            </div>
          </div>
        </>
      )}

      {warningMessage && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-xl bg-rose-950/95 border-2 border-rose-400 text-rose-100 text-sm font-bold shadow-2xl">
          ⚠ {warningMessage}
        </div>
      )}

      {itemModalCharId && (
        <div
          className="fixed inset-0 z-40 bg-black/65 flex items-center justify-center p-4"
          onClick={() => setItemModalCharId(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#1e150e] border-2 border-[#d4a64a] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-extrabold text-[#ffe6a8]">
                アイテム使用（使用キャラ選択可）
              </h2>
              <button
                type="button"
                onClick={() => setItemModalCharId(null)}
                className="text-xs px-2.5 py-1 rounded bg-slate-800 text-slate-300 hover:bg-slate-700 cursor-pointer"
              >
                閉じる
              </button>
            </div>

            <div className="mb-3">
              <p className="text-xs text-slate-400 mb-1.5">使うキャラ:</p>
              <div className="flex gap-2 flex-wrap">
                {aliveMembers.map((m) => (
                  <button
                    key={m.character_id}
                    type="button"
                    onClick={() => setItemModalCharId(m.character_id)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                      itemModalCharId === m.character_id
                        ? "bg-amber-500/25 border-amber-400 text-amber-200"
                        : "bg-slate-900 border-slate-700 text-slate-300"
                    }`}
                  >
                    {m.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2 max-h-60 overflow-y-auto">
              {inventory.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-4">
                  使用できるアイテムがありません
                </p>
              ) : (
                inventory.map((item) => {
                  const target =
                    members.find((m) => m.character_id === itemModalCharId) ??
                    aliveMembers[0];
                  return (
                    <div
                      key={item.item_id}
                      className="flex items-center justify-between rounded-xl bg-slate-900/90 border border-slate-700 px-3.5 py-2.5"
                    >
                      <div>
                        <p className="text-sm font-bold text-white">
                          {item.name}{" "}
                          <span className="text-xs text-amber-300">
                            ×{item.quantity}
                          </span>
                        </p>
                        <p className="text-xs text-slate-400">
                          {item.heal_hp ? `HP +${item.heal_hp} ` : ""}
                          {item.heal_mp ? `MP +${item.heal_mp}` : ""}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={item.quantity <= 0 || !target}
                        onClick={() =>
                          target &&
                          handleUseItemForChar(
                            itemModalCharId,
                            item,
                            target.character_id
                          )
                        }
                        className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 text-xs font-bold text-white cursor-pointer disabled:cursor-not-allowed"
                      >
                        {target ? `${target.name}に使う` : "使用不可"}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {showDanger && (
        <div className="fixed inset-0 z-50 bg-red-950/75 flex flex-col items-center justify-center pointer-events-none">
          <div className="w-full py-5 bg-red-600/90 border-y-4 border-amber-300 text-center shadow-2xl">
            <p className="text-3xl sm:text-5xl font-black tracking-[0.25em] text-amber-200 drop-shadow-[0_4px_12px_rgba(0,0,0,0.9)] animate-pulse">
              DANGER DANGER DANGER
            </p>
            <p className="mt-1 text-sm sm:text-base font-bold text-white">
              ボスが接近中！
            </p>
          </div>
        </div>
      )}

      {showStageClear && (
        <div className="fixed inset-0 z-50 bg-black/75 flex flex-col items-center justify-center pointer-events-none">
          <p className="text-4xl sm:text-6xl font-black tracking-widest text-amber-300 drop-shadow-[0_6px_20px_rgba(251,191,36,0.65)]">
            STAGE CLEAR
          </p>
          <p className="mt-2 text-base font-bold text-amber-100">
            {stage.stage_id} {stage.name} 制覇！
          </p>
        </div>
      )}
    </div>
  );
}