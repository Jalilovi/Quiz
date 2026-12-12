// The original cloud schema has six icon values and no frame column.
// Keep the actual selection only on this device if the server cannot store it.
export const legacy = import.meta.env.VITE_QUIZ_SCHEMA === "v1";
const accepted = ["compass", "telescope", "knight", "book", "lamp", "pen"];
export function storedIcon(key) {
  return legacy && key && !accepted.includes(key) ? "book" : key;
}
function storageKey(user) {
  return "quizoo:appearance:v1:" + user;
}
const valid = [...accepted, "calculator", "eraser", "globe"];
export function remember(user, avatar, frame = "plain") {
  if (!legacy || !user || !valid.includes(avatar)) return;
  try {
    localStorage.setItem(storageKey(user), JSON.stringify({ avatar, frame }));
  } catch {}
}
export function decorate(user, data) {
  if (!legacy || !user || !data) return data;
  try {
    const pref = JSON.parse(localStorage.getItem(storageKey(user)));
    if (
      pref &&
      valid.includes(pref.avatar) &&
      storedIcon(pref.avatar) === data.avatar &&
      ["plain", "amber", "aurora", "lavender"].includes(pref.frame)
    )
      return { ...data, avatar: pref.avatar, frame: pref.frame };
  } catch {}
  return data;
}
