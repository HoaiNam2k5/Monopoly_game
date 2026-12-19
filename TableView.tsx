import StreetTrack, { plotDetails } from "./StreetTrack";
import { useBoardMotion } from "./useBoardMotion";
import { useBoardSpin } from "./useBoardSpin";
import { TileArt } from "./TileArt";
import type { PreviewReaction } from "./pawnReaction";
import {
  Component,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useState,
  useMemo,
  type ReactNode,
} from "react";
import { DeckEmblem } from "./EventCard";
import { RotateCcw } from "lucide-react";
import {
  boardOffset,
  boardScale,
  cameraTilt,
  tracks,
  frameWidth,
  cornerTuck,
  frameHeight,
  project,
} from "./layout";
import { avatar, colors } from "./ui";
import { config } from "./data";
import type { State, Tile } from "./shared";
import type { Quality } from "./Diorama";
import "./table.css";
import { plotLayout } from "./plotLayout";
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
export function useDisplay(g: State, me: string, demo = false) {
  const [mode, set] = useState(demo || localStorage.viewMode !== "2d");
  const [failure, fail] = useState(false);
  const [quality, setQuality] = useState<Quality>(
    localStorage.quality === "low"
      ? "low"
      : localStorage.quality === "high"
        ? "high"
        : "medium",
  );
  const spin = useBoardSpin();
  const [tilt, angle] = useState(cameraTilt);
  const motion = useBoardMotion(g, me, spin, mode ? tilt : undefined);
  const [environment, fx] = useState(localStorage.environment !== "off");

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
      <div className="mode-switch" role="group" aria-label="Kiểu bàn cờ">
        <button aria-pressed={mode} onClick={() => !mode && switchMode()}>
          Bàn 3D
        </button>
        <button aria-pressed={!mode} onClick={() => mode && switchMode()}>
          Bàn 2D
        </button>
      </div>
      <small>
        Kéo để xoay. Cuộn hoặc chụm hai ngón để zoom, rồi kéo để xem từng ô.
      </small>
      {!mode && <button onClick={spin.reset}>Góc mặc định</button>}
      {failure && (
        <small role="alert">
          Chưa tải được cảnh 3D. Đã chuyển sang bàn 2D.
        </small>
      )}
      {mode && (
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
          <button
            onClick={() => {
              angle(cameraTilt);
              spin.reset();
            }}
          >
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
        </section>
      )}
    </div>
  );
  return {
    spin,
    ...motion,
    mode,
    tools,
    failure,
    fallback,
    tilt,
    quality,
    environment,
    reduced: false,
  };
}
type Props = {
  openingStart: number | null;
  preview?: PreviewReaction;
  g: State;
  tiles: Tile[];

  theme: string;
  view: number | null;
  select: (id: number) => void;
  display: ReturnType<typeof useDisplay>;
  arena: ReactNode;
  arrest: ReactNode;
  seats: number[];
  children: ReactNode;
};
export function TableView({
  openingStart,
  preview,
  g,
  tiles,

  theme,
  view,
  select,
  display,
  arena,
  arrest,
  seats,
  children,
}: Props) {
  const [loaded, ready] = useState("");
  const onReady = useCallback(() => ready(theme), [theme]);
  const { tilt, quality, environment, reduced } = display;
  const active = g.players.find((p) => p.id === g.turn)!;
  const { handlers } = display.spin;
  const yaw = display.spin.yaw + tracks[g.shape ?? "diamond"].initialYaw;
  const { sceneryYaw } = tracks[g.shape ?? "diamond"];
  const fit = boardScale(tilt, yaw, g.shape);
  const rects = useMemo(
    () =>
      g.shape === "rectangle" ? [] : plotLayout(g.shape, yaw, tilt, g.players),
    [g.shape, yaw, tilt, g.players],
  );
  useEffect(() => {
    const probe = document.createElement("canvas").getContext("webgl2");
    if (!probe) display.fallback();
    else probe.getExtension("WEBGL_lose_context")?.loseContext();
  }, []);
  return (
    <div className="table-scroll">
      <div
        {...handlers}
        data-yaw={yaw}
        className="table-stage hex-stage"
        style={
          {
            aspectRatio: frameWidth + "/" + frameHeight(tilt),
            "--fit": frameWidth / frameHeight(tilt),
            "--tuck": cornerTuck(yaw),
          } as React.CSSProperties
        }
        data-loaded={loaded}
      >
        <div className="camera-frame">
          <div className="board-camera" style={display.spin.transform}>
            <Guard fallback={display.fallback}>
              <Suspense fallback={null}>
                <Diorama
                  openingStart={openingStart}
                  seats={seats}
                  preview={preview}
                  trip={display.trip}
                  hideCast={display.spin.scale > 1 || display.following}
                  {...{
                    yaw,
                    g,
                    theme,
                    tilt,
                    quality,
                    environment,
                    reduced,
                    onReady,
                  }}
                />
              </Suspense>
            </Guard>
            {loaded !== theme && (
              <span className="loading3" role="status">
                Đang dựng cảnh…
              </span>
            )}
            {g.shape === "rectangle" ? (
              <StreetTrack
                movingId={display.movingId}
                {...{ g, tiles, theme, yaw, tilt, select }}
                selected={view}
              />
            ) : (
              tiles.map((t) => {
                const rect = rects[t.id],
                  prop = g.properties[t.id],
                  owner = g.players.find((p) => p.id === prop?.owner);
                const here = g.players.filter((p) => !p.rank && p.pos === t.id);
                return (
                  <button
                    key={t.id}
                    data-long={t.name.split(" ").length > 2 || undefined}
                    data-kind={t.kind}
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
                    data-cell={t.id}
                    data-occupied={!!here.length || undefined}
                    data-filled={!!here.length || !!owner}
                    aria-label={t.name}
                    className={
                      "square3 plot-label" +
                      (active.pos === t.id ? " turn3" : "") +
                      (view === t.id ? " selected3" : "")
                    }
                    style={
                      {
                        ...rect,
                        ...(owner ? { "--owner": colors[owner.color] } : {}),
                      } as React.CSSProperties
                    }
                    onClick={() => select(t.id)}
                  >
                    <TileArt tile={t} theme={theme} compact />
                    <strong
                      className="tile-caption"
                      style={
                        {
                          "--strip": plotDetails(t, g).tone,
                        } as React.CSSProperties
                      }
                    >
                      <b>{t.name}</b>
                      <small>
                        {t.price
                          ? t.price + "K"
                          : t.tax
                            ? "−" + t.tax + "K"
                            : t.kind === "start"
                              ? "+" + config.salary + "K"
                              : plotDetails(t, g).info}
                      </small>
                      {display.spin.scale >= 1.45 && t.price && (
                        <span className="plot-extra">
                          {plotDetails(t, g).info}
                        </span>
                      )}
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
                          <u
                            key={p.id}
                            style={{ background: colors[p.color] }}
                          />
                        ))}
                      </em>
                    )}
                  </button>
                );
              })
            )}
            {[-2.14, 2.14].map((x, i) => (
              <div
                className={"deck3 " + (i ? "violet" : "")}
                key={x}
                style={project(
                  x * Math.cos(yaw + sceneryYaw) * fit,
                  -x * Math.sin(yaw + sceneryYaw) * fit + boardOffset,
                  tilt,
                  0.45 * fit,
                )}
              >
                <DeckEmblem deck={i ? "luck" : "chance"} />
                {i ? "KHÍ VẬN" : "CƠ HỘI"}
              </div>
            ))}
            {arrest}
          </div>
        </div>
        {arena}
        <div className="stage-hud">{children}</div>
      </div>
    </div>
  );
}
