import { loader, transition, continuity, reduced } from "./sezar.mjs";

const mark = document.getElementById("signature");
const boot = loader(mark);
if (
  continuity(location.search) ||
  reduced() ||
  new URLSearchParams(location.search).has("code")
)
  mark.hidden = true;
export function ready(count, label) {
  mark.querySelector("[role=status]").textContent = label;
  boot.update(count, 3);
  if (count === 3) boot.destroy();
}
export function reveal(root) {
  const page = root.dataset.page;
  if (!["room", "host"].includes(page)) {
    transition(root, "enter", 245);
  }
}
export function feedback(root) {
  const badge = root.querySelector(".feedback");
  if (badge)
    transition(
      badge,
      badge.dataset.feedback === "wrong" ? "error" : "success",
      260,
    );
}
document.addEventListener(
  "toggle",
  ({ target }) => {
    if (!target.open) return;
    if (target.matches("dialog")) transition(target, "dialog", 220);
    if (target.matches("details"))
      transition(
        target.querySelector(".preferences-panel,.detail,.entries"),
        "dialog",
        215,
      );
  },
  true,
);
export function notice(el, success) {
  transition(el, success ? "success" : "error", 210);
}
