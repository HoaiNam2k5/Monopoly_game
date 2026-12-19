import test from "node:test";
import assert from "node:assert/strict";
import type { ChatLine } from "./shared.ts";
import { once } from "node:events";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { io, type Socket } from "socket.io-client";
import { createGameServer } from "./server.ts";
import { faceEncodedLength, openingMs, worlds } from "./shared.ts";
import { config } from "./data.ts";
import type { State, Reply, Action, Game } from "./shared.ts";
import { randomUUID } from "node:crypto";

test("2–4 phiên, phục hồi, giới hạn lượt và ván mới", async (t) => {
  const dir = mkdtempSync(join(process.cwd(), ".test-game-"));
  const file = join(dir, "data.sqlite");
  const until = (condition: () => boolean) =>
    t.waitFor(() => assert.ok(condition()));
  let now = Date.now();
  let server = createGameServer(file, () => now);
  const connections: Socket[] = [];
  t.after(async () => {
    connections.forEach((s) => s.disconnect());
    await server.close();
    rmSync(dir, { recursive: true });
  });
  async function listen() {
    server.http.listen(0, "127.0.0.1");
    await once(server.http, "listening");
  }
  await listen();
  const cookies = new Map<string, string>();
  const password: string = randomUUID();
  async function api(
    route: string,
    name?: string,
    pass = password,
    cookie = "",
    origin = "",
  ) {
    const addr = server.http.address();
    assert.ok(addr && typeof addr === "object");
    return fetch("http://127.0.0.1:" + addr.port + "/api/" + route, {
      method: route === "me" ? "GET" : "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookie,
        Origin: origin,
      },
      body:
        route === "me" ? undefined : JSON.stringify({ name, password: pass }),
    });
  }
  async function enter(
    name: string,
    code?: string,
    token?: string,
    piece: number | null = 0,
    world?: string,
    shape?: string,
    options?: { capital?: number; minutes?: number; quick?: boolean },
  ) {
    const addr = server.http.address();
    assert.ok(addr && typeof addr === "object");
    if (name && !cookies.has(name)) {
      const response = await api("register", name);
      assert.ok(response.ok);
      const cookie = response.headers.get("set-cookie")!;
      assert.match(cookie, /HttpOnly/);
      assert.match(cookie, /SameSite=Lax/);
      cookies.set(name, cookie.split(";")[0]);
    }
    const s = io("http://127.0.0.1:" + addr.port, {
      extraHeaders: { Cookie: cookies.get(name) ?? "" },
      forceNew: true,
      transports: ["websocket"],
      reconnection: false,
      timeout: 2000,
    });
    connections.push(s);
    // Another seat can join before the first acknowledgement resolves.
    let latest: State | undefined;
    const capture = (state: State) => (latest = state);
    s.on("state", capture);
    const r: Reply = await s.timeout(3000).emitWithAck("enter", {
      name: "Tên giả",
      code,
      token,
      piece: piece ?? undefined,
      world,
      shape,
      ...options,
    });
    const client = {
      name,
      s,
      state: latest ?? r.state!,
      me: r.me!,
      token: r.token!,
      error: r.error,
      invalidSession: r.invalidSession,
    };
    s.off("state", capture);
    s.on("state", (state: State) => (client.state = state));
    return client;
  }
  type Client = Awaited<ReturnType<typeof enter>>;
  const request = (
    c: Client,
    action: Action,
    id: string = randomUUID(),
    version = c.state.version,
    index?: number,
  ): Promise<Reply> =>
    c.s.timeout(3000).emitWithAck("command", { id, version, action, index });
  const run = async (
    c: Client,
    action: Action,
    version: number,
    id?: string,
  ) => {
    const reply = await request(c, action, id, version);
    assert.equal(reply.error, undefined);
    return reply.state!;
  };
  await t.test(
    "Vào phòng có sẵn nhân vật và dùng trùng skin, màu ghế vẫn riêng",
    async () => {
      const a = await enter("Na", undefined, undefined, null);
      const b = await enter("Nhi", a.state.code, undefined, null);
      assert.equal(b.state.shape, "rectangle");
      assert.deepEqual(
        b.state.players.map((p) => p.piece),
        [0, 0],
      );
      assert.ok(b.state.players.every((p) => p.look?.gender === "male"));
      const aReady = await run(a, "ready", b.state.version);
      assert.ok(aReady.players[0].ready);
      assert.ok(
        (await request(b, "color", undefined, aReady.version, 0)).error,
      );
      const one = await request(a, "piece", undefined, aReady.version, 3);
      const two = await request(b, "piece", undefined, one.state!.version, 3);
      assert.deepEqual(
        two.state!.players.map((p) => p.piece),
        [3, 3],
      );
      assert.deepEqual(
        two.state!.players.map((p) => p.color),
        [0, 1],
      );
      await run(b, "leave", two.state!.version);
      await until(() => a.state.players.length === 1);
      await run(a, "leave", a.state.version);
    },
  );
  await t.test("Tủ đồ lưu riêng từng tài khoản và nhân vật", async () => {
    const a = await enter("Na", undefined, undefined, null);
    const b = await enter("Nhi", a.state.code, undefined, 1);
    const look = { gender: "female", outfit: 1, dice: 2, house: 3 };
    const dress = (version: number, style: object = look): Promise<Reply> =>
      a.s.timeout(3000).emitWithAck("command", {
        id: randomUUID(),
        version,
        action: "dress",
        look: style,
      });

    const selected = await request(a, "piece", undefined, b.state.version, 0);
    const ready = await run(a, "ready", selected.state!.version);
    for (const patch of [
      { gender: "x" },
      { outfit: -1 },
      { dice: 8 },
      { outfit: 8 },
      { house: 0.5 },
      { house: 5 },
      { ship: -1 },
      { ship: 4 },
      { ship: 1.5 },
      { ship: "1" },
      { ship: null },
    ])
      assert.match(
        (await dress(ready.version, { ...look, ...patch })).error!,
        /không hợp lệ/,
      );
    const saved = await dress(ready.version, { ...look, unexpected: true });
    assert.equal(saved.state!.players[0].ready, false);
    await until(() => b.state.version === saved.state!.version);
    assert.deepEqual(b.state.players[0].look, look);
    assert.equal(b.state.players[1].look, undefined);
    const other = await request(a, "piece", undefined, saved.state!.version, 2);
    assert.equal(other.state!.players[0].look, undefined);
    const back = await request(a, "piece", undefined, other.state!.version, 0);
    assert.deepEqual(back.state!.players[0].look, look);
    await run(a, "leave", back.state!.version);
    await until(() => b.state.players.length === 1);
    const samePiece = await request(b, "piece", undefined, b.state.version, 0);
    assert.equal(samePiece.state!.players[0].look, undefined);
    await run(b, "leave", samePiece.state!.version);
    const next = await enter("Na");
    assert.deepEqual(next.state.players[0].look, look);
    await run(next, "leave", next.state.version);
    const choice = {
      piece: 6,
      look: { gender: "female", outfit: 7, dice: 7, house: 4, ship: 3 },
    };
    const change = (data: object): Promise<Reply> =>
      next.s.timeout(3000).emitWithAck("wardrobe", data);
    assert.ok((await change({ ...choice, piece: 8 })).error);
    assert.deepEqual((await change(choice)).appearance, choice);
    const wardrobe = await change({});
    assert.deepEqual(wardrobe.outfits?.[0], look);
    assert.deepEqual(wardrobe.outfits?.[choice.piece], choice.look);
    const restored = await enter("Na", undefined, undefined, null);
    assert.equal(restored.state.players[0].piece, 6);
    assert.deepEqual(restored.state.players[0].look, choice.look);
    assert.ok(
      (await restored.s.timeout(3000).emitWithAck("wardrobe", choice)).error,
    );
    await run(restored, "leave", restored.state.version);
  });
  await t.test("Bot, quyền chủ phòng, đồng bộ cảnh và khôi phục", async () => {
    assert.match(
      (await enter("Solo", undefined, undefined, 0, "space", "constructor"))
        .error!,
      /Kiểu bàn/,
    );
    const host = await enter(
      "Solo",
      undefined,
      undefined,
      0,
      "space",
      "octagon",
    );
    const code = host.state.code;
    const change = async (c: Client, action: Action, index?: number) => {
      const r = await request(c, action, undefined, c.state.version, index);
      assert.equal(r.error, undefined);
      return r.state!;
    };
    assert.equal(host.state.world, undefined);
    await change(host, "addBot");
    const guest = await enter(
      "Khách bot",
      code,
      undefined,
      1,
      "dragon",
      "circle",
    );
    assert.equal(guest.state.shape, "rectangle");
    assert.equal(guest.state.world, undefined);
    await until(() => host.state.version === guest.state.version);
    for (const action of ["addBot", "removeBot"] as const)
      assert.match(
        (await request(guest, action, undefined, guest.state.version, 1))
          .error!,
        /chủ phòng/,
      );
    assert.ok(
      (await request(host, "world", undefined, host.state.version, 4)).error,
    );
    assert.ok(
      (await request(host, "removeBot", undefined, host.state.version, 2))
        .error,
    );
    assert.ok(
      (await request(host, "world", undefined, host.state.version, 3)).error,
    );
    await request(host, "leave");
    await until(() => guest.state.host === guest.me);
    await change(guest, "addBot");
    const full = await change(guest, "addBot");
    assert.equal(new Set(full.players.map((p) => p.piece)).size, 4);
    assert.equal(new Set(full.players.map((p) => p.color)).size, 4);
    assert.ok((await request(guest, "addBot")).error);
    await change(guest, "removeBot", 3);
    await change(guest, "removeBot", 2);
    await change(guest, "ready");
    const start = await change(guest, "start");
    assert.ok(worlds.some((w) => w.id === start.world));
    assert.equal(start.shape, "rectangle");
    assert.equal(start.players.filter((p) => p.bot).length, 1);
    assert.equal(start.phase, "roll");
    assert.equal(start.openingEndsAt, now + openingMs);
    assert.equal(start.deadline, now + openingMs + config.duration);
    now += openingMs - 1;
    server.tick(code);
    assert.equal(guest.state.version, start.version);
    now++;
    assert.ok((await request(guest, "addBot")).error);
    await server.close();
    server = createGameServer(file, () => now);
    await listen();
    const back = await enter(guest.name, code, guest.token);
    assert.equal(back.state.shape, "rectangle");
    assert.equal(back.state.world, start.world);
    assert.ok(back.state.players.find((p) => p.bot)?.online);
    assert.ok(
      (await request(back, "world", undefined, back.state.version, 1)).error,
    );
    assert.equal(back.state.world, start.world);
    // Advance a human timeout if necessary, then give the bot time to act.
    for (let i = 0; i < 10 && back.state.turn === back.me; i++) {
      const version = back.state.version;
      now = back.state.deadline + 1;
      server.tick(code);
      await until(() => back.state.version > version);
    }
    const before = back.state.version;
    assert.notEqual(back.state.turn, back.me);
    now += 5100; // Includes the longest pawn animation and bot reaction.
    server.tick(code);
    await until(() => back.state.version > before);
    back.s.disconnect();
    await until(() => {
      const db = new DatabaseSync(file, { readOnly: true });
      try {
        const row = db.prepare("SELECT body FROM rooms WHERE code=?").get(code);
        return JSON.parse(String(row?.body)).game.players.some(
          (p: { online: boolean }) => !p.online,
        );
      } finally {
        db.close();
      }
    });
    now += 120001;
    server.tick(code);
    assert.ok((await enter(guest.name, code, guest.token)).invalidSession);
  });
  await t.test(
    "Đầu hàng chỉ áp dụng cho chính người gửi và được đặt lại khi chơi lại",
    async () => {
      const host = await enter(
        "Cờ trắng",
        undefined,
        undefined,
        0,
        undefined,
        undefined,
        { capital: 2000, minutes: 20 },
      );
      assert.ok((await request(host, "surrender")).error);
      const guest = await enter("Đối thủ", host.state.code, undefined, 1);
      let state = await run(guest, "ready", guest.state.version);
      state = await run(host, "ready", state.version);
      state = await run(host, "start", state.version);
      assert.equal(state.endsAt, now + openingMs + 1200000);
      assert.ok(state.players.every((p) => p.cash === 2000));
      const chat = new Promise<[string, { name: string; text: string }]>(
        (resolve) =>
          guest.s.once("chatLine", (code, line) => resolve([code, line])),
      );
      const sent = await host.s
        .timeout(2000)
        .emitWithAck("chat", { text: " Chào phòng ", name: "giả" });
      assert.ok(!sent.error);
      const [roomId, line] = await chat;
      assert.equal(roomId, state.code);
      assert.equal(line.name, host.name);
      assert.equal(line.text, "Chào phòng");
      const toss = (target: string, text = "🍅") =>
        guest.s.timeout(2000).emitWithAck("chat", { target, text });
      assert.ok((await toss(guest.me)).error);
      assert.ok((await toss("ngoài phòng")).error);
      assert.ok((await toss(host.me, "món đồ lạ")).error);
      const received = new Promise<ChatLine>((resolve) =>
        host.s.once("chatLine", (_, line) => resolve(line)),
      );
      assert.ok(!(await toss(host.me)).error);
      const tomato = await received;
      assert.equal(tomato.sender, guest.me);
      assert.equal(tomato.target, host.me);
      assert.equal(tomato.text, "🍅");
      assert.ok((await toss(host.me)).error);
      assert.ok(
        (await host.s.timeout(2000).emitWithAck("chat", { text: "spam" }))
          .error,
      );
      const quit = randomUUID();
      const result = await run(host, "surrender", state.version, quit);
      assert.equal(result.phase, "finished");
      assert.equal(result.turn, guest.me);
      assert.equal(
        result.players.find((p) => p.id === host.me)?.surrendered,
        true,
      );
      assert.equal(
        (await run(host, "surrender", state.version, quit)).version,
        result.version,
      );
      assert.ok(
        (await request(guest, "surrender", undefined, result.version)).error,
      );
      const scores = await guest.s.timeout(2000).emitWithAck("standings", {});
      assert.deepEqual(scores.standings.mine, {
        name: guest.name,
        played: 1,
        wins: 1,
      });
      state = await run(host, "reset", result.version);
      assert.equal(state.minutes, 20);
      assert.equal(state.endsAt, undefined);
      assert.equal(state.openingEndsAt, undefined);
      assert.ok(state.players.every((p) => p.rank === null && !p.surrendered));
      state = await run(host, "ready", state.version);
      state = await run(guest, "ready", state.version);
      state = await run(host, "start", state.version);
      assert.notEqual(state.world, result.world);
      assert.ok(worlds.some((w) => w.id === state.world));
      assert.equal(state.shape, "rectangle");
      now = state.endsAt!;
      server.tick(state.code);
      await until(
        () =>
          host.state.phase === "finished" && host.state.version > state.version,
      );
      assert.equal(host.state.timedOut, true);
      assert.equal(host.state.turn, state.players[0].id);
      const after = await guest.s.timeout(2000).emitWithAck("standings", {});
      assert.equal(after.standings.mine.played, 2);
      assert.equal(
        after.standings.mine.wins,
        1 + Number(host.state.turn === guest.me),
      );
      state = await run(host, "reset", host.state.version);
      await run(guest, "leave", state.version);
      await until(() => host.state.players.length === 1);
      await run(host, "leave", host.state.version);
    },
  );
  await t.test(
    "Ván lưu giữa phiên đấu giá cũ chuyển lượt, không thu tiền hay cấp sổ",
    async () => {
      const host = await enter("Cải Xanh");
      const code = host.state.code;
      const guest = await enter("Bắp Cải", code);
      let state = await run(host, "ready", guest.state.version);
      state = await run(guest, "ready", state.version);
      state = await run(host, "start", state.version);
      now += openingMs;
      await server.close();
      const db = new DatabaseSync(file);
      try {
        const row = db.prepare("SELECT body FROM rooms WHERE code=?").get(code);
        const room = JSON.parse(String(row!.body));
        room.game.phase = "auction";
        room.game.players[0].pos = 3;
        room.game.auction = {
          index: 3,
          bid: 50,
          leader: state.players[1].id,
          passed: [],
        };
        room.game.deadline = now + 20000;
        db.prepare("UPDATE rooms SET body=? WHERE code=?").run(
          JSON.stringify(room),
          code,
        );
      } finally {
        db.close();
      }
      server = createGameServer(file, () => now);
      await listen();
      const back = await enter(host.name, code, host.token);
      assert.equal(back.state.phase, "roll");
      assert.equal(back.state.turn, state.players[1].id);
      assert.equal(back.state.deadline, now + config.duration);
      assert.equal("auction" in back.state, false);
      assert.equal(back.state.properties[3], undefined);
      assert.deepEqual(
        back.state.players.map((p) => p.cash),
        state.players.map((p) => p.cash),
      );
      for (const action of ["bid", "pass"]) {
        const reply: Reply = await back.s.timeout(3000).emitWithAck("command", {
          action,
          id: randomUUID(),
          version: back.state.version,
          amount: 55,
        });
        assert.ok(reply.error);
      }
      await run(back, "surrender", back.state.version);
    },
  );
  for (const count of [2, 3]) {
    await t.test("Phòng " + count + " người", async () => {
      const host = await enter("Chủ " + count);
      let current = await run(host, "ready", host.state.version);
      assert.ok(
        (await request(host, "start", undefined, current.version)).error,
      );
      const guests = [];
      for (let i = 1; i < count; i++) {
        const guest = await enter(
          "Khách " + count + i,
          current.code,
          undefined,
          i,
        );
        guests.push(guest);
        current = guest.state;
        assert.ok(
          (await request(host, "start", undefined, current.version)).error,
        );
        current = await run(guest, "ready", current.version);
      }
      assert.ok(
        (await request(guests[0], "start", undefined, current.version)).error,
      );
      current = await run(host, "start", current.version);
      assert.equal(current.phase, "roll");
      assert.equal(current.players.length, count);
      assert.ok(current.players.some((p) => p.id === current.turn));
      for (const guest of guests) guest.s.disconnect();
      await until(
        () => host.state.players.filter((p) => p.online).length === 1,
      );
      now += 120_001;
      server.tick(current.code);
      await until(() => host.state.phase === "finished");
      assert.equal(host.state.players.find((p) => p.id === host.me)?.rank, 1);
      assert.deepEqual(
        host.state.players.map((p) => p.rank).sort(),
        count === 2 ? [1, 2] : [1, 2, 3],
      );
      const reset = await run(host, "reset", host.state.version);
      await run(host, "leave", reset.version);
    });
  }
  assert.ok((await enter("")).error);
  assert.equal((await api("register", "Mèo", "short")).status, 400);
  assert.equal(
    (await api("register", "Mèo", password, "", "https://example.org")).status,
    403,
  );
  const first = await enter("Mèo");
  assert.equal(first.state.players[0].name, "Mèo");
  assert.equal((await api("register", "MÈO")).status, 409);
  assert.equal((await api("login", "Mèo", randomUUID())).status, 401);
  const logged = await api("login", "MÈO");
  assert.ok(logged.ok);
  const cookie = logged.headers.get("set-cookie")!.split(";")[0];
  assert.equal(
    (await (await api("me", undefined, password, cookie)).json()).name,
    "Mèo",
  );
  await api("logout", undefined, password, cookie);
  assert.equal(
    (await (await api("me", undefined, password, cookie)).json()).name,
    null,
  );
  const code = first.state.code;
  const other = await enter("Sóc");
  const clients = [first];
  const mismatch = await enter("Gà", code, first.token);
  assert.ok(mismatch.error);
  assert.ok(!mismatch.invalidSession);
  assert.ok((await enter("Mèo", code, undefined, 2)).error);
  assert.ok((await enter("Gà", code, undefined, 8)).error);

  for (const name of ["Gà", "Vịt", "Cá"])
    clients.push(await enter(name, code, undefined, clients.length));
  let state = clients.at(-1)!.state;
  const changeFace = (face: string | null): Promise<Reply> =>
    clients[2].s.timeout(3000).emitWithAck("face", { face });
  const pixels = "ABCD".repeat(faceEncodedLength / 4);
  let leaked = false;
  other.s.on("faces", () => (leaked = true));
  assert.ok((await changeFace("data:image/svg+xml,invalid")).error);
  let updated: Record<string, string> | undefined;
  first.s.once("faces", (photos) => (updated = photos));
  assert.equal((await changeFace(pixels)).error, undefined);
  await until(() => !!updated);
  assert.deepEqual(updated, { [clients[2].me]: pixels });
  assert.ok((await enter("Thỏ", code)).error);
  assert.ok((await enter("Mèo", code, other.token)).error);
  assert.ok((await request(first, "start", undefined, state.version)).error);
  assert.ok((await request(first, "piece", undefined, state.version, 8)).error);
  state = (await request(first, "piece", undefined, state.version, 7)).state!;
  assert.equal(state.players[0].piece, 7);
  for (const c of clients) state = await run(c, "ready", state.version);
  state = await run(first, "start", state.version);
  assert.equal(other.state.version, 1);
  assert.equal(leaked, false);
  assert.ok((await changeFace(null)).error);
  assert.ok(!JSON.stringify(state).includes(pixels));
  assert.ok(!("decks" in state) && !("keys" in state));
  const current = () => clients.find((c) => c.me === state.turn)!;
  const wrong = clients.find((c) => c.me !== state.turn)!;
  assert.ok((await request(wrong, "roll", undefined, state.version)).error);
  assert.ok(
    (await request(current(), "roll", undefined, state.version - 1)).error,
  );
  const cmdId = randomUUID();
  const turn = current();
  const before = state.version;
  // Both dice land on one. Tile 2 draws a card regardless of shuffle.
  const dice = t.mock.method(crypto, "getRandomValues", (array: Uint32Array) =>
    array.fill(0),
  );
  state = await run(turn, "roll", before, cmdId);
  dice.mock.restore();
  assert.deepEqual(await run(turn, "roll", before, cmdId), state);
  await until(() => clients.every((c) => c.state.version === state.version));
  clients.forEach((c) => assert.deepEqual(c.state, state));
  const retry = { id: cmdId, version: before, me: turn.me };
  assert.ok(state.card);
  const saved = () => {
    const db = new DatabaseSync(file, { readOnly: true });
    try {
      return JSON.parse(
        String(
          db.prepare("SELECT body FROM rooms WHERE code=?").get(code)!.body,
        ),
      ).game as Game;
    } finally {
      db.close();
    }
  };
  await server.close();
  const original = saved();
  assert.ok(!JSON.stringify(original).includes(pixels));
  server = createGameServer(file, () => now);
  await listen();
  for (const [i, c] of clients.entries())
    clients[i] = await enter(c.name, code, c.token);
  state = clients.at(-1)!.state;
  assert.deepEqual(state.card, original.card);
  assert.deepEqual(saved().decks, original.decks);
  for (const p of original.players) {
    const x = state.players.find((x) => x.id === p.id)!;
    assert.equal(x.cash, p.cash);
    assert.equal(x.pos, p.pos);
  }
  assert.deepEqual(
    await run(
      clients.find((c) => c.me === retry.me)!,
      "roll",
      retry.version,
      retry.id,
    ),
    state,
  );
  const previous = clients[0];
  const replaced = new Promise<void>((resolve) =>
    previous.s.once("replaced", () => resolve()),
  );
  clients[0] = await enter("Mèo", code, previous.token);
  await replaced;
  assert.equal(previous.me, clients[0].me);
  now = state.deadline + 1;
  server.tick(code);
  assert.ok(saved().deadline > now);
  const survivor = clients[1];
  for (const c of clients) if (c !== survivor) c.s.disconnect();
  await until(
    () => survivor.state.players.filter((p) => p.online).length === 1,
  );
  now += 120001;
  server.tick(code);
  await until(
    () =>
      survivor.state.phase === "finished" &&
      survivor.state.host === survivor.me,
  );
  assert.equal(
    survivor.state.players.find((p) => p.id === survivor.me)?.rank,
    1,
  );
  const fresh = await run(survivor, "reset", survivor.state.version);
  assert.equal(fresh.phase, "lobby");
  assert.equal(fresh.card, null);
  assert.deepEqual(saved().decks.luck.draw, []);
  assert.deepEqual(fresh.properties, {});
  const second = await enter("Bạn mới", code, undefined, 4);
  await run(survivor, "leave", second.state.version);
  await until(() => second.state.host === second.me);
  assert.ok((await enter("Mèo", code, survivor.token)).error);
  const rematch = [
    second,
    await enter("Tí", code, undefined, 5),
    await enter("Tèo", code, undefined, 6),
    await enter("Tố", code, undefined, 7),
  ];
  state = rematch.at(-1)!.state;
  for (const c of rematch) state = await run(c, "ready", state.version);
  state = await run(second, "start", state.version);
  assert.ok(
    state.players.every(
      (p) => p.cash === 1500 && p.pos === 0 && p.rank === null,
    ),
  );
  assert.equal(
    saved().decks.luck.draw.length,
    original.decks.luck.draw.length + 1,
  );
  assert.deepEqual(saved().decks.luck.discard, []);
  await server.close();
  now = state.deadline + 1;
  server = createGameServer(file, () => now);
  await listen();
  assert.ok(saved().deadline > now);
  assert.ok(saved().move);

  const quick = (name: string) =>
    enter(name, undefined, undefined, null, undefined, undefined, {
      quick: true,
    });
  await t.test(
    "Ghép nhanh tách phòng mời, hủy và mất kết nối trả ghế ngay",
    async () => {
      const a = await quick("Na");
      const { code, version, matchUntil } = a.state;
      assert.equal(matchUntil, now + 10000);
      assert.ok((await quick("Na")).error);
      assert.ok((await enter("Nhi", code)).error);
      assert.ok((await request(a, "addBot")).error);
      assert.ok((await request(a, "ready")).error);
      now += 3500;
      const b = await quick("Nhi");
      assert.equal(b.state.matchUntil, matchUntil);
      assert.equal(b.state.code, code);
      assert.ok((await request(a, "start", undefined, b.state.version)).error);
      await run(a, "leave", version);
      await until(() => b.state.host === b.me);
      const c = await quick("Na");
      c.s.disconnect();
      await until(() => b.state.players.length === 1);
      await run(b, "leave", b.state.version);
      assert.ok((await enter("Nhi", code, b.token)).invalidSession);
    },
  );
  await t.test(
    "Ghép nhanh chờ đúng 10 giây, bù ba bot, giữ chỗ khi tải lại trong ván",
    async () => {
      const a = await quick("Na");
      const { code } = a.state;
      now += 9999;
      server.tick(code);
      const changed = await request(
        a,
        "piece",
        undefined,
        a.state.version,
        (a.state.players[0].piece + 1) % 8,
      );
      assert.equal(changed.state?.phase, "lobby");
      assert.ok(changed.state?.players[0].ready);
      now++;
      const late = await quick("Nhi");
      assert.notEqual(late.state.code, code);
      await run(late, "leave", late.state.version);
      server.tick(code);
      await until(() => a.state.phase === "roll");
      assert.equal(a.state.shape, "rectangle");
      assert.ok(worlds.some((w) => w.id === a.state.world));
      assert.equal(a.state.openingEndsAt, now + openingMs);
      assert.equal(a.state.players.filter((p) => p.bot).length, 3);
      assert.equal(new Set(a.state.players.map((p) => p.piece)).size, 4);
      assert.ok((await request(a, "leave")).error);
      const restored = await enter("Na", code, a.token);
      assert.equal(restored.me, a.me);
      assert.equal(restored.state.phase, "roll");
    },
  );
  await t.test(
    "Ghép đủ bốn người vào ngay, người thứ năm sang trận khác",
    async () => {
      const clients = await Promise.all(
        ["Tí", "Tèo", "Tố", "Bạn mới"].map(quick),
      );
      for (const c of clients) assert.equal(c.error, undefined);
      await until(() => clients.every((c) => c.state.phase === "roll"));
      const g = clients[0].state;
      assert.equal(g.shape, "rectangle");
      assert.ok(worlds.some((w) => w.id === g.world));
      assert.ok(
        clients.every(
          (c) =>
            c.state.code === g.code &&
            c.state.world === g.world &&
            c.state.shape === g.shape,
        ),
      );
      assert.equal(new Set(g.players.map((p) => p.color)).size, 4);
      assert.ok(g.players.every((p) => p.piece === 0));
      assert.ok(g.players.every((p) => !p.bot));
      assert.equal(g.openingEndsAt, now + openingMs);
      const fifth = await quick("Nhi");
      assert.notEqual(fifth.state.code, g.code);
      assert.equal(fifth.state.phase, "lobby");
      assert.equal((await quick("Solo")).state.code, fifth.state.code);
      now += 10000;
      server.tick(fifth.state.code);
      await until(() => fifth.state.phase === "roll");
      assert.equal(fifth.state.players.filter((p) => p.bot).length, 2);
    },
  );

  await t.test(
    "Kết bạn hai chiều, đúng người nhận và lưu theo tài khoản",
    async () => {
      const a = await enter("Sen tím");
      const b = await enter("Bắp xanh");
      const friends = (
        client: Client,
        action: string,
        name?: string,
      ): Promise<Reply> =>
        client.s.timeout(3000).emitWithAck("friends", { action, name });
      assert.ok((await friends(a, "send", a.name)).error);
      assert.ok((await friends(a, "send", "Chưa tồn tại")).error);
      assert.deepEqual((await friends(b, "list")).friends?.incoming, []);
      let notified = false;
      b.s.once("friendsChanged", () => {
        notified = true;
      });
      assert.deepEqual(
        (await friends(a, "send", " BẮP XANH ")).friends?.outgoing,
        [b.name],
      );
      await until(() => notified);
      assert.ok((await friends(b, "send", a.name)).error);
      assert.ok((await friends(a, "accept", b.name)).error);
      assert.ok((await friends(b, "cancel", a.name)).error);
      assert.deepEqual(
        (await friends(b, "reject", a.name)).friends?.incoming,
        [],
      );
      await friends(a, "send", b.name);
      assert.deepEqual(
        (await friends(a, "cancel", b.name)).friends?.outgoing,
        [],
      );
      await friends(a, "send", b.name);
      assert.deepEqual((await friends(b, "accept", a.name)).friends?.accepted, [
        a.name,
      ]);
      await run(a, "leave", a.state.version);
      const restored = await enter(a.name);
      assert.deepEqual((await friends(restored, "list")).friends?.accepted, [
        b.name,
      ]);
      assert.deepEqual(
        (await friends(restored, "remove", b.name)).friends?.accepted,
        [],
      );
      assert.deepEqual((await friends(b, "list")).friends?.accepted, []);
      await run(b, "leave", b.state.version);
      await run(restored, "leave", restored.state.version);
    },
  );
  await t.test(
    "Chủ phòng đầu hàng và thoát vẫn giữ hạng, người ở lại tiếp tục và mở lại phòng",
    async () => {
      const a = await enter("Dưa đỏ");
      const plum = await enter("Mận tím", a.state.code, undefined, 1);
      const guava = await enter("Ổi vàng", a.state.code, undefined, 2);
      let state = await run(a, "ready", guava.state.version);
      state = await run(plum, "ready", state.version);
      state = await run(guava, "ready", state.version);
      state = await run(a, "start", state.version);
      // The first remaining player in shuffled turn order inherits the room.
      const first = state.players.find((p) => p.id !== a.me)!;
      const [b, c] = first.id === plum.me ? [plum, guava] : [guava, plum];
      assert.ok((await request(a, "leave", undefined, state.version)).error);
      now += openingMs + 1;
      state = await run(a, "surrender", state.version);
      assert.notEqual(state.phase, "finished");
      await run(a, "leave", state.version);
      await until(() => b.state.host === b.me);
      state = b.state;
      assert.equal(state.host, b.me);
      assert.equal(state.players.find((p) => p.id === a.me)?.rank, 3);
      assert.ok((await enter(a.name, state.code, a.token)).invalidSession);
      state = await run(b, "surrender", state.version);
      assert.equal(state.phase, "finished");
      await run(b, "leave", state.version);
      await until(() => c.state.host === c.me);
      state = c.state;
      assert.equal(state.players.length, 3);
      assert.equal(state.host, c.me);
      state = await run(c, "reset", state.version);
      assert.deepEqual(
        state.players.map((p) => p.id),
        [c.me],
      );
      await run(c, "leave", state.version);
    },
  );
});
