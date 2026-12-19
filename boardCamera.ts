type Point = { x: number; y: number };
type View = Point & { scale: number };

const settle = 220;
const release = 880;
export const trackingTail = settle + release;

function ease(t: number) {
  const u = Math.max(0, Math.min(1, t));
  return u * u * u * (10 + u * (6 * u - 15));
}

// Positions are percentages measured from the centre of the tabletop.
// Sample either side of each bend so the camera never snaps to the next heading.
export function trackingView(
  path: Point[],
  step: number,
  ms: number,
  view: View,
  width: number,
  height: number,
): View {
  const duration = (path.length - 1) * step;
  const approach = Math.min(duration, 780);
  const amount =
    Math.min(1, duration / 780) *
    ease(ms / approach) *
    (1 - ease((ms - duration - settle) / release));
  const scale = view.scale + Math.max(0, 1.18 - view.scale) * amount;
  const at = (time: number) => {
    const index = Math.min(path.length - 1, Math.max(0, time / step));
    const a = path[Math.floor(index)],
      b = path[Math.ceil(index)];
    const f = index % 1;
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
  };
  const before = at(ms - 170),
    now = at(ms),
    after = at(ms + 170);
  const x = (before.x + 2 * now.x + after.x) / 4;
  const y = (before.y + 2 * now.y + after.y) / 4;
  // Leave the pawn off-centre to retain context, especially on long jumps.
  const pan = (Math.max(1.18, view.scale) - 0.94) / 100;
  return {
    scale,
    x: view.x * (1 - amount) - x * width * pan * amount,
    y: view.y * (1 - amount) - y * height * pan * amount,
  };
}
