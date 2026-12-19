import { fromVnd, vnd } from "./currency";
import { botMove } from "./bot";
import test from "node:test";
import assert from "node:assert/strict";
import { cards, config, tiles } from "./data";
import { act, start, expire, forfeit, worth, rent } from "./engine";
import type { Game, Action } from "./shared";

function game() {
  const g = {
    phase: "lobby",
    version: 0,
    players: ["a", "b", "c", "d"].map((id, i) => ({
      id,
      name: id,
      ready: true,
      piece: i,
      online: true,
    })),
  } as Game;
  start(g, 0);
  return g;
}
function cmd(g: Game, action: Action, index?: number, id = g.turn) {
  act(g, id, { action, index, id: "x", version: g.version }, 1);
  g.version++;
}
function dice(g: Game, x: number, y: number) {
  const values = [x - 1, y - 1];
  const random = crypto.getRandomValues;
  crypto.getRandomValues = ((a: Uint32Array) => {
    if (!values.length) return random.call(crypto, a);
    a[0] = values.shift()!;
    return a;
  }) as typeof random;
  try {
    cmd(g, "roll");
  } finally {
    crypto.getRandomValues = random;
  }
}
function revisit(g: Game, index: number) {
  g.phase = "roll";
  g.players.find((p) => p.id === g.turn)!.pos = (index + 37) % 40;
  dice(g, 1, 2);
}
function own(g: Game, index: number, owner = g.turn, level = 0) {
  g.properties[index] = { owner, level, mortgaged: false };
}
function top(g: Game, id: string) {
  const c = cards.find((x) => x.id === id)!;
  const draw = g.decks[c.deck].draw;
  draw.push(
    ...draw.splice(
      draw.findIndex((x) => x.id === id),
      1,
    ),
  );
}
test("40 ô hợp lệ, 8 nhóm, hai bộ độc lập và cân đối", () => {
  assert.equal(tiles.length, 40);
  const counts: Record<string, number> = {};
  const names = new Set<string>();
  tiles.forEach((t, i) => {
    assert.equal(t.id, i);
    counts[t.kind] = (counts[t.kind] ?? 0) + 1;
    if (t.kind === "tax") assert.ok(t.tax! > 0);
    if (["rail", "land", "utility"].includes(t.kind)) {
      assert.ok(t.price! > 0);
      assert.equal(t.price! / 2, t.mortgage);
      assert.ok(t.rent!.every((v, j, a) => v > 0 && (!j || v > a[j - 1])));
      names.add(t.name);
    }
    if (t.kind === "land") {
      assert.equal(t.rent!.length, 6);
      assert.ok(t.build! > 0);
    }
  });
  assert.equal(names.size, 28);
  assert.deepEqual(counts, {
    land: 22,
    rail: 4,
    utility: 2,
    chance: 3,
    luck: 3,
    tax: 2,
    start: 1,
    jail: 1,
    visit: 1,
    park: 1,
  });
  assert.deepEqual(
    Array.from(
      { length: 8 },
      (_, n) => tiles.filter((t) => t.group === n).length,
    ),
    [2, 3, 3, 3, 3, 3, 3, 2],
  );
  assert.equal(new Set(cards.map((c) => c.id)).size, cards.length);
  for (const deck of ["chance", "luck"]) {
    const pool = cards.filter((c) => c.deck === deck);
    assert.ok(pool.length >= 12);
    const values = pool.map((c) =>
      c.effect.kind === "money"
        ? c.effect.amount
        : c.effect.kind === "start"
          ? 200
          : 0,
    );
    assert.ok(values.some((v) => v < 0) && values.some((v) => v > 0));
    assert.ok(Math.abs(values.reduce((a, b) => a + b) / pool.length) < 20);
    assert.ok(pool.every((c) => c.id && c.title && c.text));
  }
});
test("qua và dừng ở mốc mỗi lần chỉ +200; mua đúng giá, từ chối sai lượt và thiếu tiền", () => {
  for (const pos of [37, 38]) {
    const g = game(),
      [p, q] = g.players;
    p.pos = pos;
    assert.throws(() => cmd(g, "roll", undefined, q.id));
    dice(g, 1, 2);
    assert.equal(p.cash, 1700);
    if (pos === 38) {
      assert.deepEqual(g.move?.path, [39, 0, 1]);
      cmd(g, "buy");
      assert.equal(p.cash, 1640);
      assert.equal(g.properties[1].owner, p.id);
      assert.throws(() => cmd(g, "buy"));
      assert.equal(worth(g, p.id), 1700);
    }
  }
  const g = game();
  g.players[0].cash = 10;
  dice(g, 1, 2);
  assert.throws(() => cmd(g, "buy"));
  cmd(g, "skip");
  assert.equal(g.phase, "roll");
  assert.equal(g.turn, g.players[1].id);
});
test("Bỏ qua xây, không xây từ xa và không xây khi thiếu tiền", () => {
  const g = game();
  own(g, 3);
  own(g, 1);
  revisit(g, 3);
  assert.throws(() => cmd(g, "build", 1));
  cmd(g, "end");
  assert.equal(g.buildAt, undefined);
  assert.equal(g.properties[3].level, 0);
  own(g, 3);
  revisit(g, 3);
  g.players.find((p) => p.id === g.turn)!.cash = tiles[3].build! - 1;
  assert.throws(() => cmd(g, "build", 3));
});
test("xây bán từng ô, thế chấp và chuộc, tiền thuê theo loại", () => {
  const g = game(),
    p = g.players[0];
  own(g, 1);
  assert.throws(() => cmd(g, "build", 1));
  revisit(g, 1);
  cmd(g, "build", 1);
  assert.equal(rent(g, tiles[1]), 45);
  assert.throws(() => cmd(g, "build", 1));
  assert.throws(() => cmd(g, "mortgage", 1));
  own(g, 3);
  revisit(g, 3);
  cmd(g, "build", 3);
  revisit(g, 3);
  cmd(g, "build", 3);
  cmd(g, "sell", 3);
  cmd(g, "sell", 1);
  cmd(g, "sell", 3);
  assert.equal(p.cash, 1425 + config.salary);
  cmd(g, "mortgage", 1);
  assert.equal(p.cash, 1455 + config.salary);
  assert.equal(rent(g, tiles[1]), 0);
  assert.throws(() => cmd(g, "build", 3));
  cmd(g, "redeem", 1);
  assert.equal(p.cash, 1422 + config.salary);
  own(g, 5);
  own(g, 15);
  own(g, 12);
  g.dice = [4, 5];
  assert.equal(rent(g, tiles[5]), 50);
  assert.equal(rent(g, tiles[12]), 36);
  own(g, 28);
  assert.equal(rent(g, tiles[12]), 90);
  assert.throws(() => cmd(g, "build", 5));
});
test("đôi ba lần vào tù, trượt ba lần được thả, thăm tù không giam", () => {
  const g = game(),
    p = g.players[0];
  dice(g, 3, 3);
  cmd(g, "skip");
  assert.equal(g.phase, "roll");
  assert.equal(g.turn, p.id);
  dice(g, 2, 2);
  assert.equal(p.jail, null);
  cmd(g, "end");
  p.pos = 39;
  dice(g, 1, 1);
  assert.equal(p.pos, 10);
  assert.equal(p.jail, 0);
  assert.equal(g.doubles, 0);
  assert.equal(p.cash, 1500);
  for (const expected of [1, 2, null]) {
    g.phase = "roll";
    dice(g, 1, 2);
    assert.equal(p.jail, expected);
    assert.equal(p.pos, 10);
  }
  g.phase = "roll";
  p.jail = 1;
  dice(g, 1, 1);
  assert.equal(p.pos, 12);
  assert.equal(p.jail, null);
  assert.equal(g.doubles, 0);
});
test("nợ chỉ cho thanh lý, trả tiền thuê và tự xử lý khi hết giờ", () => {
  for (const auto of [false, true]) {
    const g = game(),
      [p, q] = g.players;
    own(g, 3, q.id);
    own(g, 1);
    own(g, 5);
    p.cash = 0;
    dice(g, 1, 2);
    assert.equal(g.phase, "debt");
    assert.throws(() => cmd(g, "end"));
    assert.throws(() => cmd(g, "pay"));
    if (auto) expire(g, 45000);
    else {
      cmd(g, "mortgage", 1);
      assert.throws(() => cmd(g, "redeem", 1));
      cmd(g, "pay");
      cmd(g, "end");
    }
    assert.equal(g.turn, q.id);
    assert.equal(p.cash, 12);
    assert.equal(q.cash, 1518);
    assert.equal(g.properties[5].mortgaged, false);
    assert.equal(g.properties[1].mortgaged, true);
  }
});
test("phá sản chuyển thế chấp cho chủ nợ, thứ hạng đúng", () => {
  const g = game(),
    [p, q, r, s] = g.players;
  own(g, 39, q.id);
  own(g, 1);
  p.cash = 5;
  p.pos = 36;
  dice(g, 1, 2);
  assert.equal(p.rank, 4);
  assert.equal(q.cash, 1535);
  assert.equal(g.properties[1].owner, q.id);
  assert.ok(g.properties[1].mortgaged);
  assert.equal(g.turn, q.id);
  forfeit(g, s.id, 10);
  forfeit(g, r.id, 11);
  assert.equal(g.phase, "finished");
  assert.deepEqual(
    g.players.map((x) => x.rank),
    [4, 1, 2, 3],
  );
});
test("thuế gây phá sản trả tài sản về ngân hàng", () => {
  const g = game(),
    p = g.players[0];
  own(g, 1);
  p.cash = 1;
  dice(g, 1, 3);
  assert.equal(p.rank, 4);
  assert.deepEqual(g.properties, {});
});
test("rút hết từng bộ, không lặp, xáo lại đúng bộ", () => {
  for (const name of ["chance", "luck"] as const) {
    const g = game(),
      p = g.players[0],
      d = g.decks[name];
    const ids = new Set<string>();
    function draw() {
      p.cash = 1500;
      p.pos = name === "chance" ? 4 : 14;
      p.jail = null;
      g.phase = "roll";
      dice(g, 1, 2);
      assert.equal(g.card!.value.deck, name);
      assert.equal(g.card!.drawnBy, p.name);
      ids.add(g.card!.value.id);
    }
    const n = d.draw.length;
    for (let i = 0; i < n; i++) draw();
    assert.equal(ids.size, n);
    const held = name === "chance" ? 1 : 0;
    assert.equal(d.discard.length, n - held);
    draw();
    assert.equal(d.draw.length, n - held - 1);
    assert.equal(d.discard.length, 1);
    assert.equal(
      g.decks[name === "luck" ? "chance" : "luck"].discard.length,
      0,
    );
  }
});
test("thẻ đến mốc, tiến, vào tù và gây nợ", () => {
  for (const id of ["c06", "k05", "k06", "k02"]) {
    const g = game(),
      p = g.players[0];
    p.pos = id === "c06" ? 33 : 39;
    if (id === "k02") {
      p.cash = 10;
      own(g, 39);
    }
    top(g, id);
    dice(g, 1, 2);
    if (id === "c06") {
      assert.equal(p.pos, 0);
      assert.equal(p.cash, 1700);
    }
    if (id === "k05") {
      assert.equal(p.pos, 5);
      assert.equal(g.phase, "buy");
    }
    if (id === "k06") {
      assert.equal(p.jail, 0);
      assert.equal(p.cash, 1700);
    }
    if (id === "k02") {
      assert.equal(p.cash, 110);
      const h = game();
      h.players[0].pos = 14;
      h.players[0].cash = 10;
      own(h, 39);
      top(h, id);
      dice(h, 1, 2);
      assert.equal(h.phase, "debt");
      expire(h, 45001);
      assert.equal(h.players[0].cash, 110);
    }
  }
});
test("hết giờ bán nhà theo thứ tự rồi mới cầm; chủ nợ bỏ cuộc thì trả ngân hàng", () => {
  const g = game(),
    [p, q] = g.players;
  own(g, 1, p.id, 1);
  own(g, 3, p.id, 1);
  own(g, 39, q.id);
  own(g, 5);
  p.cash = 30;
  p.pos = 36;
  dice(g, 1, 2);
  assert.equal(g.phase, "debt");
  forfeit(g, q.id, 2);
  assert.deepEqual(g.debt, { amount: 110, to: null });
  expire(g, 45000);
  assert.equal(p.cash, 0);
  assert.equal(g.properties[1].level, 0);
  assert.equal(g.properties[3].level, 0);
  assert.equal(g.properties[1].mortgaged, true);
  assert.equal(g.properties[3].mortgaged, false);
  assert.equal(g.properties[5].mortgaged, false);
  assert.equal(g.phase, "roll");
});
test("nhiều vòng từ đầu tới thắng chỉ bằng hành động hợp lệ", () => {
  const g = game();
  // Lần đầu đi tới ô thuế 4, rồi đi 34 ô đến ô thuế 38, tiếp tục qua mốc.
  const sequence = [
    [1, 3],
    [5, 6],
    [5, 6],
    [6, 6],
    [1, 5],
    [5, 6],
    [5, 6],
    [6, 6],
    [1, 5],
  ];
  const turn: Record<string, number> = {};
  for (let i = 0; i < 250 && g.phase !== "finished"; i++) {
    const n = turn[g.turn] ?? 0;
    turn[g.turn] = n + 1;
    const [a, b] = sequence[n === 0 ? 0 : 1 + ((n - 1) % 4)];
    dice(g, a, b);
    if (g.phase === "buy") cmd(g, "skip");
    if (g.phase === "end") cmd(g, "end");
  }
  assert.equal(g.phase, "finished");
  assert.deepEqual(g.players.map((p) => p.rank).sort(), [1, 2, 3, 4]);
});
import { pawnReaction } from "./pawnReaction";

test("Chibi mừng khi mua đất dù bị trừ tiền, không lặp khi đồng bộ", () => {
  const g = game(),
    p = g.players.find((q) => q.id === g.turn)!;
  dice(g, 1, 2);
  const before = structuredClone(g);
  cmd(g, "buy");
  assert.ok(p.cash < before.players.find((q) => q.id === p.id)!.cash);
  assert.equal(pawnReaction(before, g, p), "cheer");
  assert.equal(pawnReaction(g, g, p), null);
});
test("Chibi khóc khi trả tiền thuê kể cả nhận lương cùng lượt", () => {
  for (const start of [0, 39]) {
    const g = game(),
      p = g.players.find((q) => q.id === g.turn)!,
      other = g.players.find((q) => q.id !== p.id)!;
    p.pos = start;
    own(g, 3, other.id);
    const before = structuredClone(g);
    dice(g, 1, start === 0 ? 2 : 3);
    assert.equal(pawnReaction(before, g, p), "cry");
    assert.equal(pawnReaction(before, g, other), "gain");
  }
});
test("Chibi khóc khi đóng thuế", () => {
  const g = game(),
    p = g.players.find((q) => q.id === g.turn)!;
  const before = structuredClone(g);
  dice(g, 1, 3);
  assert.equal(pawnReaction(before, g, p), "cry");
});
import { gameCues } from "./gameCues";

test("Âm thanh theo lượt, không lặp khi nhận cùng trạng thái", () => {
  const g = game(),
    prev = structuredClone(g);
  dice(g, 1, 2);
  const cues = gameCues(prev, g, g.turn, 0.15);
  assert.deepEqual(
    cues.map((x) => x.cue),
    ["dice", "step", "step", "step"],
  );
  assert.deepEqual(
    gameCues(prev, g, g.turn, 0).map((x) => x.cue),
    ["dice"],
  );
  assert.deepEqual(gameCues(g, g, g.turn, 0.15), []);
  const beforeBuy = structuredClone(g);
  cmd(g, "buy");
  assert.deepEqual(gameCues(beforeBuy, g, g.turn, 0.15), [
    { cue: "buy", at: 0 },
  ]);
  assert.throws(() => cmd(g, "build", 3));
  revisit(g, 3);
  const beforeBuild = structuredClone(g);
  cmd(g, "build", 3);
  assert.deepEqual(gameCues(beforeBuild, g, g.turn, 0.15), [
    { cue: "build", at: 0 },
  ]);
});
test("Tiền thuê, rút thẻ, phá sản và thắng có tín hiệu riêng", () => {
  const g = game(),
    owner = g.players[1].id;
  own(g, 3, owner);
  const prev = structuredClone(g);
  dice(g, 1, 2);
  assert.equal(gameCues(prev, g, owner, 0.15).at(-1)?.cue, "gain");
  assert.equal(gameCues(prev, g, g.turn, 0.15).at(-1)?.cue, "cry");
  const after = structuredClone(g);
  after.version++;
  after.card = { seq: after.version, drawnBy: after.players[0].name, value: cards[0] };
  assert.deepEqual(gameCues(g, after, owner, 0.15), [{ cue: "card", at: 0 }]);
  const ended = structuredClone(after);
  ended.phase = "finished";
  ended.version++;
  ended.players[1].rank = 1;
  ended.players[0].rank = 2;
  ended.move = { ...g.move!, seq: ended.version };
  assert.deepEqual(gameCues(after, ended, owner, 0.15), [
    { cue: "win", at: 0 },
  ]);
  assert.equal(gameCues(after, ended, g.turn, 0.15)[0].cue, "broke");
});

test("Đủ nhóm vẫn thuê giá gốc, mỗi lần quay lại xây một cấp tới khách sạn", () => {
  const g = game();
  own(g, 1);
  own(g, 3);
  assert.equal(rent(g, tiles[1]), 14);
  cmd(g, "mortgage", 3);
  revisit(g, 3);
  assert.throws(() => cmd(g, "build", 3));
  for (let i = 0; i < 5; i++) {
    revisit(g, 1);
    assert.throws(() => cmd(g, "build", 3));
    cmd(g, "build", 1);
    assert.throws(() => cmd(g, "build", 1));
  }
  assert.equal(rent(g, tiles[1]), 400);
  revisit(g, 1);
  assert.throws(() => cmd(g, "build", 1));
  cmd(g, "sell", 1);
  assert.equal(rent(g, tiles[1]), 270);
});
test("Bỏ mua chuyển lượt ngay, người sau có thể mua đúng giá", () => {
  for (const [pos, index] of [
    [0, 3],
    [2, 5],
    [9, 12],
  ]) {
    const g = game(),
      [a, b] = g.players;
    a.pos = b.pos = pos;
    dice(g, 1, 2);
    assert.equal(g.phase, "buy");
    assert.throws(() => cmd(g, "skip", undefined, b.id));
    cmd(g, "skip");
    assert.equal(g.phase, "roll");
    assert.equal(g.turn, b.id);
    assert.equal(g.deadline, 1 + config.duration);
    assert.equal(Object.hasOwn(g.properties, index), false);
    assert.equal(a.cash, config.startingCash);
    dice(g, 1, 2);
    cmd(g, "buy");
    assert.equal(g.properties[index].owner, b.id);
    assert.equal(b.cash, config.startingCash - tiles[index].price!);
  }
});
test("Hết giờ mua bỏ qua ô, giữ lượt thưởng khi đổ đôi", () => {
  for (const doubles of [false, true]) {
    const g = game(),
      [a, b] = g.players;
    dice(g, doubles ? 3 : 1, doubles ? 3 : 2);
    const due = g.deadline;
    expire(g, due - 1);
    assert.equal(g.phase, "buy");
    expire(g, due);
    assert.equal(g.phase, "roll");
    assert.equal(g.turn, doubles ? a.id : b.id);
    assert.equal(g.deadline, due + config.duration);
    assert.equal(g.doubles, doubles ? 1 : 0);
    assert.equal(g.properties[a.pos], undefined);
    assert.equal(a.cash, config.startingCash);
  }
});
test("Giao dịch phải đủ tiền, đúng chủ, không thế chấp hay có nhà, cần đúng bên ký", () => {
  const g = game(),
    [a, b, c] = g.players;
  own(g, 1);
  own(g, 3);
  own(g, 5, b.id);
  const offer = (
    give: number | undefined,
    take: number | undefined,
    cash: number,
  ) =>
    act(
      g,
      a.id,
      {
        action: "offer",
        offer: { to: b.id, give, take, cash },
        version: g.version,
        id: "x",
      },
      1,
    );
  assert.throws(() => offer(1, 5, 1600));
  assert.throws(() => offer(1, 5, -1600));
  assert.throws(() => offer(1, 5, NaN));
  assert.throws(() => offer(5, 1, 0));
  assert.throws(() => offer(undefined, undefined, 0));
  revisit(g, 1);
  cmd(g, "build", 1);
  assert.throws(() => offer(1, 5, 0));
  cmd(g, "sell", 1);
  cmd(g, "mortgage", 1);
  assert.throws(() => offer(1, 5, 0));
  cmd(g, "redeem", 1);
  offer(1, 5, 30);
  assert.throws(() => cmd(g, "accept", undefined, c.id));
  assert.throws(() => cmd(g, "roll"));
  cmd(g, "accept", undefined, b.id);
  assert.equal(g.properties[1].owner, b.id);
  assert.equal(g.properties[5].owner, a.id);
  assert.equal(b.cash, 1530);
  offer(5, undefined, -15);
  cmd(g, "decline", undefined, b.id);
  offer(5, undefined, -15);
  cmd(g, "cancel");
  offer(5, undefined, -15);
  cmd(g, "accept", undefined, b.id);
  assert.equal(b.cash, 1515);
  offer(undefined, 5, 15);
  forfeit(g, b.id, 2);
  assert.equal(g.trade, undefined);
});
test("Thẻ miễn phí được giữ, dùng một lần và trả về bộ bài. Nộp tiền trước khi lắc", () => {
  const g = game(),
    p = g.players[0];
  top(g, "c13");
  dice(g, 3, 4);
  assert.equal(p.freeCards, 1);
  assert.throws(() => cmd(g, "useCard"));
  p.jail = 0;
  p.pos = 10;
  g.phase = "roll";
  cmd(g, "useCard");
  assert.equal(p.jail, null);
  assert.equal(p.freeCards, 0);
  assert.equal(g.decks.chance.discard.at(-1)?.id, "c13");
  p.jail = 0;
  assert.throws(() => cmd(g, "useCard"));
  p.cash = 49;
  assert.throws(() => cmd(g, "bail"));
  p.cash = 50;
  cmd(g, "bail");
  assert.equal(p.cash, 0);
  assert.equal(p.jail, null);
});

test("Hết hạn đề nghị không chuyển tài sản và không gia hạn lượt", () => {
  const g = game(),
    [a, b] = g.players;
  own(g, 3);
  g.phase = "end";
  const due = g.deadline;
  act(
    g,
    a.id,
    {
      action: "offer",
      id: "x",
      version: g.version,
      offer: { to: b.id, give: 3, cash: -123 },
    },
    2,
  );
  assert.equal(g.deadline, due);
  expire(g, due);
  assert.equal(g.trade, undefined);
  assert.equal(g.turn, b.id);
  assert.equal(g.properties[3].owner, a.id);
  assert.equal(b.cash, 1500);
});
test("Ván cũ bổ sung đúng một thẻ ra tù, trả thẻ khi bỏ cuộc", () => {
  const g = game(),
    [a] = g.players,
    d = g.decks.chance;
  d.draw = d.draw.filter((c) => c.id !== "c13");
  top(g, "c01");
  dice(g, 3, 4);
  assert.equal(g.card?.value.id, "c01");
  assert.equal(d.draw.filter((c) => c.id === "c13").length, 1);
  g.phase = "roll";
  a.pos = 0;
  top(g, "c13");
  dice(g, 3, 4);
  assert.equal(a.freeCards, 1);
  forfeit(g, a.id, 20);
  assert.equal(a.freeCards, 0);
  assert.equal(d.discard.filter((c) => c.id === "c13").length, 1);
});

test("Bỏ qua không phát âm thanh mua đất hay hiệu ứng ăn mừng", () => {
  const g = game();
  dice(g, 1, 2);
  const before = structuredClone(g);
  cmd(g, "skip");
  for (const p of g.players) {
    assert.equal(pawnReaction(before, g, p), null);
    assert.deepEqual(gameCues(before, g, p.id, 0.15), []);
  }
});

test("Bot mua đất, xây nhà, xử lý nợ và ra tù", () => {
  const g = game();
  const p = g.players[0];
  p.bot = true;
  const step = (action: Action) => {
    const move = botMove(g);
    assert.equal(move?.actor, p.id);
    assert.equal(move!.action, action);
    cmd(g, action, move!.index);
  };
  p.jail = 0;
  step("bail");
  assert.equal(botMove(g)?.action, "roll");
  p.pos = 1;
  g.phase = "buy";
  step("buy");
  assert.equal(botMove(g)?.action, "end");
  revisit(g, 1);
  step("build");
  g.phase = "debt";
  p.cash = 0;
  g.debt = { amount: 30, to: null };
  step("sell");
  step("mortgage");
  step("pay");
  assert.equal(g.debt, null);
});
test("Bot chỉ nhận giao dịch có lợi hoặc ngang giá", () => {
  const g = game();
  const [host, p] = g.players;
  p.bot = true;
  own(g, 1, p.id);
  g.trade = { from: host.id, to: p.id, cash: 1, take: 1 };
  assert.equal(botMove(g)?.action, "decline");
  g.trade.cash = 100;
  assert.equal(botMove(g)?.action, "accept");
  delete g.trade;
  assert.equal(botMove(g), undefined);
});
test("Bot bỏ mua khi thiếu tiền, không chặn lượt tiếp theo", () => {
  const g = game(),
    [a, b] = g.players;
  a.bot = true;
  a.cash = 1;
  dice(g, 1, 2);
  const move = botMove(g)!;
  assert.deepEqual(move, { actor: a.id, action: "skip" });
  cmd(g, move.action);
  assert.equal(g.phase, "roll");
  assert.equal(g.turn, b.id);
  assert.equal(a.cash, 1);
  assert.equal(g.properties[3], undefined);
});
test("Không phải đợi các bot đấu với nhau khi người cuối cùng bị loại", () => {
  const g = game();
  const [p, a, b, c] = g.players;
  a.bot = b.bot = c.bot = true;
  own(g, 39, b.id);
  c.cash = 100;
  forfeit(g, p.id, 1);
  assert.equal(g.phase, "finished");
  assert.deepEqual([b.rank, a.rank, c.rank, p.rank], [1, 2, 3, 4]);
});

test("Đầu hàng ngoài lượt trả đất, giữ lượt hiện tại và không được đầu hàng hai lần", () => {
  const g = game(),
    [a, b, c, d] = g.players;
  own(g, 1, b.id, 2);
  const deadline = g.deadline;
  cmd(g, "surrender", undefined, b.id);
  assert.equal(b.surrendered, true);
  assert.equal(b.rank, 4);
  assert.equal(b.cash, 0);
  assert.equal(g.properties[1], undefined);
  assert.equal(g.turn, a.id);
  assert.equal(g.deadline, deadline);
  assert.throws(() => cmd(g, "surrender", undefined, b.id));
  g.doubles = 1;
  cmd(g, "surrender");
  assert.equal(g.turn, c.id);
  assert.equal(g.doubles, 0);
  cmd(g, "surrender");
  assert.equal(g.phase, "finished");
  assert.equal(d.rank, 1);
  assert.throws(() => cmd(g, "surrender"));
});
test("Đầu hàng khi đang chọn mua không chuyển tài sản cho người khác", () => {
  const g = game(),
    [a, b] = g.players;
  dice(g, 3, 3);
  cmd(g, "surrender");
  assert.equal(g.turn, b.id);
  assert.equal(a.surrendered, true);
  assert.equal(g.doubles, 0);
  assert.equal(g.properties[6], undefined);
});

test("Hết giờ ván giữa lượt, ưu tiên tài sản rồi tiền mặt", () => {
  const g = game();
  g.endsAt = 150;
  own(g, 1, g.players[1].id);
  g.players[1].cash = 1800 - tiles[1].price!;
  g.players[2].cash = 1800;
  g.players[3].rank = 4;
  g.players[3].cash = 9999;
  expire(g, 149);
  assert.equal(g.phase, "roll");
  expire(g, 150);
  assert.equal(g.phase, "finished");
  assert.equal(g.turn, g.players[2].id);
  assert.deepEqual(
    g.players.map((p) => p.rank),
    [3, 2, 1, 4],
  );
});

test("VNĐ giữ nguyên mệnh giá và chỉ nhận bội số nghìn", () => {
  assert.equal(vnd(1500), "1.500.000 ₫");
  assert.equal(fromVnd("53.000"), 53);
  assert.equal(fromVnd("90000"), 90);
  for (const raw of ["1.5", "200.050", "1e6", "-1000", "1.00.000"])
    assert.ok(Number.isNaN(fromVnd(raw)));
});
