import { registry, resolveKey, clean } from "./avatars.js";
import { refreshCast, artwork } from "./cast.js";

export const studioWords = {
  studio: ["Avatar studiyası", "Avatar Stüdyosu", "ავატარის სტუდია"],
  fur: ["Kürk", "Kürk", "ბეწვი"],
  feathers: ["Lələklər", "Tüyler", "ბუმბული"],
  eye: ["Gözlər", "Gözler", "თვალები"],
  gear: ["Aksesuarlar", "Aksesuarlar", "აქსესუარები"],
  spin: ["Döndər", "Döndür", "მობრუნება"],
  resetLook: ["Sıfırla", "Sıfırla", "აღდგენა"],
  original: ["Orijinal", "Orijinal", "საწყისი"],
  noneGear: ["Yoxdur", "Yok", "არცერთი"],
  Headphones: ["Qulaqlıq", "Kulaklık", "ყურსასმენი"],
  Glasses: ["Eynək", "Gözlük", "სათვალე"],
  Sunglasses: ["Gün eynəyi", "Güneş gözlüğü", "მზის სათვალე"],
  Cap: ["Kepka", "Kep", "კეპი"],
  Beret: ["Beret", "Bere", "ბერეტი"],
  Beanie: ["Papaq", "Bere", "ქუდი"],
  Crown: ["Tac", "Taç", "გვირგვინი"],
  Tiara: ["Diadema", "Diadem", "დიადემა"],
  Idle: ["Gözlə", "Bekle", "მოლოდინი"],
  Select: ["Seçim", "Seçim", "არჩევა"],
  Wave: ["Salamla", "Selamla", "მისალმება"],
  Victory: ["Qələbə", "Zafer", "გამარჯვება"],
  Think: ["Düşün", "Düşün", "ფიქრი"],
  Blink: ["Göz qırp", "Göz kırp", "დახამხამება"],
  Focus: ["Diqqət", "Odaklan", "ყურადღება"],
  Present: ["Təqdim et", "Sun", "წარდგენა"],
  Acknowledge: ["Təsdiq", "Onayla", "დასტური"],
  Serious: ["Ciddi", "Ciddi", "სერიოზული"],
  TacticalNod: ["Baş işarəsi", "Baş selamı", "თავის დაკვრა"],
  Showcase: ["Nümayiş", "Gösteri", "ჩვენება"],
  Celebrate: ["Bayram et", "Kutla", "ზეიმი"],
  Greet: ["Salam", "Selam", "სალამი"],
  Selection: ["Hazır", "Hazır", "მზად"],
  Thinking: ["Düşün", "Düşün", "ფიქრი"],
  onDevice: [
    "Bu cihazda saxlanılır",
    "Bu cihazda saklanır",
    "ინახება ამ მოწყობილობაზე",
  ],
  no3d: [
    "3D önbaxış mümkün deyil",
    "3B önizleme kullanılamıyor",
    "3D ხედი მიუწვდომელია",
  ],
  animations: ["Hərəkətlər", "Hareketler", "მოძრაობები"],
};
const paths = {
  noneGear: "M5 5l14 14M19 5 5 19",
  Headphones:
    "M3 14v-3a9 9 0 0 1 18 0v3M3 13h4v7H5q-2 0-2-2zM21 13h-4v7h2q2 0 2-2z",
  Glasses:
    "M2 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0m12 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0m-4 0q2-2 4 0M2 12l1-6m19 6-1-6",
  Sunglasses:
    "M2 9q5-1 9 1-1 9-7 6-2-1-2-7m20 0q-5-1-9 1 1 9 7 6 2-1 2-7M11 10h2",
  Cap: "M3 14v-2a8 8 0 0 1 16 0v2H3zm16 0 3 3H12l-4-3m0 0Q8 5 12 4",
  Beret: "M4 15Q-2 8 12 6q13 0 9 7L4 17zM6 17l12-3v3L6 20zM12 6V3",
  Beanie:
    "M4 15C4 1 20 1 20 15M3 15h18v5H3zM10 15q0-9 2-10m2 10q0-9-2-10M12 5V2",
  Crown: "M4 17 2 6l6 5 4-8 4 8 6-5-2 11zM5 20h14",
  Tiara: "M3 18 2 9l6 4 4-9 4 9 6-4-1 9zM12 13v1",
  play: "M7 4v16l13-8z",
  turn: "M4 10c2-5 18-4 18 2s-16 7-20 1m0 0 1 5m-1-5 5-1",
};
const icon = (id) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" fill="${id === "Sunglasses" ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[id]}"/></svg>`;
const swatches = {
  fur: ["#df8044", "#edbf83", "#efdcd3", "#a1b6d5", "#8062bd", "#455472"],
  eye: ["#82432a", "#e4a234", "#67985b", "#17b7ab", "#3188d6", "#8654c9"],
};
export function studioForm(profile, label, mode, identity) {
  const key = resolveKey(profile.avatar);
  return `<section class="v3-shell"><div class="v3-title"><h1>${label(mode==="guest"?"guest":"profile")}</h1><button type="button" data-reset>${label("resetLook")}</button></div>
 <form data-form="${mode}" class="v3">
 <input type="hidden" name="avatar" value="${key}"><input type="hidden" name="look" value='${JSON.stringify(clean(key, profile.look))}'>
 <button type="button" class="profile-portrait" aria-expanded="false" aria-controls="studio-preview studio-options">
   <span data-preview></span><span>${label("studio")}</span>
 </button>
 <div class="v3-left" id="studio-preview">
 <div class="v3-stage"><div class="v3-orbit"></div><div class="v3-shadow"></div>
 <strong aria-live="polite"></strong><button type="button" data-front aria-label="${label("spin")}">${icon("turn")}360°</button>
 <div class="v3-drag" tabindex="0" role="slider" aria-label="${label("spin")}" aria-valuemin="0" aria-valuemax="359"></div>
 <span class="v3-error">${label("no3d")}</span>
 <details class="v3-menu"><summary>${label("animations")}</summary><div></div></details></div>
 <div class="v3-cast">${Object.entries(registry)
   .map(
     ([id, r]) =>
       `<button type="button" data-id="${id}"><img alt="" src="${r.image}">${label(id)}</button>`,
   )
   .join("")}</div>
 </div>
 <div class="v3-options">
 <div id="studio-options">
 ${Object.entries(swatches)
   .map(
     ([
       ch,
       list,
     ]) => `<div><h2 data-title="${ch}">${label(ch)}</h2><div class="v3-colors">
 ${["", ...list].map((c) => `<button type="button" data-part="${ch}" data-value="${c}" aria-label="${label(ch)} · ${c || label("original")}" style="--sw:${c || "var(--surface)"}">${c ? "" : "↺"}</button>`).join("")}
 <input aria-label="${label(ch)}" type="color" data-custom="${ch}" value="${list[0]}"></div></div>`,
   )
   .join("")}
 <div><h2>${label("gear")}</h2><div class="v3-items"></div></div>
 </div>
 ${identity}
 <div class="v3-save">${mode === "profile" ? "" : `<small>${label("onDevice")}</small>`}<button type="submit" class="primary">${label(mode === "guest" ? "join" : "save")}</button></div>
 </div></form></section>`;
}
export function mountStudio(form, label) {
  if (!form) return;
  const portrait=form.querySelector(".profile-portrait");
  const shell=form.closest(".v3-shell");
  let expanded=location.hash==="#/profile/avatar";
  const field = (k) => form.elements.namedItem(k);
  let key = field("avatar").value,
    look = clean(key, JSON.parse(field("look").value)),
    yaw = 0,
    drag = null;
  const drafts = new Map(),
    stage = form.querySelector(".v3-stage"),
    pad = stage.querySelector(".v3-drag"),
    menu = stage.querySelector("details");
  function rotate(value) {
    yaw = ((value % 360) + 360) % 360;
    pad.setAttribute("aria-valuenow", String(Math.floor(yaw)));
    const slot = pad.firstElementChild;
    slot.dataset.yaw = (yaw * Math.PI) / 180;
    slot.dispatchEvent(new Event("rotate"));
  }
  function update(changed = false, selected = false) {
    field("avatar").value = key;
    field("look").value = JSON.stringify(look);
    if (changed) {
      stage.querySelector("strong").textContent = label(key);
      form.querySelector("[data-title=fur]").textContent = label(
        key === "book" ? "feathers" : "fur",
      );
      menu.querySelector("div").innerHTML = registry[key].animations
        .map(
          (id) =>
            `<button type="button" data-motion="${id}">${label(id)}</button>`,
        )
        .join("");
      form.querySelector(".v3-items").innerHTML = [
        "noneGear",
        ...Object.keys(registry[key].accessories),
      ]
        .map(
          (id) =>
            `<button type="button" data-part="gear" data-value="${id === "noneGear" ? "" : id}">${icon(id)}${label(id)}</button>`,
        )
        .join("");
    }
    for (const el of form.querySelectorAll("[data-part],[data-id]")) {
      const { id, part, value } = el.dataset;
      el.setAttribute(
        "aria-pressed",
        id ? id === key : (look[part] || "") === value,
      );
    }
    for (const el of form.querySelectorAll("[data-custom]"))
      el.value = look[el.dataset.custom] || swatches[el.dataset.custom][0];
    shell.classList.toggle("expanded", expanded);
    portrait.setAttribute("aria-expanded",String(expanded));
    const preview=portrait.querySelector("[data-preview]");
    preview.innerHTML=`<span class="avatar" data-character="${key}" data-frame="${field("frame")?.value || 'plain'}" data-look='${JSON.stringify(look)}'>${artwork(key)}</span>`;
    if(!expanded){
      pad.replaceChildren();
      refreshCast(form);
      return;
    }
    const autoSelect=selected && !matchMedia("(prefers-reduced-motion: reduce)").matches && navigator.connection?.saveData!==true && registry[key].animations.includes("Select");
    pad.innerHTML = `<span class="avatar" data-character="${key}" data-cue="${autoSelect?"select":"idle"}" ${autoSelect?"data-auto-select":""} data-look='${JSON.stringify(look)}'>${artwork(key, true)}</span>`;
    rotate(yaw);
    refreshCast(form);
  }
  function click(e) {
    const btn = e.target.closest("button");
    if (!btn) return;
    if (btn===portrait){
      expanded=!expanded;
      menu.open=false;
      update();
      return;
    }
    if(btn.dataset.frameChoice){
      portrait.querySelector(".avatar").dataset.frame=btn.dataset.frameChoice;
    }
    const { id, part, value, motion } = btn.dataset;
    menu.open = false;
    if (id) {
      drafts.set(key, look);
      key = id;
      look = drafts.get(key) || {};
      yaw = 0;
      update(true,true);
    } else if (part) {
      if (value && !(part === "gear" && look.gear === value))
        look[part] = value;
      else delete look[part];
      update();
    } else if (motion) {
      delete pad.firstElementChild.dataset.autoSelect;
      pad.firstElementChild.dataset.cue = motion;
      refreshCast(form);
      menu.querySelector("summary").focus();
    } else if (btn.hasAttribute("data-front")) rotate(yaw ? 0 : 180);
    else if (btn.hasAttribute("data-reset")) {
      look = {};
      yaw = 0;
      update();
    }
  }
  form.closest("section").addEventListener("click", click);
  form.addEventListener("change", (e) => {
    const ch = e.target.dataset.custom;
    if (ch) {
      look[ch] = e.target.value;
      update();
    }
  });
  form.addEventListener("keydown", (e) => {
    if (e.key === "Escape") menu.open = false;
  });
  menu.addEventListener("focusout", (e) => {
    if (!menu.contains(e.relatedTarget)) menu.open = false;
  });
  pad.onpointerdown = (e) => {
    menu.open = false;
    pad.setPointerCapture(e.pointerId);
    drag = [e.clientX, yaw];
  };
  pad.onpointermove = (e) => {
    if (drag) rotate(drag[1] + ((e.clientX - drag[0]) * 360) / pad.clientWidth);
  };
  pad.onlostpointercapture = () => (drag = null);
  pad.onkeydown = (e) => {
    if (["ArrowLeft", "ArrowRight", "Home"].includes(e.key)) {
      e.preventDefault();
      rotate(e.key === "Home" ? 0 : yaw + (e.key === "ArrowLeft" ? -15 : 15));
    }
  };
  form.addEventListener("restore", (event) => {
    expanded=event.detail;
    key = resolveKey(field("avatar").value);
    look = clean(key, JSON.parse(field("look").value));
    for (const choice of form.querySelectorAll("[data-frame-choice]"))
      choice.setAttribute(
        "aria-pressed",
        choice.dataset.frameChoice === field("frame").value,
      );
    update(true);
  });
  update(true);
}
