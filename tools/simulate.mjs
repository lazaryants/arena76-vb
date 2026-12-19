import { exhibition, step } from "../backend/match.mjs";

const count = Number(process.argv[2] ?? 500);
if (!Number.isSafeInteger(count) || count < 1)
  throw new Error("Укажите целое положительное число розыгрышей");

const results = [];
const levels = ["Детский", "Любитель", "Опытный", "Профи"];
for (const blocks of [false, true]) {
  for (const [tier, level] of levels.entries()) {
    let played = 0, holds = 0, winsA = 0, ticks = 0;
    while (played < count) {
      const m = exhibition(!tier, Math.max(0, tier - 1), blocks);
      while (m.phase !== "over" && played < count) {
        const before = m.stats.rallies;
        step(m, 1 / 120);
        ticks++;
        m.events.length = 0;
        if (m.stats.rallies !== before) {
          if (m.scene.team === 0) winsA++;
          played++;
        }
      }
      holds += m.stats.holds;
    }
    results.push({
      Уровень: level,
      Блок: blocks ? "да" : "нет",
      Розыгрыши: played,
      "На подаче, %": (100 * holds / played).toFixed(1),
      "Пара А, %": (100 * winsA / played).toFixed(1),
      "Секунд с паузами": (ticks / 120 / played).toFixed(1),
    });
  }
}
console.table(results);
