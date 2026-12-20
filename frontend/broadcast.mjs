// Store completed sets before the engine resets its running score.
export function broadcastScore(m, results) {
  const completed = m.sets[0] + m.sets[1];
  if (m.scene?.setWon) results[completed - 1] = m.scene.score.slice();
  const finished = m.phase === "over" || m.scene?.setWon;
  const number = completed + (finished ? 0 : 1);
  return {
    number,
    target: m.single || (number === 3 ? 15 : 21),
    points: finished ? results[completed - 1] ?? m.score : m.score,
    serving: finished ? -1 : m.server % 2,
  };
}

export function tvOptions(query) {
  const params = new URLSearchParams(query);
  const single = ["11", "15", "21"].includes(params.get("to")) ? Number(params.get("to")) : 0;
  return {
    single,
    request: "watch-pro-blocks" + (single ? "-one" + single : ""),
    auto: params.get("auto") === "1",
    voice: params.get("voice") !== "0",
  };
}
