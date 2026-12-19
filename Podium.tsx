import {
  lazy,
  Suspense,
  useState,
  useCallback,
  useEffect,
  type CSSProperties,
} from "react";
import type { Player } from "./shared";
import { avatar, colors } from "./ui";
import { PreviewGuard } from "./Wardrobe";
import "./podium.css";

const Scene = lazy(() => import("./PodiumScene"));
const awards = [
  { height: 76, tone: "#ffb21c", rim: "#fff49c", size: 103 },
  { height: 55, tone: "#9bbde5", rim: "#f1ffff", size: 94 },
  { height: 41, tone: "#dd7345", rim: "#ffce88", size: 94 },
];
export function Podium({ order, three }: { order: Player[]; three: boolean }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const ready = useCallback(() => setLoaded(true), []);
  const fail = useCallback(() => setFailed(true), []);
  const enabled = three && !failed;
  useEffect(() => {
    if (!enabled || loaded) return;
    const id = setTimeout(fail, 6500);
    return () => clearTimeout(id);
  }, [enabled, loaded, fail]);
  // Shared design coordinates with the orthographic camera, 360 × 220.
  const places = order.slice(0, 3).map((player, i) => ({
    player,
    rank: i + 1,
    ...awards[i],
    x: order.length === 2 ? [56, -56][i] : [0, -110, 110][i],
  }));
  const fourth = order[3];
  return (
    <figure
      className="podium"
      data-fourth={fourth ? true : undefined}
      data-render={enabled && loaded ? "3d" : "2d"}
      aria-label="Bục trao giải"
    >
      {enabled && (
        <div className="award-scene" aria-hidden>
          <PreviewGuard fallback={fail}>
            <Suspense fallback={null}>
              <Scene
                fourth={fourth}
                places={places}
                ready={ready}
                fail={fail}
              />
            </Suspense>
          </PreviewGuard>
        </div>
      )}
      {places.map(({ player, rank, x, height, tone, rim, size }) => (
        <div
          className="award-place"
          key={player.id}
          data-rank={rank}
          style={
            {
              left: 50 + x / 3.6 + "%",
              "--rise": height / 3.6 + "cqw",
              "--medal": tone,
              "--shine": rim,
              "--hero": size / 3.6 + "cqw",
              "--seat": colors[player.color],
            } as CSSProperties
          }
        >
          {(!enabled || !loaded) && (
            <div className="award-flat" aria-hidden>
              {avatar(player)}
            </div>
          )}
          <span className="award-medal" aria-label={"Hạng " + rank}>
            {rank}
          </span>
          <strong title={player.name}>{player.name}</strong>
        </div>
      ))}
      {fourth && (
        <div
          className="fourth-place"
          data-rank="4"
          style={{ "--seat": colors[fourth.color] } as CSSProperties}
        >
          {(!enabled || !loaded) && (
            <div className="flat-sob" aria-hidden>
              {avatar(fourth)}
              <span />
              <span />
            </div>
          )}
          <div className="sob-bubble">
            <b title={fourth.name}>#4 · {fourth.name}</b>
            <span>Hết đất, còn nước mắt!</span>
          </div>
        </div>
      )}
    </figure>
  );
}
