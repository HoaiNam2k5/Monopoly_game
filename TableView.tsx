import { TileArt } from "./TileArt";
import type { PreviewReaction } from "./pawnReaction";
import {
  Component,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { Sparkles, Lightbulb, RotateCcw, Settings2 } from "lucide-react";
import {
  cameraTilt,
  magnification,
  anchors,
  frameWidth,
  frameHeight,
  project,
} from "./layout";
import { avatar, colors } from "./ui";
import { config } from "./data";
import type { State, Tile } from "./shared";
import type { Quality } from "./Diorama";
import "./table.css";
const Diorama = lazy(() => import("./Diorama"));
class Guard extends Component<
  { children: ReactNode; fallback: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.fallback();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
export function useDisplay(demo = false) {
  const [mode, set] = useState(demo || localStorage.viewMode !== "2d");
  const [failure, fail] = useState(false);
  const [quality, setQuality] = useState<Quality>(
    localStorage.quality === "low"
      ? "low"
      : localStorage.quality === "high"
        ? "high"
        : "medium",
  );
  const [tilt, angle] = useState(cameraTilt);
  const [environment, fx] = useState(localStorage.environment !== "off");
  const [reduced, reduce] = useState(
    localStorage.motion === "reduce" ||
      matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [open, toggle] = useState(false);
  function switchMode() {
    if (!demo) localStorage.viewMode = mode ? "2d" : "3d";
    fail(false);
    set(!mode);
  }
  function fallback() {
    fail(true);
    set(false);
  }
  const tools = (
    <div className="view-tools">
      <div>
        <button onClick={switchMode}>{mode ? "Bàn 2D" : "Bàn 3D"}</button>
        {mode && (
          <button onClick={() => toggle(!open)} aria-expanded={open}>
            <Settings2 size={17} />
            Cài đặt 3D
          </button>
        )}
      </div>
      {failure && (
        <small role="alert">
          Chưa tải được cảnh 3D. Đã chuyển sang bàn 2D.
        </small>
      )}
      {mode && open && (
        <section>
          <label>
            Chất lượng{" "}
            <select
              value={quality}
              onChange={(e) => {
                setQuality(e.target.value as Quality);
                localStorage.quality = e.target.value;
              }}
            >
              <option value="low">Thấp</option>
              <option value="medium">Vừa</option>
              <option value="high">Cao</option>
            </select>
          </label>
          <label>
            Góc nhìn {tilt}°{" "}
            <input
              type="range"
              min="34"
              max="52"
              value={tilt}
              onChange={(e) => angle(+e.target.value)}
            />
          </label>
          <button onClick={() => angle(cameraTilt)}>
            <RotateCcw size={14} />
            Góc mặc định
          </button>
          <label>
            Hiệu ứng môi trường
            <input
              type="checkbox"
              checked={environment}
              onChange={() => {
                fx(!environment);
                localStorage.environment = environment ? "off" : "on";
              }}
            />
          </label>
          <label>
            Giảm chuyển động
            <input
              type="checkbox"
              checked={reduced}
              onChange={() => {
                reduce(!reduced);
                localStorage.motion = reduced ? "normal" : "reduce";
              }}
            />
          </label>
        </section>
      )}
    </div>
  );
  return { mode, tools, fallback, tilt, quality, environment, reduced };
}
type Props = {
  preview?: PreviewReaction;
  g: State;
  tiles: Tile[];
  groups: string[];
  theme: string;
  view: number | null;
  select: (id: number) => void;
  display: ReturnType<typeof useDisplay>;
  children: ReactNode;
  zoom: boolean;
};
export function TableView({
  preview,
  g,
  tiles,
  groups,
  theme,
  view,
  select,
  display,
  children,
  zoom,
}: Props) {
  const [hover, over] = useState<number | null>(null);
  const [loaded, ready] = useState("");
  const onReady = useCallback(() => ready(theme), [theme]);
  const { tilt, quality, environment, reduced } = display;
  const active = g.players.find((p) => p.id === g.turn)!;
  const h = (Math.cos((tilt * Math.PI) / 180) * 100) / frameHeight(tilt);
  useEffect(() => {
    const probe = document.createElement("canvas").getContext("webgl2");
    if (!probe) display.fallback();
    else probe.getExtension("WEBGL_lose_context")?.loseContext();
  }, []);
  return (
    <div className="table-scroll">
      <div
        className={"table-stage" + (zoom ? " enlarged" : "")}
        style={
          {
            aspectRatio: frameWidth + "/" + frameHeight(tilt),
            "--fit": frameWidth / frameHeight(tilt),
          } as React.CSSProperties
        }
        data-loaded={loaded}
      >
        <Guard fallback={display.fallback}>
          <Suspense fallback={null}>
            <Diorama
              preview={preview}
              {...{ g, theme, tilt, quality, environment, reduced, onReady }}
              focus={view ?? hover}
            />
          </Suspense>
        </Guard>
        {loaded !== theme && (
          <span className="loading3" role="status">
            Đang dựng cảnh…
          </span>
        )}
        {tiles.map((t) => {
          const a = anchors[t.id],
            scale = magnification(a.z, tilt),
            prop = g.properties[t.id],
            owner = g.players.find((p) => p.id === prop?.owner);
          const compact =
            t.kind === "land"
              ? t.name.split(" ").length > 2 || t.name.length >= 10
              : t.name.length >= 11 || (a.row <= 2 && t.name.length >= 8);
          const here = g.players.filter((p) => !p.rank && p.pos === t.id);
          return (
            <button
              key={t.id}
              data-above-pawn={
                Math.abs(a.x) === 5 &&
                g.players.some(
                  (p) =>
                    !p.rank &&
                    anchors[p.pos].x === a.x &&
                    anchors[p.pos].row === a.row + 1,
                )
              }
              title={
                owner
                  ? t.name +
                    " · " +
                    owner.name +
                    (prop.mortgaged
                      ? " · Đã thế chấp"
                      : prop.level === 5
                        ? " · Khách sạn"
                        : prop.level
                          ? " · " + prop.level + " nhà"
                          : "")
                  : t.name
              }
              data-hotel={prop?.level === 5 || undefined}
              data-gleam={(prop?.level === 5 && !reduced) || undefined}
              data-outer={Math.abs(a.x) >= 4}
              data-edge={
                a.row === 0
                  ? "top"
                  : a.row === 10
                    ? "bottom"
                    : a.col === 0
                      ? "left"
                      : "right"
              }
              data-land={t.kind === "land" || undefined}
              data-compact={compact}
              data-filled={!!here.length || !!prop?.level}
              aria-label={t.name}
              className={
                "square3" +
                (active.pos === t.id ? " turn3" : "") +
                (view === t.id ? " selected3" : "")
              }
              style={{
                ...project(a.x, a.z, tilt),
                ...(owner
                  ? { boxShadow: "inset 0 0 0 .22cqw " + colors[owner.color] }
                  : {}),
                width: (96 * scale) / frameWidth + "%",
                height: h * scale * scale * 0.96 + "%",
                ...(a.row === 10 && Math.abs(a.x) < 4
                  ? { "--shift": -a.x * 0.88 + "cqw" }
                  : {}),
              }}
              onPointerEnter={() => over(t.id)}
              onPointerLeave={() => over(null)}
              onClick={() => select(t.id)}
            >
              {t.group !== undefined && (
                <span style={{ background: groups[t.group] }} />
              )}
              <TileArt tile={t} theme={theme} compact={compact} />
              <strong className="tile-caption">
                <b>{t.name}</b>
                <small>
                  {t.price ??
                    (t.tax
                      ? "−" + t.tax
                      : t.kind === "start"
                        ? "+" + config.salary
                        : "")}
                </small>
              </strong>
              {owner && (
                <i
                  className="owner-flag"
                  style={{ backgroundColor: colors[owner.color] }}
                  title={owner.name}
                >
                  {avatar(owner)}
                  {prop.mortgaged
                    ? "×"
                    : prop.level === 5
                      ? "H"
                      : prop.level || ""}
                </i>
              )}
              {here.length > 0 && (
                <em>
                  {here.map((p) => (
                    <u key={p.id} style={{ background: colors[p.color] }} />
                  ))}
                </em>
              )}
            </button>
          );
        })}
        {[-2.14, 2.14].map((x, i) => (
          <div
            className={"deck3 " + (i ? "violet" : "")}
            key={x}
            style={project(x, 0, tilt, 0.45)}
          >
            {i ? <Sparkles /> : <Lightbulb />}
            {i ? "KHÍ VẬN" : "CƠ HỘI"}
          </div>
        ))}
        <div className="stage-hud">{children}</div>
      </div>
    </div>
  );
}
