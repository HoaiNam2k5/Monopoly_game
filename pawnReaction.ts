import { config } from "./data";
import type { State, Player } from "./shared";
export type Reaction = "cheer" | "cry" | "gain";
export type PreviewReaction = { id: string; kind: "cheer" | "cry" };

// Compare snapshots rather than log strings. A roll may include both salary and rent.
export function pawnReaction(
  prev: State,
  next: State,
  p: Player,
): Reaction | null {
  const was = prev.players.find((other) => other.id === p.id);
  if (!was || prev.code !== next.code || next.version <= prev.version)
    return null;
  const delta = p.cash - was.cash;
  if (
    (delta < 0 || prev.trade) &&
    Object.entries(next.properties).some(
      ([i, property]) =>
        property.owner === p.id && prev.properties[+i]?.owner !== p.id,
    )
  )
    return "cheer";
  const move = next.move;
  const earned =
    move && move.id === p.id && move.seq !== prev.move?.seq
      ? move.path.filter((i) => i === 0).length * config.salary
      : 0;
  if (delta < earned) return "cry";
  return delta > 0 ? "gain" : null;
}
