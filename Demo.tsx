import { boardShapes, type BoardShape } from "./shared";
import { assetBase } from "./assetBase";
import { sound, effect } from "./audio";
import { config } from "./data";
import type { PreviewReaction } from "./pawnReaction";
import { useState } from "react";
import Board from "./Board";
import { WorldPicker, worlds } from "./World";
import { cards, tiles } from "./data";
import type { State, Action } from "./shared";
const initial: State = {
  code: "DEMO",
  host: "0",
  version: 0,
  turn: "0",
  deadline: 45000,
  dice: [4, 2],
  phase: "roll",
  doubles: 0,
  move: null,
  card: null,
  debt: null,
  log: ["Demo giao diện · Không ghi vào ván thật."],
  players: ["Mơ", "Tuấn", "Bắp", "Mi"].map((name, i) => ({
    name,
    id: String(i),
    cash: 1500,
    rank: null,
    online: true,
    offlineAt: null,
    ready: true,
    color: i,
    piece: i,
    look: { gender: "default", outfit: 0, house: 0, dice: 0, ship: i },
    jail: null,
    pos: [0, 12, 23, 34][i],
  })),
  properties: {
    3: { owner: "0", level: 1, mortgaged: false },
    16: { owner: "1", level: 2, mortgaged: false },
    27: { owner: "2", level: 3, mortgaged: false },
  },
};
for (const [key, prop] of Object.entries(initial.properties)) {
  for (const tile of tiles.filter((t) => t.group === tiles[+key].group))
    initial.properties[tile.id] ??= { ...prop, level: 0 };
}
export default function Demo() {
  const [shape, setShape] = useState<BoardShape>("diamond");
  const [preview, show] = useState<PreviewReaction>();
  const [g, set] = useState(initial),
    [world, change] = useState(worlds[0]);
  function perform(
    action: Action | "arrest" | "group" | "house" | "chance" | "luck",
    index = 3,
  ) {
    const next = structuredClone(g),
      p = next.players[+g.turn];
    next.version++;
    next.card = null;
    if (action === "arrest") {
      p.jail = 0;
      p.freeCards = 1;
      p.pos = config.jail;
      next.move = { seq: next.version, id: p.id, path: [config.jail] };
      next.phase = "end";
    } else if (action === "bail" || action === "useCard") {
      if (action === "bail") p.cash -= 50;
      else p.freeCards = 0;
      p.jail = null;
    } else if (action === "roll") {
      p.jail = null;
      const dice = [
        1 + Math.floor(Math.random() * 6),
        1 + Math.floor(Math.random() * 6),
      ];
      const path = Array.from(
        { length: dice[0] + dice[1] },
        (_, i) => (p.pos + i + 1) % 40,
      );
      next.dice = dice;
      next.move = { seq: next.version, id: p.id, path };
      p.pos = path.at(-1)!;
      next.buildAt = p.pos;
      next.log.push(p.name + " đến " + tiles[p.pos].name);
      next.phase = "end";
    } else if (action === "end") {
      next.phase = "roll";
      next.turn = String((+g.turn + 1) % 4);
    } else if (action === "group") {
      next.players.forEach((q) => {
        q.pos = 0;
        q.jail = null;
      });
      next.move = null;
      next.phase = "roll";
    } else if (action === "house") {
      const level = (g.properties[3]?.level ?? 0) + 1;
      if (level > 5) next.properties[3].level = 0;
      else next.properties[3] = { owner: "0", level, mortgaged: false };
    } else if (action === "chance" || action === "luck") {
      const list = cards.filter((c) => c.deck === action);
      const value = list[Math.floor(Math.random() * list.length)];
      next.card = { seq: next.version, drawnBy: p.name, value };
      next.log.push("Rút thử · " + value.title);
    } else if (action === "sell" || action === "build") {
      if (action === "build") delete next.buildAt;
      next.properties[index].level += action === "sell" ? -1 : 1;
    } else if (action === "mortgage" || action === "redeem") {
      next.properties[index].mortgaged = action === "mortgage";
    }
    set(next);
  }
  return (
    <div
      className="playing playground"
      style={
        {
          "--landscape":
            'url("' + assetBase + "/vistas/" + world.id + '.webp")',
        } as React.CSSProperties
      }
      onClick={(e) => {
        if ((e.target as Element).closest("button")) sound();
      }}
    >
      <header className="top">
        <a href="/" className="brand">
          ← Còn Thở Còn Gỡ
        </a>
        <select
          aria-label="Kiểu bàn"
          value={shape}
          onChange={(e) => setShape(e.target.value as BoardShape)}
        >
          {Object.entries(boardShapes).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <WorldPicker playing world={world} onChange={change} />
      </header>
      <Board
        preview={preview}
        g={{ ...g, shape }}
        theme={world.id}
        me={g.turn}
        send={perform}
        now={0}
        demo={
          <section className="demo-actions">
            <b>Demo giao diện</b>
            <small>Chỉ thử hình ảnh · Đồng hồ tạm dừng</small>
            <div>
              <button
                className="preview-pose"
                onClick={() => {
                  effect("buy");
                  show({ id: g.turn, kind: "cheer" });
                }}
              >
                Mừng mua đất
              </button>
              <button
                className="preview-pose"
                onClick={() => {
                  effect("cry");
                  show({ id: g.turn, kind: "cry" });
                }}
              >
                Khóc mất tiền
              </button>
              <button onClick={() => perform("arrest")}>Bị bắt</button>
              <button onClick={() => perform("group")}>Cùng ô</button>
              <button onClick={() => perform("house")}>Đổi nhà ô 03</button>
              <button onClick={() => perform("chance")}>Cơ Hội</button>
              <button onClick={() => perform("luck")}>Khí Vận</button>
            </div>
          </section>
        }
      />
    </div>
  );
}
