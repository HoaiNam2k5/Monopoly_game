import { useSyncExternalStore } from "react";

const system = matchMedia("(prefers-reduced-motion: reduce)");
const changes = new EventTarget();
function read() {
  const saved = localStorage.motion;
  return saved === "normal"
    ? false
    : saved === "reduce"
      ? true
      : system.matches;
}
function refresh() {
  document.documentElement.dataset.motion = read() ? "reduce" : "normal";
  changes.dispatchEvent(new Event("change"));
}
function subscribe(listener: () => void) {
  changes.addEventListener("change", listener);
  return () => changes.removeEventListener("change", listener);
}
system.addEventListener("change", refresh);
window.addEventListener("storage", (event) => {
  if (event.key === "motion" || event.key === null) refresh();
});
refresh();
export function useReducedMotion() {
  return useSyncExternalStore(subscribe, read);
}
export function setReducedMotion(reduced: boolean) {
  localStorage.motion = reduced ? "reduce" : "normal";
  refresh();
}
