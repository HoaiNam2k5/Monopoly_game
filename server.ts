import { pathToFileURL } from "node:url";
import { installAuth, sessionDigest } from "./auth.ts";
import express from "express";
import { createServer } from "node:http";
import { randomInt, randomBytes, randomUUID, createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { chmodSync, renameSync, rmSync, statfsSync } from "node:fs";
import { Server, type Socket } from "socket.io";
import { start, act, expire, forfeit, skipPurchase } from "./engine.ts";
import { botMove } from "./bot.ts";
import {
  boardShapes,
  worlds,
  faceEncodedLength,
  stakes,
  limits,
  openingMs,
  travelMs,
  quickMatchMs,
  defaultLook,
  shipNames,
  type Appearance,
  throwables,
  type ChatLine,
  type Look,
  type Score,
} from "./shared.ts";
import type { Game, Player, Command, Reply, State } from "./shared.ts";

type Room = {
  game: Game;
  keys: Record<string, string>;
  owners: Record<string, number>;
};
const GRACE = 120_000;
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const codeChars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const newCode = () =>
  Array.from({ length: 6 }, () => codeChars[randomInt(codeChars.length)]).join(
    "",
  );
const snapshot = ({ decks, ...state }: Game): State => {
  // A reopened lobby retains the previous map only for the next draw.
  if (state.phase === "lobby") delete state.world;
  return state;
};
class InvalidSession extends Error {}
function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
function lobby(code: string, host = "", version = 0): Game {
  return {
    code,
    shape: "rectangle",
    host,
    version,
    players: [],
    phase: "lobby",
    turn: "",
    deadline: 0,
    dice: [],
    doubles: 0,
    properties: {},
    debt: null,
    log: [],
    card: null,
    move: null,
    decks: {
      chance: { draw: [], discard: [] },
      luck: { draw: [], discard: [] },
    },
  };
}
function removeGuest({ game: g, keys, owners }: Room, id: string) {
  delete owners[id];
  delete keys[id];
  g.players = g.players.filter((p) => p.id !== id);
  const humans = g.players.filter((p) => !p.bot);
  if (!humans.length) g.players = [];
  if (g.host === id)
    g.host = (humans.find((p) => p.online) ?? humans[0])?.id ?? "";
}

function addBot(g: Game) {
  check(g.players.length < 4, "Phòng đã đầy.");
  const color = [0, 1, 2, 3].find(
    (i) => !g.players.some((x) => x.color === i),
  )!;
  const piece = [7, 6, 5, 4, 3, 2, 1, 0].find(
    (i) => !g.players.some((x) => x.piece === i),
  )!;
  const name = ["Bot Báo", "Bot Móm", "Bot Lươn", "Bot Hề"].find(
    (n) => !g.players.some((x) => x.name === n),
  )!;
  g.players.push({
    id: randomUUID(),
    bot: true,
    look: {
      ...defaultLook,
      gender: "default",
      ship: shipNames.findIndex(
        (_, i) => !g.players.some((p) => (p.look?.ship ?? 0) === i),
      ),
    },
    name,
    piece,
    color,
    ready: true,
    online: true,
    offlineAt: null,
    cash: 0,
    pos: 0,
    jail: null,
    rank: null,
  });
}

function begin(g: Game, now: number) {
  if (g.matchUntil !== undefined) while (g.players.length < 4) addBot(g);
  // Reserve the opening for every client before starting the clocks.
  const pool = worlds.filter((w) => w.id !== g.world);
  g.world = pool[randomInt(pool.length)].id;
  g.shape = "rectangle";
  start(g, now + openingMs);
  g.openingEndsAt = now + openingMs;
}

function appearance(piece: number, look: Look): Appearance {
  check(
    Number.isInteger(piece) &&
      piece >= 0 &&
      piece < 8 &&
      look &&
      ["male", "female"].includes(look.gender) &&
      Number.isInteger(look.house) &&
      look.house >= 0 &&
      look.house <= 4 &&
      (look.ship === undefined ||
        (Number.isInteger(look.ship) &&
          look.ship >= 0 &&
          look.ship < shipNames.length)) &&
      [look.outfit, look.dice].every(
        (n) => Number.isInteger(n) && n >= 0 && n < 8,
      ),
    "Bộ đồ không hợp lệ.",
  );
  const { gender, outfit, dice, house, ship } = look;
  return { piece, look: { gender, outfit, dice, house, ship } };
}
function command(room: Room, p: Player, c: Command, now: number) {
  const g = room.game;
  if (c.action === "world")
    throw new Error("Máy chủ chọn bản đồ ngẫu nhiên khi bắt đầu ván.");
  if (c.action === "leave" && g.phase !== "lobby") {
    check(
      g.phase === "finished" || p.rank !== null,
      "Hãy đầu hàng trước khi thoát.",
    );
    // Retain the ranked seat and owner for scoring, but revoke re-entry.
    delete room.keys[p.id];
    p.online = false;
    p.offlineAt = now - GRACE;
    const remaining = g.players.filter((x) => !x.bot && room.keys[x.id]);
    if (g.host === p.id)
      g.host = (remaining.find((x) => x.online) ?? remaining[0])?.id ?? "";
    if (!remaining.length) g.players = [];
    return;
  }
  if (g.phase === "finished") {
    check(
      c.action === "reset" && g.host === p.id,
      "Chỉ chủ phòng được mở lại phòng chờ.",
    );
    for (const guest of g.players)
      if (guest.offlineAt !== null && now - guest.offlineAt >= GRACE)
        removeGuest(room, guest.id);
    room.game = {
      ...lobby(g.code, g.host, g.version),
      world: g.world,
      capital: g.capital,
      minutes: g.minutes,
      players: g.players.map((x) => ({
        ...x,
        ready: !!x.bot,
        cash: 0,
        pos: 0,
        rank: null,
        surrendered: false,
        jail: null,
        freeCards: 0,
      })),
    };
    return;
  }
  if (g.phase !== "lobby") {
    check(
      [
        "surrender",
        "roll",
        "buy",
        "skip",
        "pay",
        "end",
        "build",
        "sell",
        "mortgage",
        "redeem",
        "offer",
        "accept",
        "decline",
        "cancel",
        "bail",
        "useCard",
      ].includes(c.action),
      "Ván đã bắt đầu.",
    );
    check(p.rank === null, "Bạn đã bị loại.");
    if (c.action === "offer") {
      const o = c.offer;
      check(
        o &&
          typeof o.to === "string" &&
          Number.isSafeInteger(o.cash) &&
          [o.give, o.take].every(
            (i) => i === undefined || (Number.isInteger(i) && i >= 0 && i < 40),
          ),
        "Đề nghị không hợp lệ.",
      );
      c.offer = { to: o.to, give: o.give, take: o.take, cash: o.cash };
    }
    act(g, p.id, c, now);
    return;
  }
  const { action, index } = c;
  if (g.matchUntil !== undefined)
    check(
      action === "leave" || action === "piece",
      "Đang ghép nhanh, ván sẽ tự bắt đầu.",
    );
  switch (action) {
    case "addBot": {
      check(p.id === g.host, "Chỉ chủ phòng được thêm bot.");
      addBot(g);
      break;
    }
    case "removeBot": {
      check(p.id === g.host, "Chỉ chủ phòng được gỡ bot.");
      const bot = g.players[index ?? -1];
      check(bot?.bot, "Ghế này không phải bot.");
      removeGuest(room, bot.id);
      break;
    }
    case "ready":
      check(p.piece >= 0, "Hãy chọn nhân vật trước khi sẵn sàng.");
      p.ready = !p.ready;
      break;
    case "dress": {
      Object.assign(p, appearance(index ?? p.piece, c.look!));
      p.ready = false;
      break;
    }
    case "color":
    case "piece":
      check(
        index !== undefined &&
          index < (action === "piece" ? 8 : 4) &&
          (action === "piece" ||
            !g.players.some((x) => x !== p && x.color === index)),
        "Đã có người chọn.",
      );
      p[action] = index;
      p.ready = g.matchUntil !== undefined;
      break;
    case "start":
      check(g.host === p.id, "Chỉ chủ phòng được bắt đầu ván.");
      begin(g, now);
      break;
    case "leave":
      removeGuest(room, p.id);
      break;
    default:
      throw new Error("Hãy chờ ván bắt đầu.");
  }
}

export function createGameServer(
  path = process.env.DB_PATH || "game.sqlite",
  clock = Date.now,
) {
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS rooms(code TEXT PRIMARY KEY, body TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS receipts(code TEXT REFERENCES rooms(code) ON DELETE CASCADE,
      player TEXT, id TEXT, version INTEGER, PRIMARY KEY(code,player,id));`);
  const save = db.prepare(
    "INSERT INTO rooms VALUES (?,?) ON CONFLICT(code) DO UPDATE SET body=excluded.body",
  );
  const drop = db.prepare("DELETE FROM rooms WHERE code=?");
  const record = db.prepare("INSERT INTO receipts VALUES (?,?,?,?)");
  const receipt = db.prepare(
    "SELECT version FROM receipts WHERE code=? AND player=? AND id=?",
  );
  const rooms = new Map<string, Room>();
  const live = new Map<string, Socket>();
  // Transient photos are scoped to seat IDs and excluded from SQLite and turn snapshots.
  const faces = new Map<string, string>();
  function validFace(value: unknown): value is string {
    return (
      typeof value === "string" &&
      value.length === faceEncodedLength &&
      /^[a-zA-Z0-9+/]+$/.test(value)
    );
  }
  function shareFaces(g: Game) {
    const photos = Object.fromEntries(
      g.players
        .filter((p) => faces.has(p.id))
        .map((p) => [p.id, faces.get(p.id)]),
    );
    for (const p of g.players) live.get(p.id)?.emit("faces", photos);
  }
  const app = express();
  app.use(
    "/assets",
    express.static("dist/assets", { immutable: true, maxAge: "1y" }),
  );
  app.use(express.static("dist", { dotfiles: "deny" }));
  const http = createServer(app);
  const origins = (process.env.CORS_ORIGIN || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const io = new Server(http, {
    maxHttpBufferSize: faceEncodedLength + 4096,
    cors: { origin: origins, credentials: true },
    allowRequest: (req, cb) => {
      const origin = req.headers.origin;
      cb(
        null,
        !origin ||
          origins.includes(origin) ||
          origin === "http://" + req.headers.host ||
          origin === "https://" + req.headers.host,
      );
    },
  });

  function revoke(socket: Socket) {
    socket.emit("authRequired");
    socket.disconnect(true);
  }
  const auth = installAuth(app, db, clock, origins, (digest) => {
    for (const socket of live.values())
      if (sessionDigest(socket.request) === digest) revoke(socket);
  });
  db.exec(
    "CREATE TABLE IF NOT EXISTS match_scores(account INTEGER PRIMARY KEY REFERENCES accounts(id), played INTEGER NOT NULL, wins INTEGER NOT NULL)",
  );
  const score = db.prepare(
    "INSERT INTO match_scores VALUES (?,1,?) ON CONFLICT(account) DO UPDATE SET played=played+1,wins=wins+excluded.wins",
  );
  const ranking = db.prepare(
    "SELECT a.name,s.played,s.wins FROM match_scores s JOIN accounts a ON a.id=s.account ORDER BY s.wins DESC,s.played ASC,a.id LIMIT 20",
  );
  const personal = db.prepare(
    "SELECT played,wins FROM match_scores WHERE account=?",
  );
  const chats = new Map<string, ChatLine[]>();
  // A single directed request becomes a shared friendship on acceptance.
  db.exec(`CREATE TABLE IF NOT EXISTS friendships (
    sender INTEGER NOT NULL REFERENCES accounts(id),
    recipient INTEGER NOT NULL REFERENCES accounts(id),
    accepted INTEGER NOT NULL DEFAULT 0,
    CHECK(sender <> recipient),
    PRIMARY KEY(sender,recipient));
    CREATE UNIQUE INDEX IF NOT EXISTS friend_pair ON friendships(min(sender,recipient),max(sender,recipient));
    CREATE INDEX IF NOT EXISTS friend_recipient ON friendships(recipient);`);
  const accountNamed = db.prepare("SELECT id FROM accounts WHERE canonical=?");
  const listFriends =
    db.prepare(`SELECT a.name, f.sender, f.accepted FROM friendships f
    JOIN accounts a ON a.id=CASE WHEN f.sender=? THEN f.recipient ELSE f.sender END
    WHERE f.sender=? OR f.recipient=? ORDER BY a.canonical`);
  const invite = db.prepare(
    "INSERT OR IGNORE INTO friendships(sender,recipient) VALUES(?,?)",
  );
  const accept = db.prepare(
    "UPDATE friendships SET accepted=1 WHERE sender=? AND recipient=? AND accepted=0",
  );
  const withdraw = db.prepare(
    "DELETE FROM friendships WHERE sender=? AND recipient=? AND accepted=0",
  );
  const unfriend = db.prepare(
    "DELETE FROM friendships WHERE accepted=1 AND ((sender=? AND recipient=?) OR (sender=? AND recipient=?))",
  );
  db.exec(`CREATE TABLE IF NOT EXISTS wardrobe (
    account INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    piece INTEGER NOT NULL, look TEXT NOT NULL, PRIMARY KEY(account,piece))`);
  const saveLook = db.prepare(
    "INSERT INTO wardrobe VALUES (?,?,?) ON CONFLICT(account,piece) DO UPDATE SET look=excluded.look",
  );
  const readLook = db.prepare(
    "SELECT look FROM wardrobe WHERE account=? AND piece=?",
  );
  const savedOutfits = db.prepare(
    "SELECT piece,look FROM wardrobe WHERE account=?",
  );
  // Return only to the owner's socket, never in the shared game snapshot.
  function outfitsFor(account: number) {
    return Object.fromEntries(
      savedOutfits
        .all(account)
        .map((row) => [
          Number(row.piece),
          JSON.parse(String(row.look)) as Look,
        ]),
    );
  }
  function outfitFor(account: number, piece: number): Look | undefined {
    const row = readLook.get(account, piece);
    return row ? JSON.parse(String(row.look)) : undefined;
  }
  db.exec(
    "CREATE TABLE IF NOT EXISTS equipped_skin(account INTEGER PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE, piece INTEGER NOT NULL)",
  );
  const equip = db.prepare(
    "INSERT INTO equipped_skin VALUES (?,?) ON CONFLICT(account) DO UPDATE SET piece=excluded.piece",
  );
  const currentSkin = db.prepare(
    "SELECT piece FROM equipped_skin WHERE account=?",
  );
  function equipped(account: number): Appearance {
    const piece = Number(currentSkin.get(account)?.piece ?? 0);
    const look = outfitFor(account, piece) ?? defaultLook;
    return {
      piece,
      look:
        look.gender === "default"
          ? { ...look, gender: piece === 0 || piece === 3 ? "female" : "male" }
          : look,
    };
  }
  function storeLook(account: number, piece: number, look: Look) {
    saveLook.run(account, piece, JSON.stringify(look));
    equip.run(account, piece);
  }
  // Handlers are synchronous. Publish a new snapshot only after its receipt commits.
  // Keep the last verified snapshot outside the HTTP root, including WAL changes.
  function backup() {
    if (process.env.SQLITE_BACKUP !== "1" || path === ":memory:") return;
    const temp = path + ".backup.tmp";
    try {
      rmSync(temp, { force: true });
      const { bavail, bsize } = statfsSync(path);
      const pages = Number(db.prepare("PRAGMA page_count").get()?.page_count);
      const size = Number(db.prepare("PRAGMA page_size").get()?.page_size);
      if (bavail * bsize < pages * size + 32 * 1024 ** 2)
        throw new Error("Not enough space for SQLite snapshot");
      db.prepare("VACUUM INTO ?").run(temp);
      chmodSync(temp, 0o600);
      const copy = new DatabaseSync(temp, { readOnly: true });
      try {
        if (copy.prepare("PRAGMA quick_check").get()?.quick_check !== "ok")
          throw new Error("SQLite snapshot failed quick_check");
      } finally {
        copy.close();
      }
      renameSync(temp, path + ".backup");
      console.log("SQLite backup verified");
    } catch (error) {
      console.error("SQLite backup skipped", error);
      try {
        rmSync(temp, { force: true });
      } catch {
        /* retry next startup */
      }
    }
  }
  backup();
  let nextBackup = clock() + 86_400_000;
  let timer: ReturnType<typeof setInterval> | undefined;
  const botDue = new Map<string, number>();
  const searches = new Map<string, ReturnType<typeof setTimeout>>();
  function commit(room: Room, player?: string, id?: string, dressed?: Player) {
    const g = room.game;
    g.version++;
    db.exec("BEGIN IMMEDIATE");
    try {
      if (!g.players.length) drop.run(g.code);
      else {
        const before = rooms.get(g.code)?.game.phase;
        if (
          before &&
          before !== "lobby" &&
          before !== "finished" &&
          g.phase === "finished" &&
          g.players.length >= 2 &&
          g.players.every((p) => !p.bot && room.owners[p.id])
        ) {
          for (const p of g.players)
            score.run(room.owners[p.id], Number(p.rank === 1));
        }
        if (dressed?.look)
          storeLook(room.owners[dressed.id], dressed.piece, dressed.look);
        save.run(g.code, JSON.stringify(room));
        if (player && id) record.run(g.code, player, id, g.version);
      }
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
    const previous = rooms.get(g.code)?.game;
    for (const old of previous?.players ?? []) {
      if (!g.players.some((p) => p.id === old.id)) faces.delete(old.id);
    }
    if (!g.players.length) {
      rooms.delete(g.code);
      chats.delete(g.code);
    } else rooms.set(g.code, room);
    if (g.matchUntil !== undefined && g.phase === "lobby" && g.players.length) {
      if (!searches.has(g.code))
        searches.set(
          g.code,
          setTimeout(() => tick(g.code), Math.max(0, g.matchUntil - clock())),
        );
    } else if (searches.has(g.code)) {
      clearTimeout(searches.get(g.code));
      searches.delete(g.code);
    }
    if (!rooms.size && timer) {
      clearInterval(timer);
      timer = undefined;
    } else if (rooms.size && !timer) {
      timer = setInterval(() => {
        for (const code of rooms.keys()) tick(code);
      }, 250);
    }
    if (g.players.some((p) => !p.bot && p.online) && botMove(g)) {
      const moved = g.move && g.move.seq !== previous?.move?.seq;
      const delay =
        moved && g.move
          ? Math.max(1200, travelMs(g.move.path.length) + 1000)
          : 1200;
      botDue.set(
        g.code,
        Math.max(
          botDue.get(g.code) ?? 0,
          Math.max(clock(), g.openingEndsAt ?? 0) + delay,
        ),
      );
    } else botDue.delete(g.code);
    const state = snapshot(g);
    for (const p of g.players) live.get(p.id)?.emit("state", state, clock());
  }

  function tick(code: string) {
    const room = rooms.get(code);
    if (!room) return;
    const now = clock();
    if (room.game.matchUntil !== undefined && room.game.phase === "lobby") {
      if (now >= room.game.matchUntil) {
        const next = structuredClone(room);
        begin(next.game, now);
        commit(next);
      }
      return;
    }
    const overdue = (p: Player) =>
      p.offlineAt !== null && now - p.offlineAt >= GRACE;
    const due = (g: Game) =>
      g.phase !== "lobby" &&
      g.phase !== "finished" &&
      now >= Math.min(g.deadline, g.endsAt ?? Infinity);
    const gone = room.game.players.filter(overdue);
    const { phase, players, host } = room.game;
    const humans = players.filter((p) => !p.bot);
    if (humans.every(overdue) && players.some((p) => p.bot)) {
      const abandoned = structuredClone(room);
      abandoned.game.players = [];
      commit(abandoned);
      return;
    }
    const botReady = now >= (botDue.get(code) ?? Infinity);
    if (
      !botReady &&
      !due(room.game) &&
      !gone.some(
        (p) =>
          phase === "lobby" ||
          (phase === "finished"
            ? gone.length === humans.length ||
              (p.id === host && humans.some((x) => x.online))
            : p.rank === null),
      )
    )
      return;
    const next = structuredClone(room);
    const g = next.game;
    for (const p of g.players.filter(overdue)) {
      if (g.phase === "lobby") removeGuest(next, p.id);
      else if (g.phase !== "finished" && p.rank === null) forfeit(g, p.id, now);
    }
    if (g.phase === "finished") {
      if (humans.every(overdue)) g.players = [];
      else if (g.players.some((p) => p.id === g.host && overdue(p)))
        g.host = humans.find((p) => p.online)?.id ?? g.host;
    }
    if (due(g)) expire(g, now);
    else if (botReady) {
      const move = botMove(g);
      if (move)
        act(
          g,
          move.actor,
          { ...move, id: randomUUID(), version: g.version },
          now,
        );
    }
    commit(next);
  }

  for (const row of db.prepare("SELECT body FROM rooms").all()) {
    const room: Room = JSON.parse(String(row.body));
    // A pending search has no connected participants after a restart.
    if (room.game.phase === "lobby" && room.game.matchUntil !== undefined) {
      drop.run(room.game.code);
      continue;
    }
    // Older saves may be mid-auction. No money or deed had changed hands yet.
    if ("auction" in room.game) {
      delete room.game.auction;
      if (String(room.game.phase) === "auction")
        skipPurchase(room.game, clock());
    }
    room.owners ??= {};
    if (room.game.phase === "lobby") room.game.shape = "rectangle";
    else {
      room.game.shape ??= "diamond";
      room.game.world ??= worlds[0].id;
    }
    for (const p of room.game.players) {
      if (p.bot) continue;
      if (p.piece < 0) Object.assign(p, equipped(room.owners[p.id]));
      p.online = false;
      p.offlineAt ??= clock();
    }
    commit(room);
    tick(room.game.code);
  }
  const attempts = new Map<string, { until: number; count: number }>();
  const sweep = setInterval(() => {
    if (clock() >= nextBackup) {
      backup();
      nextBackup = clock() + 86_400_000;
    }
    auth.sweep();
    for (const socket of live.values())
      if (!auth.session(sessionDigest(socket.request))) revoke(socket);
    for (const [ip, bucket] of attempts)
      if (bucket.until <= clock()) attempts.delete(ip);
  }, 60_000);
  io.on("connection", (socket) => {
    const sid = sessionDigest(socket.request);
    let code = "",
      me = "";
    let until = 0,
      count = 0;
    function handle(
      event:
        | "enter"
        | "command"
        | "face"
        | "chat"
        | "standings"
        | "wardrobe"
        | "friends",
      run: (data: any, user: { id: number; name: string }) => Reply,
    ) {
      socket.on(event, (data, ack) => {
        if (typeof ack !== "function") return;
        try {
          const now = clock();
          if (now >= until) {
            until = now + 1000;
            count = 0;
          }
          check(++count <= 20, "Thao tác quá nhanh.");
          check(
            data && typeof data === "object" && !Array.isArray(data),
            "Dữ liệu không hợp lệ.",
          );
          const user = auth.session(sid);
          if (!user) {
            ack({ authRequired: true, error: "Vui lòng đăng nhập lại." });
            return;
          }
          ack(run(data, user));
        } catch (e) {
          if (e instanceof Error && !("code" in e))
            ack({
              error: e.message,
              invalidSession: e instanceof InvalidSession,
            });
          else {
            console.error(e);
            ack({ error: "Chưa thể lưu ván." });
          }
        }
      });
    }
    handle("wardrobe", (data, user) => {
      check(!me, "Hãy đổi đồ trong phòng chờ.");
      if (data.look === undefined)
        return { appearance: equipped(user.id), outfits: outfitsFor(user.id) };
      const choice = appearance(data.piece, data.look);
      db.exec("BEGIN IMMEDIATE");
      try {
        storeLook(user.id, choice.piece, choice.look);
        db.exec("COMMIT");
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
      return { appearance: choice };
    });
    handle(
      "enter",
      (
        {
          piece,
          face,
          code: input,
          token,
          expectedName,
          quick = false,
          world,
          shape,
          capital,
          minutes,
        },
        user,
      ) => {
        if (expectedName !== undefined && expectedName !== user.name)
          return {
            authRequired: true,
            error: "Tài khoản đã thay đổi. Hãy đăng nhập lại.",
          };
        check(
          face === undefined ||
            (!token && piece !== undefined && validFace(face)),
          "Ảnh khuôn mặt không hợp lệ.",
        );
        check(!me, "Bạn đã ở trong phòng.");
        const ip = socket.handshake.address;
        let bucket = attempts.get(ip);
        if (!bucket || bucket.until <= clock())
          attempts.set(ip, (bucket = { until: clock() + 60_000, count: 0 }));
        check(++bucket.count <= 120, "Quá nhiều yêu cầu vào phòng.");
        check(
          input === undefined || (typeof input === "string" && !!input.trim()),
          "Mã phòng sai.",
        );
        let key = (input || "").trim().toUpperCase();
        let room: Room;
        check(typeof quick === "boolean", "Chế độ ghép không hợp lệ.");
        if (quick) {
          check(
            !key &&
              [token, face, world, shape, capital, minutes].every(
                (x) => x === undefined,
              ),
            "Ghép nhanh dùng thiết lập chung.",
          );
          const now = clock();
          for (const { game, owners } of rooms.values()) {
            if (game.matchUntil === undefined || game.phase === "finished")
              continue;
            check(
              !game.players.some(
                (p) => owners[p.id] === user.id && p.rank === null,
              ),
              "Bạn đang ghép hoặc chơi một ván nhanh ở cửa sổ khác.",
            );
            if (game.phase === "lobby" && now < game.matchUntil)
              key = game.code;
          }
        }
        if (key) {
          check(/^[A-Z0-9]{6}$/.test(key), "Mã phòng gồm 6 ký tự.");
          if (!quick) tick(key);
          const old = rooms.get(key);
          if (!old) throw new InvalidSession("Không tìm thấy phòng.");
          room = structuredClone(old);
        } else {
          check(!token, "Thiếu mã phòng.");
          do {
            key = newCode();
          } while (rooms.has(key));
          room = { game: lobby(key), keys: {}, owners: {} };
          if (quick) room.game.matchUntil = clock() + quickMatchMs;
          // Validate legacy lobby fields without letting old clients choose the board.
          if (capital !== undefined) {
            check(stakes.includes(capital), "Vốn không hợp lệ.");
            room.game.capital = capital;
          }
          if (minutes !== undefined) {
            check(limits.includes(minutes), "Thời lượng không hợp lệ.");
            room.game.minutes = minutes;
          }
          if (shape !== undefined) {
            check(
              typeof shape === "string" && Object.hasOwn(boardShapes, shape),
              "Kiểu bàn không hợp lệ.",
            );
          }
          if (world !== undefined) {
            check(
              worlds.some((w) => w.id === world),
              "Bản đồ không hợp lệ.",
            );
          }
        }
        const g = room.game;
        let player: Player;
        if (token !== undefined && token !== null) {
          if (typeof token !== "string" || token.length !== 43)
            throw new InvalidSession("Phiên không hợp lệ.");
          const digest = hash(token);
          const seat = g.players.find((p) => room.keys[p.id] === digest);
          if (!seat) throw new InvalidSession("Phiên đã hết hạn.");
          check(
            room.owners[seat.id] === undefined ||
              room.owners[seat.id] === user.id,
            "Ghế này thuộc tài khoản khác.",
          );
          // Bind legacy seats only when the original token is presented.
          if (room.owners[seat.id] === undefined) {
            check(
              !Object.values(room.owners).includes(user.id),
              "Bạn đã có ghế trong phòng này.",
            );
            room.owners[seat.id] = user.id;
            seat.name = user.name;
          }
          player = seat;
          player.online = true;
          player.offlineAt = null;
        } else {
          check(
            quick || g.matchUntil === undefined,
            "Hãy dùng Ghép nhanh để tìm trận.",
          );
          check(
            g.phase === "lobby" && g.players.length < 4,
            "Phòng đã đầy hoặc ván đã bắt đầu.",
          );
          check(
            !Object.values(room.owners).includes(user.id),
            "Bạn đã có ghế trong phòng này. Dùng thiết bị đã tham gia để quay lại.",
          );
          check(
            piece === undefined ||
              (Number.isInteger(piece) && piece >= 0 && piece < 8),
            "Hãy chọn nhân vật.",
          );
          const choice =
            piece === undefined || quick
              ? equipped(user.id)
              : { piece, look: outfitFor(user.id, piece) };
          const color = [0, 1, 2, 3].find(
            (v) => !g.players.some((p) => p.color === v),
          )!;
          player = {
            id: randomUUID(),
            name: user.name,
            ...choice,
            color,
            online: true,
            ready: quick,
            offlineAt: null,
            cash: 0,
            pos: 0,
            jail: null,
            rank: null,
          };
          g.players.push(player);
          g.host ||= player.id;
          token = randomBytes(32).toString("base64url");
          room.keys[player.id] = hash(token);
          room.owners[player.id] = user.id;
          if (quick && g.players.length === 4) begin(g, clock());
        }
        commit(room);
        code = key;
        me = player.id;
        const old = live.get(me);
        live.set(me, socket);
        if (old) {
          old.emit("replaced");
          old.disconnect(true);
        }
        if (face) faces.set(me, face);
        shareFaces(g);
        socket.emit("chatHistory", chats.get(code) ?? []);
        return {
          state: snapshot(g),
          token,
          me,
          now: clock(),
          outfits: outfitsFor(user.id),
        };
      },
    );

    handle("friends", ({ action, name }, { id }) => {
      socket.join("friends:" + id);
      if (action !== "list") {
        check(
          typeof name === "string" && name.length <= 64,
          "Tên tài khoản không hợp lệ.",
        );
        const target = accountNamed.get(
          name.normalize("NFC").trim().toLowerCase(),
        );
        check(target, "Không tìm thấy tài khoản này.");
        const other = Number(target.id);
        check(other !== id, "Hãy nhập tên của người khác.");
        let changed;
        switch (action) {
          case "send":
            check(
              invite.run(id, other).changes,
              "Đã là bạn bè hoặc đã có lời mời.",
            );
            changed = true;
            break;
          case "accept":
            changed = accept.run(other, id).changes;
            break;
          case "reject":
            changed = withdraw.run(other, id).changes;
            break;
          case "cancel":
            changed = withdraw.run(id, other).changes;
            break;
          case "remove":
            changed = unfriend.run(id, other, other, id).changes;
            break;
          default:
            throw new Error("Thao tác không hợp lệ.");
        }
        check(changed, "Danh sách đã thay đổi. Hãy mở lại Bạn bè.");
        // Push only an invalidation. Fetching any names requires a valid session.
        socket.to(["friends:" + id, "friends:" + other]).emit("friendsChanged");
      }
      const friends: NonNullable<Reply["friends"]> = {
        incoming: [],
        outgoing: [],
        accepted: [],
      };
      for (const row of listFriends.all(id, id, id)) {
        const group = row.accepted
          ? "accepted"
          : row.sender === id
            ? "outgoing"
            : "incoming";
        friends[group].push(String(row.name));
      }
      return { friends };
    });
    handle("standings", (_, user) => {
      const mine = personal.get(user.id);
      return {
        standings: {
          mine: {
            name: user.name,
            played: Number(mine?.played ?? 0),
            wins: Number(mine?.wins ?? 0),
          },
          top: ranking.all() as Score[],
        },
      };
    });
    let nextMessage = 0;
    handle("chat", ({ text, target }, user) => {
      const room = rooms.get(code);
      check(
        room && live.get(me) === socket && room.owners[me] === user.id,
        "Bạn đã rời phòng.",
      );
      const lines = chats.get(code) ?? [];
      if (text === undefined) return { chat: lines };
      check(
        typeof text === "string" && text.length <= 180 && text.trim(),
        "Tin nhắn cần từ 1 đến 180 ký tự.",
      );
      if (target !== undefined) {
        check(
          room.game.phase !== "lobby" &&
            room.game.phase !== "finished" &&
            target !== me &&
            room.game.players.some((p) => p.id === target) &&
            throwables.includes(text),
          "Hãy chọn món đồ và một người khác trong ván.",
        );
      }
      check(clock() >= nextMessage, "Chờ một chút rồi gửi nhé.");
      nextMessage = clock() + 800;
      const line: ChatLine = {
        ...(target !== undefined ? { target } : {}),
        sender: me,
        name: user.name,
        text: text.trim().replace(/\s+/g, " "),
        id: randomUUID(),
      };
      lines.push(line);
      if (lines.length > 40) lines.shift();
      chats.set(code, lines);
      for (const p of room.game.players)
        live.get(p.id)?.emit("chatLine", code, line);
      return {};
    });
    let nextPhoto = 0;
    handle("face", ({ face }, user) => {
      const room = rooms.get(code);
      check(
        room &&
          live.get(me) === socket &&
          room.owners[me] === user.id &&
          room.game.phase === "lobby" &&
          room.game.matchUntil === undefined,
        "Chỉ đổi ảnh trong phòng chờ.",
      );
      check(
        room.game.players.some((p) => p.id === me && p.piece >= 0),
        "Hãy chọn nhân vật trước khi gắn ảnh.",
      );
      check(face === null || validFace(face), "Ảnh khuôn mặt không hợp lệ.");
      if (face === null) faces.delete(me);
      else {
        check(clock() >= nextPhoto, "Đợi một chút rồi đổi ảnh nhé.");
        nextPhoto = clock() + 1000;
        faces.set(me, face);
      }
      shareFaces(room.game);
      return {};
    });
    handle("command", (c: Command, user) => {
      check(me && live.get(me) === socket, "Phiên không hợp lệ.");
      check(
        typeof c.id === "string" &&
          c.id.length > 0 &&
          c.id.length <= 96 &&
          Number.isSafeInteger(c.version) &&
          (c.index === undefined ||
            (Number.isInteger(c.index) && c.index >= 0 && c.index < 40)),
        "Lệnh không hợp lệ.",
      );
      tick(code);
      const room = structuredClone(rooms.get(code));
      const p = room?.game.players.find((x) => x.id === me);
      check(room && p && room.owners[me] === user.id, "Bạn đã rời phòng.");
      if (receipt.get(code, me, c.id))
        return { state: snapshot(room.game), now: clock() };
      check(
        c.version === room.game.version ||
          (c.action === "leave" && p.rank !== null) ||
          (room.game.matchUntil !== undefined &&
            room.game.phase === "lobby" &&
            (c.action === "leave" || c.action === "piece")),
        "Ván vừa thay đổi, vui lòng thử lại.",
      );
      command(room, p, c, clock());
      if (c.action === "piece") p.look = outfitFor(user.id, p.piece);
      commit(room, me, c.id, c.action === "dress" ? p : undefined);
      if (c.action === "leave") {
        live.delete(me);
        code = me = "";
        return {};
      }
      return { state: snapshot(room.game), now: clock() };
    });
    socket.on("disconnect", () => {
      if (live.get(me) !== socket) return;
      live.delete(me);
      const room = structuredClone(rooms.get(code));
      const p = room?.game.players.find((x) => x.id === me);
      if (room && p) {
        if (room.game.phase === "lobby" && room.game.matchUntil !== undefined)
          removeGuest(room, me);
        else {
          p.online = false;
          p.offlineAt = clock();
        }
        commit(room);
      }
    });
  });

  return {
    http,
    tick,
    async close() {
      clearInterval(sweep);
      await io.close();
      for (const alarm of searches.values()) clearTimeout(alarm);
      clearInterval(timer);
      db.close();
    },
  };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const server = createGameServer();
  const port = Number(process.env.PORT || 3000);
  server.http.listen(port, process.env.HOST || "0.0.0.0", () =>
    console.log("Sẵn sàng tại cổng", port),
  );
}
