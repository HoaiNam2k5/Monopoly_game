export const boardShapes = {
  rectangle: "Chữ nhật",
  diamond: "Hình thoi",
  square: "Hình vuông",
  circle: "Hình tròn",
  octagon: "Bát giác",
} as const;
export type BoardShape = keyof typeof boardShapes;
export const worlds = [
  { id: "dalat", name: "Đà Lạt Mộng Mơ", tone: "#d2b0ff" },
  { id: "hoian", name: "Hội An Đèn Lồng", tone: "#ffad52" },
  { id: "space", name: "Vũ Trụ Vô Tri", tone: "#9edaff" },
  { id: "dragon", name: "Đảo Rồng Báo Đời", tone: "#63edcc" },
];
// Fixed-size RGBA pixels only. Never pass uploaded file formats to other clients.
export const faceSize = 96;
export const faceEncodedLength = ((faceSize * faceSize * 4) / 3) * 4;
// Persisted by index. Older outfits without a vehicle ride the first one.
export const shipNames = [
  "Máy bay",
  "UFO bạc hà",
  "Tên lửa",
  "Vịt bay",
] as const;
export type Look = {
  gender: "default" | "male" | "female";
  outfit: number;
  dice: number;
  house: number;
  ship?: number;
};
export type Appearance = { piece: number; look: Look };
export const defaultLook: Look = {
  gender: "male",
  outfit: 0,
  dice: 0,
  house: 0,
};
export type Player = {
  look?: Look;
  bot?: boolean;
  face?: string; // client-only preview URL
  id: string;
  name: string;
  color: number;
  piece: number; // cosmetic skin, independent of the unique player color
  ready: boolean;
  online: boolean;
  offlineAt: number | null;
  cash: number;
  pos: number;
  jail: number | null;
  freeCards?: number;
  rank: number | null;
  surrendered?: boolean;
};
export type Property = { owner: string; level: number; mortgaged: boolean };
export type Offer = { to: string; give?: number; take?: number; cash: number };
export type Phase = "lobby" | "roll" | "buy" | "debt" | "end" | "finished";
export type Effect =
  | { kind: "money"; amount: number }
  | { kind: "start" | "advance" | "jail" | "free" };
export type Card = {
  id: string;
  deck: "chance" | "luck";
  title: string;
  text: string;
  effect: Effect;
};
export type Tile = {
  id: number;
  name: string;
  kind:
    | "land"
    | "rail"
    | "utility"
    | "tax"
    | "chance"
    | "luck"
    | "start"
    | "visit"
    | "park"
    | "jail";
  group?: number;
  price?: number;
  rent?: number[];
  build?: number;
  mortgage?: number;
  tax?: number;
};
export const stakes = [1000, 1500, 2000, 3000, 5000];
export const limits = [0, 20, 30, 60];
export const openingMs = 6500;
// Keep board, footfalls, arrest and the next bot action on the same clock.
export const stepMs = 260;
export const maxTravelMs = 4000;
export const travelMs = (steps: number) =>
  Math.min(maxTravelMs, steps * stepMs);
export const quickMatchMs = 10_000;
export const throwables = ["🍅", "🥚", "💖", "💐", "🧸"];
export type ChatLine = {
  target?: string;
  id: string;
  name: string;
  text: string;
  sender: string;
};
export type Score = { name: string; played: number; wins: number };
export type State = {
  openingEndsAt?: number;
  /** Shared search deadline. Retained during the match to identify quick games. */
  matchUntil?: number;
  capital?: number;
  minutes?: number;
  endsAt?: number;
  timedOut?: boolean;
  world?: string;
  shape?: BoardShape;
  code: string;
  version: number;
  host: string;
  players: Player[];
  phase: Phase;
  trade?: Offer & { from: string };
  turn: string;
  deadline: number;
  dice: number[];
  doubles: number;
  buildAt?: number;
  properties: Record<number, Property>;
  debt: null | { amount: number; to: string | null };
  log: string[];
  card: null | { seq: number; drawnBy: string; value: Card };
  move: null | { seq: number; id: string; path: number[] };
};
export function canStart(g: Pick<State, "phase" | "players">) {
  return (
    g.phase === "lobby" &&
    g.players.length >= 2 &&
    g.players.length <= 4 &&
    g.players.every((p) => p.online && p.ready && p.piece >= 0)
  );
}

export type Game = State & {
  decks: Record<"chance" | "luck", { draw: Card[]; discard: Card[] }>;
};
export type Action =
  | "world"
  | "addBot"
  | "removeBot"
  | "offer"
  | "accept"
  | "decline"
  | "cancel"
  | "bail"
  | "useCard"
  | "roll"
  | "buy"
  | "skip"
  | "pay"
  | "end"
  | "build"
  | "sell"
  | "mortgage"
  | "redeem"
  | "ready"
  | "color"
  | "piece"
  | "dress"
  | "start"
  | "surrender"
  | "leave"
  | "reset";
export type Command = {
  look?: Look;
  id: string;
  version: number;
  action: Action;
  index?: number;
  offer?: Offer;
};
export type FriendAction =
  "list" | "send" | "accept" | "reject" | "cancel" | "remove";
export type FriendList = {
  incoming: string[];
  outgoing: string[];
  accepted: string[];
};
export type Reply = {
  friends?: FriendList;
  outfits?: Partial<Record<number, Look>>;
  appearance?: Appearance;
  chat?: ChatLine[];
  standings?: { mine: Score; top: Score[] };
  invalidSession?: boolean;
  authRequired?: boolean;
  error?: string;
  token?: string;
  me?: string;
  state?: State;
  now?: number;
};
