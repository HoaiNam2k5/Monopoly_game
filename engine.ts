import { vnd } from "./currency.ts";
import { canStart } from "./shared.ts";
import { cards, releaseCard, config, effectText, tiles } from "./data.ts";
import type {
  Action,
  Offer,
  Card,
  Command,
  Game,
  Player,
  State,
  Tile,
} from "./shared";
export { effectText };

function random(n: number) {
  const limit = 2 ** 32 - (2 ** 32 % n);
  let x: number;
  do {
    x = crypto.getRandomValues(new Uint32Array(1))[0];
  } while (x >= limit);
  return x % n;
}
function shuffled<T>(a: T[]) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = random(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const deck = (name: Card["deck"]) => ({
  draw: shuffled(cards.filter((c) => c.deck === name)),
  discard: [],
});
const player = (g: State, id = g.turn) => g.players.find((p) => p.id === id)!;
const owned = (g: State, id: string) =>
  tiles.filter((t) => g.properties[t.id]?.owner === id);
const group = (t: Tile) =>
  t.kind === "land" ? tiles.filter((x) => x.group === t.group) : [t];
const sale = (t: Tile) => (t.build! * config.salePercent) / 100;
export const redeemCost = (t: Tile) =>
  Math.ceil((t.mortgage! * config.redemptionPercent) / 100);
export function worth(g: State, id: string) {
  return owned(g, id).reduce((sum, t) => {
    const a = g.properties[t.id];
    return (
      sum +
      t.price! +
      (t.build ?? 0) * a.level -
      (a.mortgaged ? t.mortgage! : 0)
    );
  }, player(g, id).cash);
}
export function rent(g: State, t: Tile) {
  const a = g.properties[t.id];
  if (!a || a.mortgaged || !t.rent) return 0;
  if (t.kind === "land") {
    if (
      !a.level &&
      group(t).every((x) => g.properties[x.id]?.owner === a.owner)
    )
      return t.rent[0] * 2;
    return t.rent[a.level];
  }
  const count = owned(g, a.owner).filter((x) => x.kind === t.kind).length;
  return (
    t.rent[count - 1] *
    (t.kind === "utility" ? g.dice.reduce((a, b) => a + b, 0) : 1)
  );
}
function log(g: Game, text: string) {
  g.log.push(text);
  if (g.log.length > config.logLimit) g.log.shift();
}
export function start(g: Game, now: number) {
  if (!canStart(g)) throw Error("Cần 2–4 người cùng trực tuyến và sẵn sàng.");
  delete g.auction;
  delete g.trade;
  shuffled(g.players);
  for (const p of g.players)
    Object.assign(p, {
      cash: g.capital ?? config.startingCash,
      pos: 0,
      jail: null,
      freeCards: 0,
      rank: null,
      surrendered: false,
    });
  Object.assign(g, {
    endsAt: g.minutes ? now + g.minutes * 60000 : undefined,
    phase: "roll",
    properties: {},
    log: [],
    debt: null,
    move: null,
    card: null,
    dice: [],
    doubles: 0,
    turn: g.players[0].id,
    deadline: now + config.duration,
    decks: { chance: deck("chance"), luck: deck("luck") },
  });
  log(
    g,
    "Mỗi ví +" +
      vnd(g.capital ?? config.startingCash) +
      ". " +
      player(g).name +
      " đi trước!",
  );
}

function next(g: Game, now: number) {
  const i = g.players.indexOf(player(g));
  if (!g.doubles)
    g.turn = [...g.players.slice(i + 1), ...g.players.slice(0, i + 1)].find(
      (p) => p.rank === null,
    )!.id;
  g.phase = "roll";
  g.deadline = now + config.duration;
  log(g, (g.doubles ? "Lượt thưởng của " : "Đến lượt ") + player(g).name);
}

function eliminate(
  g: Game,
  p: Player,
  creditor: Player | undefined,
  now: number,
  reason: string,
) {
  if (g.trade && [g.trade.from, g.trade.to].includes(p.id)) delete g.trade;
  if (p.freeCards) returnCard(g, p);
  p.rank = g.players.filter((x) => x.rank === null).length;
  log(
    g,
    p.name +
      " " +
      reason +
      ". Hạng " +
      p.rank +
      ". " +
      (creditor?.name ?? "Ngân hàng") +
      " nhận " +
      p.cash +
      " và " +
      owned(g, p.id).length +
      " tài sản.",
  );
  if (creditor) creditor.cash += p.cash;
  p.cash = 0;
  for (const t of owned(g, p.id)) {
    if (creditor) g.properties[t.id].owner = creditor.id;
    else delete g.properties[t.id];
  }
  if (g.debt?.to === p.id) g.debt.to = null;
  const remaining = g.players.filter((x) => x.rank === null);
  if (remaining.length === 1 || remaining.every((x) => x.bot)) {
    // No human can act anymore. Resolve surviving bots by net worth.
    remaining.sort((a, b) => worth(g, b.id) - worth(g, a.id));
    remaining.forEach((x, i) => (x.rank = i + 1));
    const winner = remaining[0];
    if (remaining.length > 1)
      log(g, "Chỉ còn bot. Xếp hạng bot theo tổng tài sản.");
    delete g.trade;
    delete g.auction;
    g.phase = "finished";
    g.deadline = 0;
    g.turn = winner.id;
    g.debt = null;
    log(g, winner.name + " thắng! Tình bạn đang được kiểm tra.");
  } else if (g.auction) {
    if (g.auction.leader === p.id) {
      g.auction.bid = 0;
      g.auction.leader = null;
    }
    if (g.turn === p.id) g.doubles = 0;
    checkAuction(g, now, g.turn === p.id);
  } else if (g.turn === p.id) {
    g.debt = null;
    g.doubles = 0;
    next(g, now);
  }
}
export function forfeit(g: Game, id: string, now: number) {
  const p = player(g, id);
  if (p?.rank === null && g.phase !== "lobby" && g.phase !== "finished")
    eliminate(g, p, undefined, now, "bỏ cuộc");
}

function openAuction(g: Game, now: number) {
  const index = player(g).pos;
  g.auction = { index, bid: 0, leader: null, passed: [] };
  g.phase = "auction";
  g.deadline = now + config.auctionDuration;
  log(g, "Mở đấu giá " + tiles[index].name + " từ 1.000 ₫.");
  checkAuction(g, now);
}
function checkAuction(g: Game, now: number, force = false) {
  const a = g.auction!;
  if (!force && g.players.some((p) => legal(g, p.id, "bid"))) return;
  if (a.leader) {
    const winner = player(g, a.leader);
    winner.cash -= a.bid;
    g.properties[a.index] = { owner: winner.id, level: 0, mortgaged: false };
    log(
      g,
      winner.name +
        " thắng đấu giá " +
        tiles[a.index].name +
        " với " +
        vnd(a.bid) +
        ".",
    );
  } else log(g, "Không ai trả giá, ô vẫn thuộc ngân hàng.");
  delete g.auction;
  next(g, now);
}

export function tradable(g: State, index: number, owner: string) {
  const t = tiles[index],
    a = g.properties[index];
  return (
    Number.isInteger(index) &&
    !!t &&
    a?.owner === owner &&
    !a.mortgaged &&
    group(t).every((x) => !g.properties[x.id]?.level)
  );
}
function validDeal(g: State, from: string, o: Offer) {
  const a = player(g, from),
    b = player(g, o.to);
  return (
    a?.rank === null &&
    b?.rank === null &&
    a !== b &&
    Number.isSafeInteger(o.cash) &&
    a.cash >= o.cash &&
    b.cash >= -o.cash &&
    (o.give === undefined ? o.cash > 0 : tradable(g, o.give, from)) &&
    (o.take === undefined ? o.cash < 0 : tradable(g, o.take, o.to))
  );
}
function exchange(g: Game) {
  const o = g.trade!;
  const a = player(g, o.from),
    b = player(g, o.to);
  if (o.give !== undefined) g.properties[o.give].owner = b.id;
  if (o.take !== undefined) g.properties[o.take].owner = a.id;
  a.cash -= o.cash;
  b.cash += o.cash;
  log(
    g,
    a.name +
      " và " +
      b.name +
      " đã giao dịch. " +
      [o.give, o.take]
        .filter((i): i is number => i !== undefined)
        .map((i) => tiles[i].name)
        .join(" ↔ ") +
      (o.cash
        ? " · " +
          (o.cash > 0 ? a : b).name +
          " trả " +
          vnd(Math.abs(o.cash)) +
          "."
        : ""),
  );
  delete g.trade;
}

export function legal(
  g: State,
  id: string,
  action: Action,
  index?: number,
): boolean {
  const p = player(g, id);
  if (!p || p.rank !== null) return false;
  if (action === "surrender")
    return !p.bot && g.phase !== "lobby" && g.phase !== "finished";
  if (g.phase === "auction") {
    const a = g.auction!;
    return (
      id !== a.leader &&
      !a.passed.includes(id) &&
      (action === "pass" || (action === "bid" && p.cash > a.bid))
    );
  }
  if (g.trade) {
    return (
      (action === "cancel" && g.trade.from === id) ||
      (g.trade.to === id &&
        (action === "decline" ||
          (action === "accept" && validDeal(g, g.trade.from, g.trade))))
    );
  }
  if (id !== g.turn) return false;
  if (action === "offer") return g.phase === "roll" || g.phase === "end";
  if (action === "bail" || action === "useCard")
    return (
      g.phase === "roll" &&
      p.jail !== null &&
      (action === "bail" ? p.cash >= config.bail : !!p.freeCards)
    );
  switch (action) {
    case "roll":
      return g.phase === "roll";
    case "end":
      return g.phase === "end";
    case "buy":
      return (
        g.phase === "buy" &&
        p.cash >= tiles[p.pos].price! &&
        !g.properties[p.pos]
      );
    case "skip":
      return g.phase === "buy";
    case "pay":
      return g.phase === "debt" && p.cash >= g.debt!.amount;
  }
  if (
    index === undefined ||
    !Number.isInteger(index) ||
    !["roll", "end", "debt"].includes(g.phase)
  )
    return false;
  const t = tiles[index],
    a = g.properties[index];
  if (!t || a?.owner !== id) return false;
  const all = group(t).map((x) => g.properties[x.id]);
  switch (action) {
    case "sell":
      return a.level > 0 && all.every((x) => x.level <= a.level);
    case "mortgage":
      return !a.mortgaged && all.every((x) => !x?.level);
    case "redeem":
      return g.phase !== "debt" && a.mortgaged && p.cash >= redeemCost(t);
    case "build":
      return (
        g.phase !== "debt" &&
        t.kind === "land" &&
        a.level < t.rent!.length - 1 &&
        p.cash >= t.build! &&
        all.every((x) => x?.owner === id && !x.mortgaged && x.level >= a.level)
      );
    default:
      return false;
  }
}
function manage(g: Game, t: Tile, action: Action) {
  const a = g.properties[t.id],
    p = player(g);
  let amount: number, label: string;
  switch (action) {
    case "sell":
      a.level--;
      amount = sale(t);
      label = a.level === 4 ? "bán khách sạn" : "bán nhà";
      break;
    case "build":
      a.level++;
      amount = -t.build!;
      label = a.level === 5 ? "xây khách sạn" : "xây nhà";
      break;
    case "mortgage":
      a.mortgaged = true;
      amount = t.mortgage!;
      label = "thế chấp";
      break;
    case "redeem":
      a.mortgaged = false;
      amount = -redeemCost(t);
      label = "chuộc";
      break;
    default:
      throw Error("Thao tác không rõ");
  }
  p.cash += amount;
  log(
    g,
    p.name +
      " " +
      label +
      " tại " +
      t.name +
      " " +
      (amount > 0 ? "+" : "") +
      vnd(amount),
  );
}

function settle(g: Game, now: number, force = false) {
  const p = player(g),
    { amount, to } = g.debt!;
  const creditor = to ? player(g, to) : undefined;
  if (p.cash < amount && !force) {
    const max = owned(g, p.id).reduce((sum, t) => {
      const a = g.properties[t.id];
      return (
        sum +
        (a.mortgaged ? 0 : t.mortgage!) +
        (a.level ? sale(t) * a.level : 0)
      );
    }, p.cash);
    if (max >= amount) return;
  }
  for (const action of ["sell", "mortgage"] as const) {
    while (p.cash < amount) {
      const t = tiles.find((x) => legal(g, p.id, action, x.id));
      if (!t) break;
      manage(g, t, action);
    }
  }
  if (p.cash < amount) return eliminate(g, p, creditor, now, "phá sản");
  p.cash -= amount;
  if (creditor) creditor.cash += amount;
  log(
    g,
    p.name +
      " −" +
      vnd(amount) +
      (creditor
        ? " tiền thuê. " +
          creditor.name +
          " +" +
          vnd(amount) +
          ". Giấc mơ làm giàu đã có nhà tài trợ!"
        : " trả ngân hàng."),
  );
  g.debt = null;
  g.phase = "end";
}
function charge(g: Game, amount: number, to: string | null, now: number) {
  g.debt = { amount, to };
  g.phase = "debt";
  if (player(g).cash < amount)
    log(g, player(g).name + " nợ " + vnd(amount) + ". Ví cần cấp cứu!");
  settle(g, now);
}

function jail(g: Game) {
  const p = player(g);
  p.jail = 0;
  p.pos = config.jail;
  g.move!.path.push(p.pos);
  g.doubles = 0;
  log(g, p.name + " vào tù. Tạm nghỉ kinh doanh, chuyển sang suy ngẫm.");
}
function advance(g: Game, n: number) {
  const p = player(g);
  for (let i = 0; i < n; i++) {
    p.pos = (p.pos + 1) % tiles.length;
    g.move!.path.push(p.pos);
    if (!p.pos) {
      p.cash += config.salary;
      log(g, p.name + " qua Xuất phát +" + vnd(config.salary));
    }
  }
}
function returnCard(g: Game, p: Player) {
  p.freeCards = 0;
  g.decks.chance.discard.push(releaseCard);
}
function drawCard(g: Game, name: Card["deck"], now: number) {
  const p = player(g),
    d = g.decks[name];
  // Upgrade saved 12-card decks, preserving the order of the existing draw pile.
  if (
    name === "chance" &&
    !g.players.some((x) => x.freeCards) &&
    ![...d.draw, ...d.discard].some((c) => c.id === releaseCard.id)
  )
    d.draw.unshift(releaseCard);
  if (!d.draw.length) {
    d.draw = shuffled(d.discard);
    d.discard = [];
  }
  const value = d.draw.pop()!;
  if (value.effect.kind !== "free") d.discard.push(value);
  g.card = { seq: g.version + 1, value };
  const e = value.effect;
  log(
    g,
    p.name +
      " rút " +
      (name === "chance" ? "Cơ Hội" : "Khí Vận") +
      " «" +
      value.title +
      "» " +
      effectText(e),
  );
  switch (e.kind) {
    case "free":
      p.freeCards = 1;
      break;
    case "money":
      if (e.amount > 0) p.cash += e.amount;
      else charge(g, -e.amount, null, now);
      break;
    case "start":
      advance(g, tiles.length - p.pos);
      break;
    case "jail":
      jail(g);
      break;
    case "advance":
      advance(g, config.advanceSteps);
      land(g, now, false);
      break;
  }
}
function land(g: Game, now: number, canDraw = true) {
  const p = player(g),
    t = tiles[p.pos],
    a = g.properties[p.pos];
  log(g, p.name + " đến " + t.name);
  switch (t.kind) {
    case "chance":
    case "luck":
      if (canDraw) drawCard(g, t.kind, now);
      break;
    case "tax":
      charge(g, t.tax!, null, now);
      break;
    case "jail":
      jail(g);
      break;
    case "land":
    case "rail":
    case "utility":
      if (!a) g.phase = "buy";
      else if (a.owner !== p.id && !a.mortgaged)
        charge(g, rent(g, t), a.owner, now);
      break;
  }
}

function roll(g: Game, now: number) {
  const p = player(g),
    x = random(6) + 1,
    y = random(6) + 1;
  g.dice = [x, y];
  g.move = { id: p.id, seq: g.version + 1, path: [] };
  g.card = null;
  g.phase = "end";
  log(g, p.name + " đổ " + x + " + " + y);
  if (p.jail !== null) {
    if (x !== y) {
      if (++p.jail >= config.jailAttempts) p.jail = null;
      log(
        g,
        p.jail === null
          ? "Hết hạn tù, lượt sau đi tiếp."
          : "Chưa ra tù, nghỉ lượt.",
      );
      return;
    }
    p.jail = null;
    log(g, "Đổ đôi ra tù, không thêm lượt.");
  } else {
    g.doubles = x === y ? g.doubles + 1 : 0;
    if (g.doubles >= config.doublesLimit) return jail(g);
  }
  advance(g, x + y);
  land(g, now);
}
export function act(g: Game, id: string, c: Command, now: number) {
  if (
    (g.endsAt && now >= g.endsAt) ||
    now >= g.deadline ||
    !legal(g, id, c.action, c.index)
  )
    throw Error("Thao tác không hợp lệ hoặc đã hết lượt");
  const p = player(g);
  switch (c.action) {
    case "surrender": {
      const quitter = player(g, id);
      quitter.surrendered = true;
      eliminate(g, quitter, undefined, now, "đầu hàng");
      return;
    }
    case "bid":
    case "pass": {
      const a = g.auction!,
        bidder = player(g, id);
      if (c.action === "pass") a.passed.push(id);
      else {
        const bid = c.amount;
        if (
          bid === undefined ||
          !Number.isSafeInteger(bid) ||
          bid <= a.bid ||
          bid > bidder.cash
        )
          throw Error("Giá thầu không hợp lệ");
        a.bid = bid;
        a.leader = id;
        log(
          g,
          bidder.name + " trả " + vnd(bid) + " cho " + tiles[a.index].name,
        );
      }
      checkAuction(g, now);
      break;
    }
    case "offer": {
      const o = c.offer;
      if (!o || !validDeal(g, id, o) || !player(g, o.to).online)
        throw Error("Đề nghị giao dịch không hợp lệ");
      g.trade = {
        to: o.to,
        give: o.give,
        take: o.take,
        cash: o.cash,
        from: id,
      };
      log(g, p.name + " đề nghị giao dịch với " + player(g, o.to).name);
      break;
    }
    case "accept":
      exchange(g);
      break;
    case "decline":
    case "cancel":
      log(
        g,
        player(g, id).name +
          (c.action === "cancel" ? " hủy đề nghị." : " từ chối giao dịch."),
      );
      delete g.trade;
      break;
    case "bail":
    case "useCard":
      if (c.action === "bail") p.cash -= config.bail;
      else returnCard(g, p);
      p.jail = null;
      log(
        g,
        p.name +
          (c.action === "bail"
            ? " nộp " + vnd(config.bail) + " ra tù."
            : " dùng thẻ ra tù."),
      );
      break;
    case "roll":
      roll(g, now);
      break;
    case "end":
      next(g, now);
      break;
    case "buy":
      p.cash -= tiles[p.pos].price!;
      g.properties[p.pos] = { owner: id, level: 0, mortgaged: false };
      log(
        g,
        p.name +
          " mua " +
          tiles[p.pos].name +
          " −" +
          vnd(tiles[p.pos].price!) +
          ". Ví nhẹ đi, cái tôi nặng thêm.",
      );
      g.phase = "end";
      break;
    case "skip":
      openAuction(g, now);
      break;
    case "pay":
      settle(g, now);
      break;
    default:
      manage(g, tiles[c.index!], c.action);
  }
}
export function expire(g: Game, now: number) {
  if (g.phase === "lobby" || g.phase === "finished") return;
  if (g.endsAt && now >= g.endsAt) {
    g.timedOut = true;
    delete g.trade;
    delete g.auction;
    if (g.debt) settle(g, now, true);
    const active = g.players.filter((p) => p.rank === null);
    if (!active.length) return;
    active.sort((a, b) => worth(g, b.id) - worth(g, a.id) || b.cash - a.cash);
    active.forEach((p, index) => (p.rank = index + 1));
    g.turn = active[0].id;
    g.phase = "finished";
    g.deadline = 0;
    log(
      g,
      "Hết giờ thi đấu. " +
        active[0].name +
        " dẫn đầu với " +
        vnd(worth(g, g.turn)) +
        " tài sản.",
    );
    return;
  }
  if (now < g.deadline) return;
  if (g.phase === "auction") return checkAuction(g, now, true);
  delete g.trade;
  log(g, player(g).name + " hết giờ!");
  if (g.phase === "roll") roll(g, now);
  if (g.phase === "debt") settle(g, now, true);
  if (g.phase === "buy") openAuction(g, now);
  else if (g.phase === "end") next(g, now);
}
