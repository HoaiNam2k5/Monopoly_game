import type { Cue } from "./audio";
import { maxTravelMs, type State } from "./shared";
import { pawnReaction } from "./pawnReaction";

// Derive cues from accepted moves, including those made by remote players.
export function gameCues(
  prev: State,
  g: State,
  me: string,
  stepSeconds: number,
) {
  const cues: { cue: Cue; at: number }[] = [];
  const add = (cue: Cue, at = 0) => cues.push({ cue, at });
  if (
    prev.code !== g.code ||
    g.version <= prev.version ||
    prev.phase === "finished" ||
    prev.phase === "lobby"
  )
    return cues;
  // Results replace the board immediately, including on a decisive roll.
  if (g.phase === "finished") {
    const winner = g.players.find((p) => p.rank === 1);
    add(winner?.id === me ? "win" : "broke");
    return cues;
  }
  const moving = g.move && g.move.seq !== prev.move?.seq ? g.move : null;
  let landing = 0;
  if (moving) {
    add("dice");
    const count = moving.path.length;
    const step = Math.min(stepSeconds, maxTravelMs / 1000 / Math.max(1, count));
    landing = Math.max(0.29, step * count);
    const jailed = g.players.find((p) => p.id === moving.id)?.jail === 0;
    if (step)
      for (let i = 0; i < count - (jailed ? 1 : 0); i++)
        add("step", (i + 0.8) * step);
  }
  if (g.card && g.card.seq !== prev.card?.seq) {
    add("card", landing);
    landing += 0.18;
  }
  const eliminated = g.players.find(
    (p) =>
      p.rank &&
      p.rank > 1 &&
      prev.players.some((q) => q.id === p.id && q.rank === null),
  );
  if (eliminated) {
    add("broke", landing);
    return cues;
  }
  if (
    Object.entries(g.properties).some(
      ([i, p]) => p.level > (prev.properties[+i]?.level ?? 0),
    )
  ) {
    add("build", landing);
    return cues;
  }
  const reactions = g.players.map((p) => ({
    id: p.id,
    kind: pawnReaction(prev, g, p),
  }));
  if (reactions.some((r) => r.kind === "cheer")) add("buy", landing);
  else {
    // For rent, the recipient hears coins and the payer hears a wail.
    const kind =
      reactions.find((r) => r.id === me)?.kind ??
      reactions.find((r) => r.kind === "cry")?.kind ??
      reactions.find((r) => r.kind)?.kind;
    if (kind === "gain" || kind === "cry") add(kind, landing);
  }
  return cues;
}
