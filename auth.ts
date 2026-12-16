import express from "express";
import type { IncomingMessage } from "node:http";
import { randomBytes, scrypt, createHash, timingSafeEqual } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";

const lifetime = 30 * 86400;
const cookieName = "typhu_sid";
export function sessionDigest(req: IncomingMessage) {
  const raw = req.headers.cookie
    ?.split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(cookieName + "="))
    ?.slice(cookieName.length + 1);
  return raw && /^[\w-]{43}$/.test(raw)
    ? createHash("sha256").update(raw).digest("hex")
    : "";
}
function derive(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(
      password,
      salt,
      64,
      { N: 131072, r: 8, p: 1, maxmem: 160 * 1024 * 1024 },
      (e, key) => (e ? reject(e) : resolve(key)),
    );
  });
}

export function installAuth(
  app: express.Express,
  db: DatabaseSync,
  clock: () => number,
  origins: string[],
  revoke: (digest: string) => void,
) {
  db.exec(`CREATE TABLE IF NOT EXISTS accounts (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, canonical TEXT NOT NULL UNIQUE, salt BLOB NOT NULL, verifier BLOB NOT NULL);
  CREATE TABLE IF NOT EXISTS sessions (
  digest TEXT PRIMARY KEY, account INTEGER NOT NULL REFERENCES accounts(id), expires INTEGER NOT NULL);
  CREATE INDEX IF NOT EXISTS expiry ON sessions(expires);`);
  const lookup = db.prepare(
    "SELECT accounts.id,accounts.name FROM sessions JOIN accounts ON account=accounts.id WHERE digest=? AND expires>?",
  );
  const session = (digest: string) =>
    lookup.get(digest, clock()) as { id: number; name: string } | undefined;
  const find = db.prepare("SELECT * FROM accounts WHERE canonical=?");
  const create = db.prepare(
    "INSERT INTO accounts(name,canonical,salt,verifier) VALUES(?,?,?,?) ON CONFLICT(canonical) DO NOTHING",
  );
  const erase = db.prepare("DELETE FROM sessions WHERE digest=?");
  const insert = db.prepare("INSERT INTO sessions VALUES(?,?,?)");
  const purge = db.prepare("DELETE FROM sessions WHERE expires<=?");
  const attempts = new Map<string, { count: number; until: number }>();
  let working = 0;
  function sweep() {
    purge.run(clock());
    for (const [ip, b] of attempts) if (b.until <= clock()) attempts.delete(ip);
  }
  function invalidate(req: IncomingMessage) {
    const sid = sessionDigest(req);
    if (sid) {
      erase.run(sid);
      revoke(sid);
    }
  }
  const api = express.Router();
  app.use("/api", api);
  api.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    const origin = req.headers.origin;
    if (origin) {
      if (
        origin !== "http://" + req.headers.host &&
        origin !== "https://" + req.headers.host &&
        !origins.includes(origin)
      ) {
        res.status(403).json({ error: "Nguồn yêu cầu không hợp lệ." });
        return;
      }
      res.vary("Origin");
      res.set({
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Credentials": "true",
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      });
    }
    if (req.method === "OPTIONS") {
      res.sendStatus(204);
      return;
    }
    if (req.method === "POST" && !req.is("application/json")) {
      res.status(415).json({ error: "Cần dữ liệu JSON." });
      return;
    }
    next();
  });
  api.use(express.json({ limit: "4kb" }));
  api.get("/me", (req, res) => {
    res.json({ name: session(sessionDigest(req))?.name ?? null });
  });
  const cookie = {
    path: "/",
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.COOKIE_SECURE === "1",
  };
  api.post("/logout", (req, res) => {
    invalidate(req);
    res.clearCookie(cookieName, cookie).json({ name: null });
  });
  api.post(["/register", "/login"], async (req, res) => {
    const ip = req.socket.remoteAddress ?? "";
    let budget = attempts.get(ip);
    if (!budget || budget.until <= clock())
      attempts.set(ip, (budget = { count: 0, until: clock() + 60000 }));
    if (++budget.count > 30 || working >= 4) {
      res.status(429).json({ error: "Quá nhiều yêu cầu. Hãy thử lại sau." });
      return;
    }
    const name =
      typeof req.body?.name === "string"
        ? req.body.name.normalize("NFC").trim()
        : "";
    const password = req.body?.password;
    if (name.length < 2 || name.length > 18 || /[\p{Cc}\p{Cf}]/u.test(name)) {
      res.status(400).json({ error: "Tên cần từ 2 đến 18 ký tự." });
      return;
    }
    if (
      typeof password !== "string" ||
      password.length < 8 ||
      password.length > 128 ||
      !password.trim()
    ) {
      res.status(400).json({ error: "Mật khẩu cần từ 8 đến 128 ký tự." });
      return;
    }
    const canonical = name.toLowerCase();
    const register = req.path.toLowerCase().replace(/\/$/, "") === "/register";
    const account = find.get(canonical);
    const salt =
      register || !account
        ? randomBytes(16)
        : Buffer.from(account.salt as Uint8Array);
    working++;
    let key: Buffer;
    try {
      key = await derive(password, salt);
    } finally {
      working--;
    }
    if (res.destroyed) return;
    let id: number;
    if (register) {
      const saved = create.run(name, canonical, salt, key);
      if (!saved.changes) {
        res.status(409).json({ error: "Tên này đã được sử dụng." });
        return;
      }
      id = Number(saved.lastInsertRowid);
    } else {
      if (!account || !timingSafeEqual(key, account.verifier as Uint8Array)) {
        res.status(401).json({ error: "Tên hoặc mật khẩu không đúng." });
        return;
      }
      id = Number(account.id);
    }
    const token = randomBytes(32).toString("base64url");
    const digest = createHash("sha256").update(token).digest("hex");
    insert.run(digest, id, clock() + lifetime * 1000);
    invalidate(req);
    res
      .cookie(cookieName, token, { ...cookie, maxAge: lifetime * 1000 })
      .json({ name: register ? name : account!.name });
  });
  const failure: express.ErrorRequestHandler = (error, req, res, next) => {
    const bad = error.status === 400 || error.status === 413;
    res
      .status(bad ? 400 : 500)
      .json({
        error: bad ? "Dữ liệu không hợp lệ." : "Không thể xử lý tài khoản.",
      });
  };
  api.use(failure);
  return { session, sweep };
}
