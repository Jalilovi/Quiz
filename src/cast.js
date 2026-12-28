import { registry, cues } from "./avatars.js";
export { cues };
export const cast = Object.fromEntries(
  Object.entries(registry).map(([k, v]) => [k, [v.name, ...v.clips.slice(1)]]),
);
export function clipFor(key, cue) {
  const entry = registry[key];
  return entry?.animations?.includes(cue)
    ? cue
    : entry?.clips?.[cues.indexOf(cue)] || "Idle";
}
export function modelFor(key) {
  return Object.hasOwn(registry, key) ? registry[key].name : null;
}
export function artwork(key, full = false) {
  const info = registry[key];
  return modelFor(key)
    ? '<img class="portrait" alt="" draggable="false" src="' +
        (full ? info.poster : info.image) +
        '">'
    : "";
}
let engine,
  generation = 0;
const motion = matchMediaSafe();
function matchMediaSafe() {
  if (typeof window === "undefined") return null;
  return matchMedia("(prefers-reduced-motion: reduce)");
}
export function refreshCast(root = document) {
  const turn = ++generation;
  const still = motion?.matches || navigator.connection?.saveData;
  const slots = [...root.querySelectorAll("[data-cue]")].filter(
    (el) =>
      modelFor(el.dataset.character) && (!still || el.closest(".v3-stage")),
  );
  const portraits = [...document.querySelectorAll(".avatar[data-look]")].filter(
    (el) => !slots.includes(el) && !el.dataset.painted,
  );
  engine?.keep(slots);
  if (!window.WebGL2RenderingContext) {
    for (const slot of slots) slot.dataset.failed = "1";
    return;
  }
  if (!slots.length && !portraits.length) return;
  import("./stage.js")
    .then((api) => {
      if (turn !== generation) return;
      engine = api;
      api.present(slots);
      api.portraits(portraits);
    })
    .catch(() => {});
}
export function stopCelebration() {
  document
    .querySelectorAll(".podium [data-cue]")
    .forEach((el) => (el.dataset.cue = "idle"));
  refreshCast();
}
motion?.addEventListener("change", () => {
  if(motion.matches) document.querySelectorAll(".v3-stage [data-auto-select]").forEach(slot=>{
    slot.dataset.cue="idle";
    delete slot.dataset.autoSelect;
  });
  engine?.keep([]);
  refreshCast();
});
