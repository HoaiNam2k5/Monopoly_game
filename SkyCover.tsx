import { Component, lazy, Suspense, type ReactNode } from "react";
import "./sky.css";
const SkyTown = lazy(() => import("./SkyTown"));
class SkyGuard extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
export function SkyCover({ theme }: { theme: string }) {
  const light =
    localStorage.viewMode === "2d" ||
    localStorage.quality === "low" ||
    localStorage.motion === "reduce" ||
    matchMedia("(prefers-reduced-motion: reduce)").matches ||
    !window.WebGL2RenderingContext;
  return (
    <div className="scene sky-cover" data-sky={theme} aria-hidden>
      <div className="sky-horizon" />
      <div className="sky-stars" />
      {!light && (
        <SkyGuard>
          <Suspense fallback={null}>
            <SkyTown theme={theme} />
          </Suspense>
        </SkyGuard>
      )}
    </div>
  );
}
