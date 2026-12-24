import { loader, transition, continuity, reduced } from "./sezar.mjs";

const mark = document.getElementById("signature");
const boot = loader(mark);
const skipIntro = () => {
  const { search, hash } = location;
  const params = new URLSearchParams(search);
  return (
    document.hidden ||
    reduced() ||
    continuity(search) ||
    !["", "#", "#/"].includes(hash) ||
    ["code", "token_hash", "type", "error", "error_code", "error_description", "sb_flow_id"]
      .some((name) => params.has(name))
  );
};
if (skipIntro()) mark.hidden = true;

let finishing = false;
export function ready(count, label) {
  mark.querySelector("[role=status]").textContent = label;
  if (count !== 3) {
    boot.update(count, 3);
    return;
  }
  if (finishing) return;
  finishing = true;
  // Finish real boot work immediately; only the already-running artwork may linger.
  // loader.update(3, 3) used to hide the 900 ms stroke before the final frame.
  mark.querySelector("progress").value = 3;
  if (mark.hidden || skipIntro()) {
    boot.destroy();
    return;
  }

  const strokes = [...mark.querySelectorAll(".sm-signature path")]
    .flatMap((path) => path.getAnimations?.() ?? []);
  if (!strokes.length) {
    boot.destroy();
    return;
  }
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let closed = false;
  let exit;
  let timeout;
  const finish = () => {
    if (closed) return;
    closed = true;
    clearTimeout(timeout);
    motion.removeEventListener("change", onChange);
    document.removeEventListener("visibilitychange", onChange);
    window.removeEventListener("hashchange", onChange);
    exit?.cancel();
    boot.destroy();
  };
  const onChange = () => { if (skipIntro()) finish(); };
  motion.addEventListener("change", onChange);
  document.addEventListener("visibilitychange", onChange);
  window.addEventListener("hashchange", onChange);
  // Bound all cosmetic delay after readiness, including an unfinished stroke and exit.
  timeout = setTimeout(finish, 1100);
  Promise.allSettled(strokes.map((stroke) => stroke.finished)).then(() => {
    if (closed) return;
    if (skipIntro() || !mark.animate) {
      finish();
      return;
    }
    exit = mark.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 150, easing: "ease-out", fill: "forwards",
    });
    exit.finished.then(finish, finish);
  });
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
