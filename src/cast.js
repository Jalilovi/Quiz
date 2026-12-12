// Keys are the original profiles.avatar / participants.avatar enum.
export const cast = Object.freeze({
  book: ["orion", "Select", "Wave", "Blink", "Victory", "Blink"],
  calculator: ["kairo", "Greet", "Greet", "Think", "Victory", "Showcase"],
  pen: ["lynx", "Select", "Wave", "Focus", "Victory", "Present"],
  eraser: [
    "raven",
    "Select",
    "Acknowledge",
    "Serious",
    "Acknowledge",
    "TacticalNod",
  ],
  globe: ["zyne", "Select", "Wave", "Think", "Celebrate", "Wave"],
  lamp: ["velis", "Select", "Select", "Think", "Celebrate", "Think"],
});
export const cues = ["idle", "select", "hello", "reflect", "win", "sent"];
export function clipFor(key, cue) {
  const index = cues.indexOf(cue);
  return index > 0 && Object.hasOwn(cast, key) ? cast[key][index] : "Idle";
}
export function modelFor(key) {
  return Object.hasOwn(cast, key) ? cast[key][0] : null;
}
export function artwork(key) {
  const model = modelFor(key);
  return model
    ? '<img class="portrait" alt="" draggable="false" src="./models/' +
        model +
        '.webp">'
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
  const slots = [
    ...root.querySelectorAll(
      "[data-cue],.avatar-card[aria-checked=true] .avatar",
    ),
  ].filter((el) => modelFor(el.dataset.character));
  engine?.keep(slots);
  if (
    !slots.length ||
    motion?.matches ||
    navigator.connection?.saveData ||
    !window.WebGL2RenderingContext
  )
    return;
  import("./stage.js")
    .then((api) => {
      if (turn !== generation) return;
      engine = api;
      api.present(slots);
    })
    .catch(() => {}); // The original portrait remains usable offline.
}
export function stopCelebration() {
  document
    .querySelectorAll(".podium [data-cue]")
    .forEach((el) => (el.dataset.cue = "idle"));
  refreshCast();
}
motion?.addEventListener("change", () => {
  if (motion.matches) {
    generation++;
    engine?.keep([]);
  } else refreshCast();
});
