import { tiles, config } from "./data.ts";
import { legal, redeemCost } from "./engine.ts";
import type { State, Action } from "./shared.ts";

type Move = { actor: string; action: Action; index?: number };

// Only use public state. Rolls and cards stay inside the game engine.
export function botMove(g: State): Move | undefined {
  if (g.phase === "lobby" || g.phase === "finished") return;
  const bots = g.players.filter((p) => p.bot && p.rank === null);
  if (g.trade) {
    const { to, give, take, cash } = g.trade;
    if (!bots.some((p) => p.id === to)) return;
    const value = (i?: number) => (i === undefined ? 0 : (tiles[i].price ?? 0));
    const fair = cash + value(give) >= value(take);
    return {
      actor: to,
      action: fair && legal(g, to, "accept") ? "accept" : "decline",
    };
  }
  const p = bots.find((b) => b.id === g.turn);
  if (!p) return;
  const actor = p.id;
  const can = (action: Action, index?: number) =>
    legal(g, actor, action, index);
  switch (g.phase) {
    case "roll":
      if (can("useCard")) return { actor, action: "useCard" };
      if (can("bail") && p.cash >= config.bail + 200)
        return { actor, action: "bail" };
      return { actor, action: "roll" };
    case "buy":
      return {
        actor,
        action:
          can("buy") && p.cash >= tiles[p.pos].price! + 100 ? "buy" : "skip",
      };
    case "debt":
      if (can("pay")) return { actor, action: "pay" };
      for (const action of ["sell", "mortgage"] as const) {
        const t = tiles.find((t) => can(action, t.id));
        if (t) return { actor, action, index: t.id };
      }
      return;
    case "end":
      for (const action of ["redeem", "build"] as const) {
        const t = tiles.find(
          (t) =>
            can(action, t.id) &&
            p.cash >= 200 + (action === "redeem" ? redeemCost(t) : t.build!),
        );
        if (t) return { actor, action, index: t.id };
      }
      return { actor, action: "end" };
  }
}
