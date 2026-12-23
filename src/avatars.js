const slots = {
  Headphones: "Audio",
  Glasses: "Eyes",
  Sunglasses: "Eyes",
  Cap: "Top",
  Beanie: "Top",
  Beret: "Top",
  Crown: "Top",
  Tiara: "Top",
};
export const cues = ["idle", "select", "hello", "reflect", "win", "sent"];
function character(name, select, hello, reflect, win, sent, extra = []) {
  const dir = "./v3/" + name + "/";
  const clips = ["Idle", select, hello, reflect, win, sent];
  const gear = Object.keys(slots).filter(
    (k) => k !== (name === "zyne" ? "Beanie" : "Beret"),
  );
  return {
    name,
    body: dir + name + ".glb",
    portrait: dir + "Portrait.glb",
    image: dir + "face.webp",
    poster: dir + "body.webp",
    clips,
    animations: [...new Set([...clips, ...extra])],
    materials: {
      fur: name === "orion" ? ["Feathers"] : ["Fur"],
      eye:
        name === "orion"
          ? ["Iris", "Lagoon"]
          : name === "kairo"
            ? ["Iris", "Amber"]
            : ["Iris"],
    },
    accessories: Object.fromEntries(
      gear.map((k) => [
        k,
        { url: dir + k + ".glb", socket: "Socket_" + slots[k] },
      ]),
    ),
  };
}
// Preserve Quizoo's database enum. UI labels and filenames never become profile IDs.
export const registry = Object.freeze({
  globe: character("zyne", "Select", "Wave", "Think", "Celebrate", "Wave"),
  lamp: character("velis", "Select", "Wave", "Think", "Celebrate", "Think"),
  calculator: character(
    "kairo",
    "Select",
    "Greet",
    "Think",
    "Victory",
    "Showcase",
    ["Wave", "Celebrate"],
  ),
  eraser: character(
    "raven",
    "Selection",
    "Greet",
    "Thinking",
    "Victory",
    "TacticalNod",
    ["Select", "Acknowledge", "Serious"],
  ),
  book: character("orion", "Select", "Wave", "Blink", "Victory", "Blink"),
  pen: character("lynx", "Select", "Wave", "Focus", "Victory", "Present"),
});
export function resolveKey(id) {
  if (Object.hasOwn(registry, id)) return id;
  return (
    Object.keys(registry).find(
      (k) => registry[k].name === String(id).toLowerCase(),
    ) ?? "globe"
  );
}
export function clean(id, input) {
  const valid = {};
  for (const key of ["fur", "eye"])
    if (typeof input?.[key] === "string" && /^#[a-f0-9]{6}$/i.test(input[key]))
      valid[key] = input[key];
  if (
    typeof input?.gear === "string" &&
    Object.hasOwn(registry[resolveKey(id)].accessories, input.gear)
  )
    valid.gear = input.gear;
  return valid;
}
export const guestKey = "quizoo-v3-avatar";
export function guestProfile() {
  try {
    const data = JSON.parse(localStorage.getItem(guestKey));
    const avatar = resolveKey(data?.avatar);
    return { avatar, look: clean(avatar, data?.look) };
  } catch {
    return { avatar: "globe", look: {} };
  }
}
