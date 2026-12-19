import { useEffect, useRef } from "react";
import { victoryMusic } from "./audio";

// Short, staggered salvos behind the results. Positions are fractions of the viewport.
const shells: [number, number, number, string][] = [
  [0.58, 0.17, 0.25, "#ee2769"],
  [0.92, 0.82, 0.21, "#6332c3"],
  [1.39, 0.36, 0.18, "#0084cf"],
  [2.02, 0.88, 0.53, "#f04829"],
  [2.4, 0.08, 0.51, "#5642c6"],
  [3.03, 0.68, 0.22, "#e81568"],
  [3.52, 0.24, 0.33, "#008e9f"],
  [4.37, 0.92, 0.26, "#8350ef"],
  [4.49, 0.12, 0.24, "#ff3b52"],
  [5.38, 0.48, 0.19, "#bb28cd"],
  [6.15, 0.16, 0.38, "#1483e8"],
  [6.31, 0.77, 0.32, "#ff316f"],
  [7.23, 0.27, 0.21, "#cc1962"],
  [7.36, 0.88, 0.23, "#0088c0"],
  [7.49, 0.57, 0.16, "#6332c3"],
];
export function AwardFireworks() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(victoryMusic, []);
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext("2d");
    if (!ctx) return;
    let width = 0,
      height = 0,
      frame = 0;
    const resize = () => {
      const dpr = Math.min(devicePixelRatio, 1.5);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.lineCap = "round";
    };
    resize();
    window.addEventListener("resize", resize);
    const start = performance.now();
    function draw(now: number) {
      if (!ctx) return;
      const elapsed = (now - start) / 1000;
      const radius = Math.min(width * 0.24, height * 0.21, 185);
      ctx.clearRect(0, 0, width, height);
      for (const [at, x, y, color] of shells) {
        const age = elapsed - at;
        if (age < -0.48 || age > 1.42) continue;
        const cx = x * width,
          cy = y * height;
        if (age < 0) {
          const tail = cy + age * age * height * 2;
          ctx.globalAlpha = 0.9;
          ctx.strokeStyle = color;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(cx, tail);
          ctx.lineTo(cx, tail + radius * 0.17);
          ctx.stroke();
          continue;
        }
        if (age < 0.27) {
          ctx.globalAlpha = 0.8 * (1 - age / 0.27);
          const flare = ctx.createRadialGradient(
            cx,
            cy,
            0,
            cx,
            cy,
            radius * 0.5,
          );
          flare.addColorStop(0, "#ffffff");
          flare.addColorStop(0.28, "#fff5bf");
          flare.addColorStop(1, "#fff5bf00");
          ctx.fillStyle = flare;
          ctx.fillRect(cx - radius / 2, cy - radius / 2, radius, radius);
        }
        // Drag slows the radial streaks while gravity bends the falling tips.
        const distance = 1 - Math.exp(-3 * age),
          before = Math.max(0, age - 0.14);
        for (let i = 0; i < 52; i++) {
          const angle = i * 2.39996 + at;
          const speed = radius * (0.56 + (0.44 * ((i * 17) % 31)) / 30);
          const dx = Math.cos(angle) * speed,
            dy = Math.sin(angle) * speed;
          const px = cx + dx * distance,
            py = cy + dy * distance + age * age * radius * 0.32;
          ctx.globalAlpha =
            Math.min(1, (1.42 - age) * 1.65) *
            (0.8 + 0.2 * Math.sin(i + age * 17));
          ctx.strokeStyle = i % 4 ? color : "#fffdf0";
          ctx.lineWidth = Math.max(1.7, radius * 0.022);
          ctx.beginPath();
          ctx.moveTo(
            cx + dx * (1 - Math.exp(-3 * before)),
            cy +
              dy * (1 - Math.exp(-3 * before)) +
              before * before * radius * 0.32,
          );
          ctx.lineTo(px, py);
          ctx.stroke();
          ctx.fillStyle = i % 3 ? "#fffbee" : color;
          ctx.fillRect(px - 1.3, py - 1.3, 2.6, 2.6);
        }
      }
      if (elapsed < 9) frame = requestAnimationFrame(draw);
      else finish();
    }
    function finish() {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      canvas.width = canvas.height = 0;
    }
    frame = requestAnimationFrame(draw);
    return finish;
  }, []);
  return <canvas ref={ref} className="award-fireworks" aria-hidden />;
}
