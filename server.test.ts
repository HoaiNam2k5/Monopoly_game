import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { io, type Socket } from "socket.io-client";
import { createGameServer } from "./server.ts";
import { faceEncodedLength } from "./shared.ts";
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
    const r: Reply = await s.timeout(3000).emitWithAck("enter", {
      name: "Tên giả",
      code,
      token,
      piece: piece ?? undefined,
      world,
      shape,
    });
    const client = {
      name,
      s,
      state: r.state!,
      me: r.me!,
      token: r.token!,
      error: r.error,
      invalidSession: r.invalidSession,
    };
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
    "Chọn trong phòng, hai người tranh cùng một nhân vật",
    async () => {
      const a = await enter("Na", undefined, undefined, null);
      const b = await enter("Nhi", a.state.code, undefined, null);
      assert.equal(b.state.shape, "diamond");
      const v = b.state.version;
      assert.deepEqual(
        b.state.players.map((p) => p.piece),
        [-1, -1],
      );
      assert.match(
        (await request(a, "ready", undefined, v)).error!,
        /chọn nhân vật/,
      );
      const result = await Promise.all(
        [a, b].map((c) => request(c, "piece", undefined, v, 3)),
      );
      assert.equal(result.filter((r) => r.state).length, 1);
      const state = result.find((r) => r.state)!.state!;
      assert.equal(state.players.filter((p) => p.piece === 3).length, 1);
      assert.match(
        result.find((r) => r.error)!.error!,
        /Nhân vật này đã có người chọn/,
      );
      const loser = result[0].error ? a : b;
      assert.ok(
        (await request(loser, "piece", undefined, state.version, 3)).error,
      );
      const chosen = await request(loser, "piece", undefined, state.version, 2);
      assert.deepEqual(
        chosen.state!.players.map((p) => p.piece).sort(),
        [2, 3],
      );
      await run(b, "leave", chosen.state!.version);
      await until(() => a.state.players.length === 1);
      await run(a, "leave", a.state.version);
    },
  );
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
    assert.equal(host.state.world, "space");
    await change(host, "addBot");
    const guest = await enter(
      "Khách bot",
      code,
      undefined,
      1,
      "dragon",
      "circle",
    );
    assert.equal(guest.state.shape, "octagon");
    assert.equal(guest.state.world, "space");
    await until(() => host.state.version === guest.state.version);
    for (const action of ["world", "addBot", "removeBot"] as const)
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
    assert.equal(start.players.filter((p) => p.bot).length, 1);
    assert.equal(start.phase, "roll");
    assert.ok((await request(guest, "addBot")).error);
    await server.close();
    server = createGameServer(file, () => now);
    await listen();
    const back = await enter(guest.name, code, guest.token);
    assert.equal(back.state.shape, "octagon");
    assert.equal(back.state.world, "space");
    assert.ok(back.state.players.find((p) => p.bot)?.online);
    assert.ok(
      (await request(back, "world", undefined, back.state.version, 1)).error,
    );
    assert.equal(back.state.world, "space");
    // Advance a human timeout if necessary, then give the bot time to act.
    for (
      let i = 0;
      i < 10 && back.state.turn === back.me && !back.state.auction;
      i++
    ) {
      const version = back.state.version;
      now = back.state.deadline + 1;
      server.tick(code);
      await until(() => back.state.version > version);
    }
    const before = back.state.version;
    assert.ok(back.state.auction || back.state.turn !== back.me);
    now += 1500;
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
      const host = await enter("Cờ trắng");
      assert.ok((await request(host, "surrender")).error);
      const guest = await enter("Đối thủ", host.state.code, undefined, 1);
      let state = await run(guest, "ready", guest.state.version);
      state = await run(host, "ready", state.version);
      state = await run(host, "start", state.version);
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
      state = await run(host, "reset", result.version);
      assert.ok(state.players.every((p) => p.rank === null && !p.surrendered));
      await run(guest, "leave", state.version);
      await until(() => host.state.players.length === 1);
      await run(host, "leave", host.state.version);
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
  assert.ok((await enter("Gà", code, undefined, 0)).error);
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
  assert.ok((await request(first, "piece", undefined, state.version, 1)).error);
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
});
