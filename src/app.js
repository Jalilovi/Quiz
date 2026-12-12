import { c as c3 } from "./supabase-DGlJwokM.js";
import { k as d3 } from "./math-uLN8M5ZI.js";
(function () {
  const E = document.createElement("link").relList;
  if (E && E.supports && E.supports("modulepreload")) return;
  for (const n of document.querySelectorAll('link[rel="modulepreload"]')) a(n);
  new MutationObserver((n) => {
    for (const o of n)
      if (o.type === "childList")
        for (const r of o.addedNodes)
          r.tagName === "LINK" && r.rel === "modulepreload" && a(r);
  }).observe(document, { childList: !0, subtree: !0 });
  function t(n) {
    const o = {};
    return (
      n.integrity && (o.integrity = n.integrity),
      n.referrerPolicy && (o.referrerPolicy = n.referrerPolicy),
      n.crossOrigin === "use-credentials"
        ? (o.credentials = "include")
        : n.crossOrigin === "anonymous"
          ? (o.credentials = "omit")
          : (o.credentials = "same-origin"),
      o
    );
  }
  function a(n) {
    if (n.ep) return;
    n.ep = !0;
    const o = t(n);
    fetch(n.href, o);
  }
})();
const j8 = "http://127.0.0.1:54321",
  M8 = "sb_publishable_quizoo_local_preview",
  C = c3(j8, M8, { auth: { flowType: "pkce", detectSessionInUrl: !1 } }),
  q1 = new URL("./", location.href).href;
async function I(e) {
  if (!C) throw new Error("missingConfig");
  const { data: E, error: t } = await e;
  if (t) throw t;
  return E;
}
function x(e, E) {
  return I(C?.rpc("quiz_" + e, E));
}
async function A3() {
  if (!C) throw new Error("missingConfig");
  const e = await fetch(`${j8}/auth/v1/settings`, {
    headers: { apikey: M8 },
    signal: AbortSignal.timeout(6e3),
  });
  if (!e.ok) throw new Error("oauthError");
  if (!(await e.json()).external?.google) throw new Error("googleUnavailable");
}
async function u3() {
  if (!C) return { session: null };
  const e = new URL(location.href),
    E = new URLSearchParams(e.hash.slice(1)),
    t = e.searchParams.get("code"),
    a = e.searchParams.get("token_hash"),
    n = e.searchParams.get("type") ?? E.get("type"),
    o =
      E.has("access_token") &&
      E.has("refresh_token") &&
      ["signup", "recovery", "magiclink"].includes(n),
    r = sessionStorage.getItem("quiz-google-pending");
  sessionStorage.removeItem("quiz-google-pending");
  const l =
    (r && !t) ||
    e.searchParams.has("error") ||
    e.searchParams.has("error_code") ||
    E.has("error");
  if (t || a || o || l)
    try {
      if (l) throw new Error("oauthError");
      let d;
      if (t) d = await I(C.auth.exchangeCodeForSession(t));
      else if (o)
        d = await I(
          C.auth.setSession({
            access_token: E.get("access_token"),
            refresh_token: E.get("refresh_token"),
          }),
        );
      else {
        if (!["email", "signup", "recovery"].includes(n))
          throw new Error("oauthError");
        d = await I(C.auth.verifyOtp({ token_hash: a, type: n }));
      }
      return {
        ...d,
        callback: !0,
        recovery: n === "recovery" || d.redirectType === "recovery",
      };
    } catch {
      return {
        session: null,
        callback: !0,
        error: a || o || n ? "emailLinkError" : "oauthError",
      };
    } finally {
      for (const d of [
        "code",
        "token_hash",
        "type",
        "sb_flow_id",
        "error",
        "error_code",
        "error_description",
      ])
        e.searchParams.delete(d);
      ((o || E.has("error")) && (e.hash = ""),
        history.replaceState(null, "", e));
    }
  return I(C.auth.getSession());
}
function p3(e, E, t) {
  if (!C) return () => {};
  const a = C.channel("room-" + e)
    .on(
      "postgres_changes",
      {
        event: "UPDATE",
        schema: "public",
        table: "quiz_room_feed",
        filter: "room_id=eq." + e,
      },
      E,
    )
    .subscribe((n) => {
      (t(n === "SUBSCRIBED"), n === "SUBSCRIBED" && E());
    });
  return () => {
    C.removeChannel(a);
  };
}
const t8 = "Quizoo";
function I8(e) {
  const E = e === "dark" ? "-dark.svg" : ".svg",
    t = "./brand/";
  return { quizoo: t + "quizoo-logo" + E, labs: t + "sezar-labs-logo" + E };
}
const f3 = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 190" aria-hidden="true" focusable="false">
  <title>Orion</title>
  <defs>
    <linearGradient id="__ART__-fur" x1=".15" y1="0" x2=".82" y2="1">
      <stop offset="0.00" stop-color="#b8a5ee"/>
      <stop offset="0.50" stop-color="#7960b3"/>
      <stop offset="1.00" stop-color="#423466"/>
    </linearGradient>
    <linearGradient id="__ART__-coat" x1=".15" y1="0" x2=".82" y2="1">
      <stop offset="0.00" stop-color="#7155a9"/>
      <stop offset="0.50" stop-color="#42336e"/>
      <stop offset="1.00" stop-color="#262044"/>
    </linearGradient>
    <linearGradient id="__ART__-mask" x1=".15" y1="0" x2=".82" y2="1">
      <stop offset="0.00" stop-color="#c5b3e8"/>
      <stop offset="0.50" stop-color="#9781bf"/>
      <stop offset="1.00" stop-color="#684b96"/>
    </linearGradient>
    <linearGradient id="__ART__-book" x1=".15" y1="0" x2=".82" y2="1">
      <stop offset="0.00" stop-color="#6798d2"/>
      <stop offset="0.50" stop-color="#345a9b"/>
      <stop offset="1.00" stop-color="#233e78"/>
    </linearGradient>
    <linearGradient id="__ART__-paper" x1=".15" y1="0" x2=".82" y2="1">
      <stop offset="0.00" stop-color="#f0ebff"/>
      <stop offset="0.50" stop-color="#b4daf2"/>
      <stop offset="1.00" stop-color="#80b3df"/>
    </linearGradient>
    <linearGradient id="__ART__-lens" x1=".15" y1="0" x2=".82" y2="1">
      <stop offset="0.00" stop-color="#4a5894"/>
      <stop offset="1.00" stop-color="#252649"/>
    </linearGradient>
    <radialGradient id="__ART__-ground">
      <stop stop-color="#16102e" stop-opacity=".41"/>
      <stop offset="1" stop-color="#16102e" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <ellipse cx="92" cy="177" rx="72" ry="11" fill="url(#__ART__-ground)"/>
  <g class="avatar-body">
    <polygon points="31,164 43,140 68,129 112,129 143,146 151,175 129,181 56,179" fill="url(#__ART__-coat)"/>
    <polygon points="34,166 49,147 64,145 79,163 70,177 39,176" fill="#665092"/>
    <polygon points="113,150 132,146 145,161 149,173 128,179" fill="#352452"/>
    <g class="avatar-head">
      <path d="M31 49 67 56 85 50 106 54 145 47 134 68 147 91 145 112 130 132 109 143 69 144 47 133 35 115 30 92 43 66Z" fill="url(#__ART__-fur)"/>
      <polygon points="31,49 57,56 79,71 62,76 43,66" fill="#ad95dc"/>
      <polygon points="33,51 58,60 63,69 43,62" fill="#594281"/>
      <polygon points="86,51 104,55 142,49 125,70 104,73" fill="#b2a1e2"/>
      <polygon points="125,55 141,49 132,65 113,69" fill="#7762b2"/>
      <polygon points="42,83 66,73 88,84 86,112 71,126 48,120 36,104" fill="url(#__ART__-mask)"/>
      <polygon points="87,84 111,71 136,78 145,100 138,119 115,129 92,112" fill="url(#__ART__-mask)"/>
      <polygon points="48,122 75,130 89,119 115,130 132,124 120,137 104,143 70,144" fill="#604786"/>
      <polygon points="66,120 88,116 110,117 103,136 79,136" fill="#ad97c8"/>
      <polygon points="84,108 92,101 100,109 95,122 90,125 84,117" fill="#e7ad76"/>
      <polygon points="88,109 92,104 96,111 91,115" fill="#f2ca99"/>
      <g>
        <path d="M48 77 75 78 87 85 87 104 77 114 54 111 43 100 43 85Z M98 85 112 77 135 77 143 85 142 101 132 112 108 114 98 105Z" fill="url(#__ART__-lens)" stroke="#a5a8eb" stroke-width="2.7" stroke-linejoin="round"/>
        <path d="M87 90q6-4 11 0m-55-3-7 0m107 0 4 0" fill="none" stroke="#d2cafd" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" opacity="1"/>
        <path d="M48 77 75 78 87 85 87 104 77 114 54 111 43 100 43 85Z" fill="none" stroke="#d2cafd" stroke-width="0.66" stroke-linecap="round" stroke-linejoin="round" opacity="0.82"/>
        <path d="M98 85 112 77 135 77 143 85 142 101 132 112 108 114 98 105Z" fill="none" stroke="#d2cafd" stroke-width="0.66" stroke-linecap="round" stroke-linejoin="round" opacity="0.82"/>
        <path d="m50 84 21 1" fill="none" stroke="#d2cafd" stroke-width="1.05" stroke-linecap="round" stroke-linejoin="round" opacity="0.48"/>
        <path d="m112 83h18" fill="none" stroke="#d2cafd" stroke-width="1.05" stroke-linecap="round" stroke-linejoin="round" opacity="0.48"/>
        <g class="avatar-eyes">
          <path d="m57 93 10 4" fill="none" stroke="#f1f3ff" stroke-width="2.45" stroke-linecap="round" stroke-linejoin="round" opacity="0.95"/>
          <path d="m115 97 10-4" fill="none" stroke="#f1f3ff" stroke-width="2.45" stroke-linecap="round" stroke-linejoin="round" opacity="0.95"/>
        </g>
      </g>
    </g>
    <g class="avatar-accessory">
      <path d="M49 139 64 132 93 139 101 143 115 131 142 124 145 137 132 165 98 179 56 168Z" fill="url(#__ART__-paper)"/>
      <polygon points="54,139 68,136 102,148 117,136 146,128 138,164 99,180 54,172" fill="url(#__ART__-book)"/>
      <polygon points="57,143 69,142 99,151 96,177 55,170" fill="#456ca9"/>
      <polygon points="102,151 118,140 145,131 137,162 100,177" fill="#385f9b"/>
      <polygon points="96,145 103,148 99,179 93,177" fill="#638fca"/>
      <polygon points="38,153 56,151 60,164 57,172 44,168" fill="#7559a0"/>
      <polygon points="138,145 150,139 154,147 150,158 140,162" fill="#65509a"/>
      <path d="M57 138q26-2 44 10 15-14 41-20" fill="none" stroke="#ebf1ff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity="0.95"/>
      <path d="m58 145 37 10m12-2 31-14" fill="none" stroke="#7fa9dd" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" opacity="0.85"/>
    </g>
  </g>
</svg>
`,
  g3 = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 190" aria-hidden="true" focusable="false">
  <title>Lynx</title>
  <defs>
    <linearGradient id="__ART__-fur" x1=".15" y1="0" x2=".82" y2="1">
      <stop offset="0.00" stop-color="#c5adf3"/>
      <stop offset="0.50" stop-color="#8969b7"/>
      <stop offset="1.00" stop-color="#594675"/>
    </linearGradient>
    <linearGradient id="__ART__-coat" x1=".15" y1="0" x2=".82" y2="1">
      <stop offset="0.00" stop-color="#6c4a99"/>
      <stop offset="0.50" stop-color="#422a68"/>
      <stop offset="1.00" stop-color="#241737"/>
    </linearGradient>
    <linearGradient id="__ART__-cheek" x1=".15" y1="0" x2=".82" y2="1">
      <stop offset="0.00" stop-color="#eee0f1"/>
      <stop offset="0.50" stop-color="#bfa9d9"/>
      <stop offset="1.00" stop-color="#775b99"/>
    </linearGradient>
    <linearGradient id="__ART__-lens" x1=".15" y1="0" x2=".82" y2="1">
      <stop offset="0.00" stop-color="#543974"/>
      <stop offset="1.00" stop-color="#302344"/>
    </linearGradient>
    <radialGradient id="__ART__-ground">
      <stop stop-color="#16102e" stop-opacity=".41"/>
      <stop offset="1" stop-color="#16102e" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <ellipse cx="92" cy="177" rx="72" ry="11" fill="url(#__ART__-ground)"/>
  <g class="avatar-body">
    <polygon points="23,176 31,152 57,138 113,132 142,151 155,176 131,182 48,181" fill="url(#__ART__-coat)"/>
    <polygon points="25,175 38,153 54,151 48,179" fill="#513779"/>
    <polygon points="124,143 144,154 153,176 134,180" fill="#38254c"/>
    <polygon points="64,145 86,153 92,180 62,180" fill="#2e1d47"/>
    <polygon points="90,154 112,144 125,181 97,182" fill="#432a63"/>
    <path d="M49 138 61 125 119 127 136 144 116 156 82 160 60 153Z" fill="url(#__ART__-coat)"/>
    <polygon points="49,138 67,136 91,145 119,136 136,144 114,151 82,154 60,150" fill="#9066bb"/>
    <polygon points="60,150 82,154 87,168 77,164" fill="#705095"/>
    <path d="M84 153 85 169m9-14 3 12" fill="none" stroke="#bea0da" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" opacity="1"/>
    <g class="avatar-head">
      <path d="M22 104 39 85 43 45 38 26 47 35 47 28 57 42 79 66 101 66 126 43 136 27 134 42 141 35 135 81 152 98 157 113 145 116 148 126 133 124 117 141 78 146 55 133 38 131 42 124 25 120 31 114Z" fill="url(#__ART__-fur)"/>
      <polygon points="44,46 55,47 74,75 46,87" fill="#a990d0"/>
      <polygon points="46,48 66,74 47,82 43,62" fill="#5f4384"/>
      <polygon points="51,52 55,64 46,72" fill="#9473bd"/>
      <polygon points="125,48 136,42 133,77 119,83 109,75" fill="#b99bdf"/>
      <polygon points="132,53 129,75 116,77" fill="#573f74"/>
      <polygon points="43,26 50,37 58,47 49,44" fill="#e9d8f6"/>
      <polygon points="127,48 136,27 136,38 142,33 135,50" fill="#e4d1f6"/>
      <polygon points="44,91 75,74 86,88 63,104 26,114" fill="#a28ac8"/>
      <polygon points="77,67 101,67 119,81 105,92 88,87" fill="#bca2e0"/>
      <polygon points="62,103 90,100 104,114 92,129 59,127 31,116" fill="url(#__ART__-cheek)"/>
      <polygon points="103,106 132,94 153,111 138,122 117,134" fill="#b79acb"/>
      <polygon points="49,125 84,134 110,129 117,140 80,146 58,135" fill="#765b96"/>
      <polygon points="89,120 108,111 129,119 119,135 89,137 77,129" fill="#e1cee9"/>
      <polygon points="91,117 106,114 112,120 103,125 94,122" fill="#392847"/>
      <path d="M102 124q-2 7-10 5m10-5q4 5 10 3" fill="none" stroke="#54375f" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" opacity="1"/>
      <path d="m58 121-11-3m16 7-9-1m72-5 10-2" fill="none" stroke="#81618f" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" opacity="0.75"/>
      <g>
        <path d="M60 88 86 91 91 96 88 113 81 118 63 114 55 104 54 93Z M106 91 130 87 140 92 139 104 134 112 112 116 107 109 103 96Z" fill="url(#__ART__-lens)" stroke="#ba9af3" stroke-width="2.7" stroke-linejoin="round"/>
        <path d="M89 98q7-4 15-1m-51-1-12-4" fill="none" stroke="#d8c2fa" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" opacity="1"/>
        <path d="M60 88 86 91 91 96 88 113 81 118 63 114 55 104 54 93Z" fill="none" stroke="#d8c2fa" stroke-width="0.66" stroke-linecap="round" stroke-linejoin="round" opacity="0.82"/>
        <path d="M106 91 130 87 140 92 139 104 134 112 112 116 107 109 103 96Z" fill="none" stroke="#d8c2fa" stroke-width="0.66" stroke-linecap="round" stroke-linejoin="round" opacity="0.82"/>
        <path d="m61 94 18 2" fill="none" stroke="#d8c2fa" stroke-width="1.05" stroke-linecap="round" stroke-linejoin="round" opacity="0.48"/>
        <path d="m113 95 17-3" fill="none" stroke="#d8c2fa" stroke-width="1.05" stroke-linecap="round" stroke-linejoin="round" opacity="0.48"/>
        <g class="avatar-eyes">
          <path d="m65 101 11 3" fill="none" stroke="#f1f3ff" stroke-width="2.45" stroke-linecap="round" stroke-linejoin="round" opacity="0.95"/>
          <path d="m115 102 11-2" fill="none" stroke="#f1f3ff" stroke-width="2.45" stroke-linecap="round" stroke-linejoin="round" opacity="0.95"/>
        </g>
      </g>
    </g>
  </g>
</svg>
`,
  m3 = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 190" aria-hidden="true" focusable="false">
  <title>Raven</title>
  <defs>
    <linearGradient id="__ART__-fur" x1=".15" y1="0" x2=".82" y2="1">
      <stop offset="0.00" stop-color="#b9c9ed"/>
      <stop offset="0.50" stop-color="#7485b7"/>
      <stop offset="1.00" stop-color="#3a496f"/>
    </linearGradient>
    <linearGradient id="__ART__-coat" x1=".15" y1="0" x2=".82" y2="1">
      <stop offset="0.00" stop-color="#536d9e"/>
      <stop offset="0.50" stop-color="#293a62"/>
      <stop offset="1.00" stop-color="#17253f"/>
    </linearGradient>
    <linearGradient id="__ART__-jaw" x1=".15" y1="0" x2=".82" y2="1">
      <stop offset="0.00" stop-color="#e3dbed"/>
      <stop offset="0.50" stop-color="#abb7d9"/>
      <stop offset="1.00" stop-color="#697da1"/>
    </linearGradient>
    <linearGradient id="__ART__-lens" x1=".15" y1="0" x2=".82" y2="1">
      <stop offset="0.00" stop-color="#375f89"/>
      <stop offset="1.00" stop-color="#222c50"/>
    </linearGradient>
    <radialGradient id="__ART__-ground">
      <stop stop-color="#16102e" stop-opacity=".41"/>
      <stop offset="1" stop-color="#16102e" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <ellipse cx="92" cy="177" rx="72" ry="11" fill="url(#__ART__-ground)"/>
  <g class="avatar-body">
    <polygon points="38,179 45,147 63,130 111,132 139,150 152,176 120,182 59,182" fill="url(#__ART__-coat)"/>
    <polygon points="43,149 61,131 81,147 62,169 47,176 55,156 31,168" fill="#6d83ac"/>
    <polygon points="106,144 132,142 145,163 131,178 116,179" fill="#354363"/>
    <polygon points="83,150 100,146 115,179 76,181" fill="#1c2945"/>
    <path d="M46 137 69 121 97 129 121 128 138 143 119 160 109 149 83 165 66 149Z" fill="url(#__ART__-coat)"/>
    <polygon points="46,137 70,125 84,158 54,147 39,153" fill="#8397c3"/>
    <polygon points="96,131 122,129 137,142 120,153 112,146" fill="#526893"/>
    <g class="avatar-accessory">
      <circle cx="82" cy="148" r="13" fill="#243d66" stroke="#88bfd8" stroke-width="2"/>
      <circle cx="82" cy="148" r="8" fill="#5b94c5"/>
      <path d="M79 143l7 5-7 5z" fill="#d2edfb"/>
    </g>
    <g class="avatar-head">
      <path d="M22 105 40 87 35 85 48 71 50 54 59 23 67 21 91 42 105 44 120 28 128 31 138 68 152 77 161 82 164 93 156 105 138 112 132 124 111 135 72 134 50 126 33 130 43 119 25 119 32 111Z" fill="url(#__ART__-fur)"/>
      <polygon points="51,55 64,24 89,51 70,49 57,76" fill="#a9b5e0"/>
      <polygon points="63,32 79,48 60,66" fill="#3a406d"/>
      <polygon points="107,46 123,29 130,53 124,65" fill="#8ca1d1"/>
      <polygon points="123,39 128,55 117,51" fill="#4a5883"/>
      <polygon points="43,87 70,62 102,60 97,84 65,95 27,105" fill="#8194cc"/>
      <polygon points="66,62 86,46 107,50 124,62 112,72 95,71" fill="#9eaad2"/>
      <polygon points="53,111 85,91 110,91 127,79 161,82 158,100 142,112 110,122 69,126 46,118" fill="url(#__ART__-jaw)"/>
      <polygon points="35,119 60,110 78,120 104,127 87,136 57,130 47,126 33,130" fill="#66749b"/>
      <polygon points="106,105 145,94 159,94 155,104 135,114 116,116" fill="#d8d8e9"/>
      <polygon points="151,82 160,83 165,87 160,95 154,92" fill="#1c263f"/>
      <path d="M155 99q-10 8-27 4" fill="none" stroke="#424967" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" opacity="1"/>
      <path d="m45 89 37-12" fill="none" stroke="#b9cff1" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round" opacity="0.84"/>
      <g>
        <path d="M79 68 112 66 119 72 119 84 114 90 91 91 80 85 76 74Z M127 65 139 66 145 73 145 79 132 79 127 75Z" fill="url(#__ART__-lens)" stroke="#76a8de" stroke-width="2.7" stroke-linejoin="round"/>
        <path d="M118 73l9-2m-51 2-23 7" fill="none" stroke="#a7d2ef" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" opacity="1"/>
        <path d="M79 68 112 66 119 72 119 84 114 90 91 91 80 85 76 74Z" fill="none" stroke="#a7d2ef" stroke-width="0.66" stroke-linecap="round" stroke-linejoin="round" opacity="0.82"/>
        <path d="M127 65 139 66 145 73 145 79 132 79 127 75Z" fill="none" stroke="#a7d2ef" stroke-width="0.66" stroke-linecap="round" stroke-linejoin="round" opacity="0.82"/>
        <path d="m84 73 24-2" fill="none" stroke="#a7d2ef" stroke-width="1.05" stroke-linecap="round" stroke-linejoin="round" opacity="0.48"/>
        <path d="m133 69 6 1" fill="none" stroke="#a7d2ef" stroke-width="1.05" stroke-linecap="round" stroke-linejoin="round" opacity="0.48"/>
        <g class="avatar-eyes">
          <path d="m90 79 13 3" fill="none" stroke="#f1f3ff" stroke-width="2.45" stroke-linecap="round" stroke-linejoin="round" opacity="0.95"/>
          <path d="m131 73 8 1" fill="none" stroke="#f1f3ff" stroke-width="2.45" stroke-linecap="round" stroke-linejoin="round" opacity="0.95"/>
        </g>
      </g>
    </g>
  </g>
</svg>
`,
  h3 = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 190" aria-hidden="true" focusable="false">
  <title>Velis</title>
  <defs>
    <linearGradient id="__ART__-fur" x1=".15" y1="0" x2=".82" y2="1">
      <stop offset="0.00" stop-color="#f5a48a"/>
      <stop offset="0.50" stop-color="#cc626e"/>
      <stop offset="1.00" stop-color="#8f354f"/>
    </linearGradient>
    <linearGradient id="__ART__-coat" x1=".15" y1="0" x2=".82" y2="1">
      <stop offset="0.00" stop-color="#68456f"/>
      <stop offset="0.50" stop-color="#3e284b"/>
      <stop offset="1.00" stop-color="#271c37"/>
    </linearGradient>
    <linearGradient id="__ART__-jaw" x1=".15" y1="0" x2=".82" y2="1">
      <stop offset="0.00" stop-color="#fff2e4"/>
      <stop offset="0.50" stop-color="#d2abc9"/>
      <stop offset="1.00" stop-color="#ab748d"/>
    </linearGradient>
    <linearGradient id="__ART__-gold" x1=".15" y1="0" x2=".82" y2="1">
      <stop offset="0.00" stop-color="#ffe2a0"/>
      <stop offset="0.50" stop-color="#e2a35a"/>
      <stop offset="1.00" stop-color="#a97043"/>
    </linearGradient>
    <radialGradient id="__ART__-ground">
      <stop stop-color="#16102e" stop-opacity=".41"/>
      <stop offset="1" stop-color="#16102e" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <ellipse cx="92" cy="177" rx="72" ry="11" fill="url(#__ART__-ground)"/>
  <g class="avatar-body">
    <polygon points="25,176 39,151 66,132 111,129 144,147 159,176 124,182 52,181" fill="url(#__ART__-coat)"/>
    <polygon points="27,175 41,151 61,138 65,146 52,158 45,179" fill="#c27d64"/>
    <polygon points="116,137 142,145 158,175 141,177 135,160 114,153" fill="#bf7a55"/>
    <polygon points="49,173 72,159 87,181 59,181" fill="#492e4d"/>
    <polygon points="96,156 116,153 132,178 99,182" fill="#51314a"/>
    <path d="M56 133 74 125 92 143 116 124 137 142 113 155 108 174 93 177 81 160 65 150Z" fill="url(#__ART__-coat)"/>
    <polygon points="56,133 73,128 91,143 86,159 68,147 59,148" fill="#886181"/>
    <polygon points="94,146 114,130 134,140 113,150 108,162 101,157" fill="#6f4a61"/>
    <g class="avatar-head">
      <path d="M30 46 64 60 79 66 103 61 128 53 154 42 147 83 138 98 154 115 133 117 121 133 102 142 77 142 56 133 45 120 22 119 37 101 35 77Z" fill="url(#__ART__-fur)"/>
      <polygon points="31,47 64,61 57,77 43,86" fill="#e4858f"/>
      <polygon points="37,51 56,63 48,78" fill="#a34768"/>
      <polygon points="127,57 153,44 145,77 134,86 121,75" fill="#ed9695"/>
      <polygon points="133,61 148,49 141,74 131,76" fill="#853953"/>
      <polygon points="59,75 81,64 111,62 129,72 106,85 75,87" fill="#dd786f"/>
      <polygon points="40,87 69,85 79,104 56,112 37,103" fill="#7e304e"/>
      <polygon points="102,91 132,78 139,101 124,112 98,109" fill="#78304c"/>
      <polygon points="37,103 56,111 81,103 91,113 102,105 122,109 139,101 154,115 133,117 121,133 102,142 77,142 55,132 45,120 23,119" fill="url(#__ART__-jaw)"/>
      <polygon points="50,120 74,128 93,121 113,129 126,123 116,136 101,142 78,141 59,133" fill="#bf98b6"/>
      <polygon points="80,113 95,109 103,115 96,123 87,121" fill="#3a2a3e"/>
      <g class="avatar-eyes">
        <path d="M52 93 71 99 74 104 61 102Z" fill="#fcede1"/>
        <path d="M103 101 120 92 126 93 116 101Z" fill="#fff2d6"/>
      </g>
      <path d="M94 122q5 6 14 2m-14-2q-6 7-14 4" fill="none" stroke="#70465f" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" opacity="1"/>
      <g class="avatar-accessory">
        <path d="M57 49 59 21 72 32 84 14 95 35 112 24 106 53 79 61Z" fill="url(#__ART__-gold)"/>
        <polygon points="60,22 73,33 78,51 60,49" fill="#f8c579"/>
        <polygon points="85,15 95,34 89,49 80,53" fill="#ffe0a2"/>
        <polygon points="112,24 106,53 81,59 89,49" fill="#ca864b"/>
        <path d="M60 49 79 54 105 48" fill="none" stroke="#fff2b8" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" opacity="0.84"/>
        <circle cx="58.8" cy="20" r="2.4" fill="#ffe2a6"/>
        <circle cx="84" cy="13" r="2.4" fill="#ffebbc"/>
        <circle cx="113" cy="23" r="2.4" fill="#ffe6aa"/>
      </g>
    </g>
  </g>
</svg>
`,
  y3 = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 190" aria-hidden="true" focusable="false">
  <title>Kairo</title>
  <defs>
    <linearGradient id="__ART__-fur" x1=".15" y1="0" x2=".82" y2="1">
      <stop offset="0.00" stop-color="#f6f1ff"/>
      <stop offset="0.50" stop-color="#d6d3ee"/>
      <stop offset="1.00" stop-color="#9e9cc8"/>
    </linearGradient>
    <linearGradient id="__ART__-coat" x1=".15" y1="0" x2=".82" y2="1">
      <stop offset="0.00" stop-color="#585c90"/>
      <stop offset="0.50" stop-color="#3c3a65"/>
      <stop offset="1.00" stop-color="#22213d"/>
    </linearGradient>
    <linearGradient id="__ART__-dark" x1=".15" y1="0" x2=".82" y2="1">
      <stop offset="0.00" stop-color="#61628e"/>
      <stop offset="0.50" stop-color="#303355"/>
      <stop offset="1.00" stop-color="#202438"/>
    </linearGradient>
    <linearGradient id="__ART__-lens" x1=".15" y1="0" x2=".82" y2="1">
      <stop offset="0.00" stop-color="#4f81a8"/>
      <stop offset="1.00" stop-color="#27375f"/>
    </linearGradient>
    <radialGradient id="__ART__-ground">
      <stop stop-color="#16102e" stop-opacity=".41"/>
      <stop offset="1" stop-color="#16102e" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <ellipse cx="92" cy="177" rx="72" ry="11" fill="url(#__ART__-ground)"/>
  <g class="avatar-body">
    <polygon points="27,177 38,149 68,131 113,134 141,147 154,178 121,182 50,182" fill="url(#__ART__-coat)"/>
    <polygon points="35,175 54,149 65,145 63,180" fill="#3f406a"/>
    <polygon points="67,147 92,161 110,146 116,181 67,182" fill="#2b294e"/>
    <polygon points="123,146 142,153 152,176 130,181" fill="#4e5182"/>
    <path d="M48 141 61 130 111 131 137 144 111 153 87 162 62 155Z" fill="url(#__ART__-coat)"/>
    <g class="avatar-head">
      <polygon points="36,72 32,51 41,35 53,31 72,38 74,55 55,75" fill="url(#__ART__-dark)"/>
      <polygon points="117,38 133,30 147,34 154,48 152,64 134,77 115,61" fill="url(#__ART__-dark)"/>
      <path d="M38 61 64 42 96 37 121 43 146 59 159 84 157 110 142 130 118 144 80 146 52 137 35 118 27 94Z" fill="url(#__ART__-fur)"/>
      <polygon points="38,61 63,43 89,41 79,58 52,66 37,84" fill="#ece7fc"/>
      <polygon points="101,39 123,45 145,59 145,75 127,70" fill="#b7b2dc"/>
      <polygon points="45,78 61,66 77,68 93,83 89,107 76,119 55,114 42,101" fill="url(#__ART__-dark)"/>
      <polygon points="111,80 126,67 143,67 153,79 154,101 141,111 118,103" fill="url(#__ART__-dark)"/>
      <polygon points="35,112 52,126 81,135 100,130 118,144 80,146 52,137 39,124" fill="#9d99c0"/>
      <polygon points="101,112 123,113 139,104 150,116 135,129 113,135 94,132 89,122" fill="#ece2ef"/>
      <polygon points="106,115 117,110 125,116 118,123 112,121" fill="#30314c"/>
      <path d="M118 122q1 6 9 5m-9-5q-5 6-10 4" fill="none" stroke="#5b5372" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" opacity="1"/>
      <g>
        <path d="M61 75 95 75 103 82 101 104 95 111 69 110 60 101 57 84Z M119 73 144 73 151 79 149 101 142 107 121 105 114 96 113 81Z" fill="url(#__ART__-lens)" stroke="#81b4e4" stroke-width="2.7" stroke-linejoin="round"/>
        <path d="M103 85q6-6 11-3m-57 3-18 2" fill="none" stroke="#bdd9f5" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" opacity="1"/>
        <path d="M61 75 95 75 103 82 101 104 95 111 69 110 60 101 57 84Z" fill="none" stroke="#bdd9f5" stroke-width="0.66" stroke-linecap="round" stroke-linejoin="round" opacity="0.82"/>
        <path d="M119 73 144 73 151 79 149 101 142 107 121 105 114 96 113 81Z" fill="none" stroke="#bdd9f5" stroke-width="0.66" stroke-linecap="round" stroke-linejoin="round" opacity="0.82"/>
        <path d="m64 81h26" fill="none" stroke="#bdd9f5" stroke-width="1.05" stroke-linecap="round" stroke-linejoin="round" opacity="0.48"/>
        <path d="m122 79h18" fill="none" stroke="#bdd9f5" stroke-width="1.05" stroke-linecap="round" stroke-linejoin="round" opacity="0.48"/>
        <g class="avatar-eyes">
          <path d="m72 91 12 3" fill="none" stroke="#f1f3ff" stroke-width="2.45" stroke-linecap="round" stroke-linejoin="round" opacity="0.95"/>
          <path d="m123 89 11 2" fill="none" stroke="#f1f3ff" stroke-width="2.45" stroke-linecap="round" stroke-linejoin="round" opacity="0.95"/>
        </g>
      </g>
      <g class="avatar-accessory">
        <path d="M25 92Q19 47 54 37 67 31 82 31l-1 6Q43 44 33 72l-1 21Z" fill="url(#__ART__-dark)"/>
        <path d="M26 80 39 76 50 85 54 106 46 122 30 127 17 120 12 106 14 91Z" fill="url(#__ART__-coat)"/>
        <ellipse cx="30" cy="102" rx="15" ry="21" fill="#334b77" stroke="#88b8ee" stroke-width="2"/>
        <path d="M27 93l10 8-9 8z" fill="#d5e5fb"/>
        <path d="M18 97q2-9 10-12" fill="none" stroke="#d7d9f8" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" opacity="0.72"/>
      </g>
    </g>
  </g>
</svg>
`,
  v3 = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 190" aria-hidden="true" focusable="false">
  <title>Zyne</title>
  <defs>
    <linearGradient id="__ART__-fur" x1=".15" y1="0" x2=".82" y2="1">
      <stop offset="0.00" stop-color="#cbb6ed"/>
      <stop offset="0.50" stop-color="#8b75b4"/>
      <stop offset="1.00" stop-color="#594774"/>
    </linearGradient>
    <linearGradient id="__ART__-coat" x1=".15" y1="0" x2=".82" y2="1">
      <stop offset="0.00" stop-color="#6e5696"/>
      <stop offset="0.50" stop-color="#4b3b76"/>
      <stop offset="1.00" stop-color="#33264d"/>
    </linearGradient>
    <linearGradient id="__ART__-scarf" x1=".15" y1="0" x2=".82" y2="1">
      <stop offset="0.00" stop-color="#b4d2f3"/>
      <stop offset="0.50" stop-color="#7c9ed8"/>
      <stop offset="1.00" stop-color="#4b619e"/>
    </linearGradient>
    <linearGradient id="__ART__-antler" x1=".15" y1="0" x2=".82" y2="1">
      <stop offset="0.00" stop-color="#fff1df"/>
      <stop offset="0.50" stop-color="#dcb6ce"/>
      <stop offset="1.00" stop-color="#a78db9"/>
    </linearGradient>
    <linearGradient id="__ART__-lens" x1=".15" y1="0" x2=".82" y2="1">
      <stop offset="0.00" stop-color="#47658f"/>
      <stop offset="1.00" stop-color="#2b315a"/>
    </linearGradient>
    <radialGradient id="__ART__-ground">
      <stop stop-color="#16102e" stop-opacity=".41"/>
      <stop offset="1" stop-color="#16102e" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <ellipse cx="92" cy="177" rx="72" ry="11" fill="url(#__ART__-ground)"/>
  <g class="avatar-body">
    <polygon points="35,176 47,151 70,131 113,132 140,153 152,176 122,182 52,181" fill="url(#__ART__-coat)"/>
    <polygon points="43,174 57,150 77,148 81,181 54,180" fill="#624d87"/>
    <polygon points="89,148 108,144 122,180 90,182" fill="#3e2e60"/>
    <g class="avatar-head">
      <g class="avatar-accessory">
        <path d="M73 80Q74 58 61 48 54 41 45 29M60 46Q39 47 28 36q-6-5-7-12m36 17q-7-17-1-27m-13 22q-9-4-10-13m30 30q-5-15 2-21" fill="none" stroke="url(#__ART__-antler)" stroke-width="5.6" stroke-linecap="round" stroke-linejoin="round" opacity="1"/>
        <path d="M109 81q0-22 13-34 9-9 14-24m-13 24q21-2 30-13 4-5 4-11m-21 17q9-12 5-25m-11 17q-1-8 3-15m-18 39q6-10 3-21" fill="none" stroke="url(#__ART__-antler)" stroke-width="5.3" stroke-linecap="round" stroke-linejoin="round" opacity="1"/>
        <path d="M60 47Q38 45 28 35m96 12q18-1 28-13" fill="none" stroke="#fae6e5" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" opacity="0.8"/>
      </g>
      <path d="M41 69 59 75 74 67 102 65 123 71 145 66 157 70 150 86 139 95 144 106 139 121 121 136 102 144 75 144 57 133 50 118 46 94 34 85 26 72Z" fill="url(#__ART__-fur)"/>
      <polygon points="27,72 54,78 60,89 52,95 36,86" fill="#9c86c2"/>
      <polygon points="31,75 53,84 51,90 40,85" fill="#4e3b71"/>
      <polygon points="125,75 148,68 156,71 146,83 132,91" fill="#a98ccc"/>
      <polygon points="138,78 152,72 144,85 133,88" fill="#644f82"/>
      <polygon points="60,82 74,69 99,67 125,73 115,85 84,89" fill="#b29ad4"/>
      <polygon points="60,110 79,106 95,112 121,102 141,107 139,121 123,135 96,141 76,135 63,127" fill="#b8a0cf"/>
      <polygon points="98,117 115,108 133,113 139,120 123,133 104,134 90,127" fill="#e5d3e6"/>
      <polygon points="108,114 122,109 130,113 124,121 117,122" fill="#3d2c4d"/>
      <path d="M123 120q2 6 9 4m-9-4q-5 5-12 5" fill="none" stroke="#735977" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" opacity="1"/>
      <g>
        <path d="M50 86 76 84 86 91 85 104 77 111 58 108 51 102 47 92Z M101 90 124 83 135 86 136 100 130 108 109 111 102 105 98 96Z" fill="url(#__ART__-lens)" stroke="#84b0e5" stroke-width="2.7" stroke-linejoin="round"/>
        <path d="M86 96q6-6 13-2m-50 1-10-6" fill="none" stroke="#c1dcf5" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" opacity="1"/>
        <path d="M50 86 76 84 86 91 85 104 77 111 58 108 51 102 47 92Z" fill="none" stroke="#c1dcf5" stroke-width="0.66" stroke-linecap="round" stroke-linejoin="round" opacity="0.82"/>
        <path d="M101 90 124 83 135 86 136 100 130 108 109 111 102 105 98 96Z" fill="none" stroke="#c1dcf5" stroke-width="0.66" stroke-linecap="round" stroke-linejoin="round" opacity="0.82"/>
        <path d="m55 91 19-1" fill="none" stroke="#c1dcf5" stroke-width="1.05" stroke-linecap="round" stroke-linejoin="round" opacity="0.48"/>
        <path d="m106 93 17-4" fill="none" stroke="#c1dcf5" stroke-width="1.05" stroke-linecap="round" stroke-linejoin="round" opacity="0.48"/>
        <g class="avatar-eyes">
          <path d="m59 98 10 2" fill="none" stroke="#f1f3ff" stroke-width="2.45" stroke-linecap="round" stroke-linejoin="round" opacity="0.95"/>
          <path d="m111 100 10-2" fill="none" stroke="#f1f3ff" stroke-width="2.45" stroke-linecap="round" stroke-linejoin="round" opacity="0.95"/>
        </g>
      </g>
    </g>
    <g class="avatar-scarf">
      <path d="M48 132 62 125 82 136 108 136 133 126 140 137 127 149 108 155 87 156 66 150 54 158 40 173 17 175 22 167 41 154 48 146Z" fill="url(#__ART__-scarf)"/>
      <polygon points="49,133 61,128 82,137 110,139 135,130 139,136 114,147 87,148 62,144" fill="#9bb9e7"/>
      <polygon points="64,149 54,158 40,172 20,174 41,164 49,149" fill="#7f9dd5"/>
      <path d="M52 138q29 17 81-1m-87 21-16 12" fill="none" stroke="#bfd8f1" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" opacity="0.73"/>
    </g>
  </g>
</svg>
`,
  R8 = { book: f3, pen: g3, eraser: m3, lamp: h3, calculator: y3, globe: v3 },
  H1 = Object.keys(R8),
  o1 = (e) =>
    `<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">${e}</svg>`,
  u8 = (
    e,
    E,
  ) => `<g fill="#35254a"><circle cx="${e}" cy="${E}" r="1.45"/><circle cx="${e + 8}" cy="${E}" r="1.45"/>
  <path d="M${e + 2} ${E + 4}q2 2 4 0" fill="none" stroke="#35254a" stroke-width="1.25" stroke-linecap="round"/></g>`,
  T8 = {
    compass:
      o1(`<circle cx="24" cy="25" r="17" fill="#7552bb"/><circle cx="24" cy="24" r="13" fill="#d8c0ff"/>
    <path d="m29 15-3 10-8 4 4-9z" fill="#ff876e"/><path d="m26 25-8 4 4-9z" fill="#ffe1a6"/>${u8(20, 32)}`),
    telescope:
      o1(`<path d="M18 29c-6-1-10 4-11 9l10-2 4-4m6 2c1 5 5 7 9 7l-1-10-5-3" fill="#9d79e0"/>
    <path d="M15 27C17 17 27 7 40 7c1 14-8 24-20 27l-5-7Z" fill="#a9e5ff"/>
    <path d="M29 11c3-2 7-4 11-4 0 5-1 8-3 12Z" fill="#6363c7"/>
    <circle cx="28" cy="20" r="5" fill="#fff3fa"/><path d="M15 32c-5-1-7 3-8 9 6-1 10-3 9-8" fill="#ffb56f"/>${u8(20, 26)}`),
    knight:
      o1(`<path d="M13 33c0-6 4-10 12-13l-7-3c-4 2-8 0-8-3l8-7 3-4 6 5c8 2 11 11 9 24z" fill="#8ed8ce"/>
    <path d="M27 8c8 2 11 11 9 24h-5c2-11-1-17-6-19Z" fill="#4c9da8"/>
    <path d="M20 10l4 2-5 2" stroke="#fff3fa" stroke-width="2" fill="none" stroke-linecap="round"/>
    <circle cx="23" cy="16" r="1.5" fill="#35254a"/><rect x="10" y="31" width="29" height="8" rx="4" fill="#6d68bd"/>`),
    ...R8,
  },
  S1 = {
    join: o1(`<rect x="8" y="10" width="29" height="29" rx="8" fill="#9774df"/><rect x="12" y="14" width="21" height="21" rx="6" fill="#e3caff"/>
    <path d="M10 24h17m-6-6 6 6-6 6" fill="none" stroke="#5c388f" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="38" cy="11" r="3" fill="#ffc185"/>`),
    host: o1(`<rect x="6" y="10" width="34" height="25" rx="6" fill="#9b76df"/><rect x="10" y="14" width="26" height="17" rx="3" fill="#d8bbff"/>
    <path d="M22 17v11m-5.5-5.5h11" stroke="#603695" stroke-width="3" stroke-linecap="round"/>
    <path d="M17 38h12" stroke="#f6ac85" stroke-width="4" stroke-linecap="round"/>`),
    practice:
      o1(`<rect x="10" y="8" width="27" height="33" rx="6" fill="#b58ae8"/><rect x="14" y="12" width="20" height="25" rx="3" fill="#f7d8ff"/>
    <path d="m18 21 2.5 2.5 4-4m-6.5 11 2.5 2.5 4-4" stroke="#68479d" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M28 22h3m-3 9h3M13 15h-3m3 9h-3m3 9h-3" stroke="#af83d8" stroke-width="2" stroke-linecap="round"/>
    <circle cx="37" cy="10" r="4" fill="#ffbb82"/>`),
  },
  i1 = { az: "Azərbaycanca", tr: "Türkçe", ka: "ქართული" },
  b3 = {
    questionCount: ["Sual sayı", "Soru sayısı", "კითხვების რაოდენობა"],
    customCount: ["Fərdi seçim", "Özel seçim", "ინდივიდუალური არჩევანი"],
    practiceFinished: [
      "Məşq tamamlandı",
      "Pratik tamamlandı",
      "ვარჯიში დასრულებულია",
    ],
    continuePractice: ["Növbəti sual", "Sonraki soru", "შემდეგი კითხვა"],
    accountLogin: ["Hesaba daxil ol", "Hesaba giriş yap", "ანგარიშში შესვლა"],
    foundQuestions: ["Uyğun sual", "Eşleşen soru", "შესაბამისი კითხვები"],
    selectedQuestions: ["Seçilən sual", "Seçili soru", "არჩეული კითხვები"],
    naecDocuments: [
      "Rəsmi NAEC sənədləri",
      "Resmî NAEC belgeleri",
      "NAEC-ის ოფიციალური დოკუმენტები",
    ],
    naecDocumentsOnly: [
      "Orijinal sənədləri aça bilərsən. Bu il üçün Quizoo-da interaktiv imtahan hazır deyil.",
      "Orijinal belgeleri açabilirsin. Bu yıl için Quizoo’da etkileşimli sınav hazır değil.",
      "შეგიძლია გახსნა ორიგინალი დოკუმენტები. ამ წლის ინტერაქტიული გამოცდა Quizoo-ში მზად არაა.",
    ],
    examPaper: ["İmtahan kitabçası", "Sınav kitapçığı", "ტესტის ბუკლეტი"],
    examScoring: [
      "Cavablar və qiymətləndirmə",
      "Cevaplar ve puanlama",
      "პასუხები და შეფასება",
    ],
    additionalSession: ["Əlavə sessiya", "Ek oturum", "დამატებითი სესია"],
    standardSession: ["Əsas sessiya", "Ana oturum", "ძირითადი სესია"],
    examAudio: ["Dinləmə", "Dinleme", "მოსმენა"],
    examRubric: ["Yazı meyarları", "Yazma ölçütleri", "წერის კრიტერიუმები"],
    heroTitle: [
      "Öyrənmək oyuna çevrilir.",
      "Öğrenmek oyuna dönüşür.",
      "სწავლა თამაშად იქცევა.",
    ],
    characterIdentity: [
      "Sənin personajın",
      "Senin karakterin",
      "შენი პერსონაჟი",
    ],
    historyEmpty: [
      "İlk canlı viktorinanı bitirəndə nəticən burada görünəcək.",
      "İlk canlı quizini bitirdiğinde sonucun burada görünecek.",
      "როცა პირველ ცოცხალ ვიქტორინას დაასრულებ, შედეგი აქ გამოჩნდება.",
    ],
    recentResults: [
      "Göstərilən nəticələr",
      "Gösterilen sonuçlar",
      "ნაჩვენები შედეგები",
    ],
    heroHint: [
      "Sinifdə canlı viktorina, evdə öz sürətinlə məşq.",
      "Sınıfta canlı quiz, evde kendi hızında pratik.",
      "ცოცხალი ვიქტორინა კლასში, ვარჯიში სახლში შენს ტემპში.",
    ],
    hostHint: [
      "Sualları seç, PIN-i paylaş və viktorinaya başla.",
      "Soruları seç, PIN’i paylaş ve quizi başlat.",
      "აირჩიე კითხვები, გააზიარე PIN და დაიწყე ვიქტორინა.",
    ],
    hostLogin: [
      "Otaq açmaq üçün hesabına daxil ol.",
      "Oda açmak için hesabına giriş yap.",
      "ოთახის გასახსნელად შედი შენს ანგარიშზე.",
    ],
    hostPermission: [
      "Otaq açmaq üçün müəllim müraciətin təsdiqlənməlidir.",
      "Oda açmak için öğretmen başvurun onaylanmalı.",
      "ოთახის გასახსნელად მასწავლებლის განაცხადი უნდა დამტკიცდეს.",
    ],
    chooseQuiz: ["Viktorinanı seç", "Quiz seç", "აირჩიე ვიქტორინა"],
    noQuizzes: [
      "Hələ viktorinan yoxdur.",
      "Henüz bir quizin yok.",
      "ვიქტორინა ჯერ არ გაქვს.",
    ],
    demoRoom: ["Hazır demo otağı", "Hazır demo oda", "მზა დემო ოთახი"],
    demoRoomHint: [
      "Beş hazır riyaziyyat sualı ilə PIN-li otaq aç.",
      "Beş hazır matematik sorusuyla PIN’li oda aç.",
      "გახსენი PIN-იანი ოთახი მათემატიკის ხუთი მზა კითხვით.",
    ],
    openDemo: ["Demo otağını aç", "Demo odayı aç", "დემო ოთახის გახსნა"],
    adminPanel: ["Admin paneli", "Admin paneli", "ადმინისტრატორის პანელი"],
    googleUnavailable: [
      "Google girişi hələ aktiv deyil. E-poçtla daxil ola bilərsən.",
      "Google girişi henüz etkin değil. E-postayla giriş yapabilirsin.",
      "Google-ით შესვლა ჯერ გამორთულია. შეგიძლია ელფოსტით შეხვიდე.",
    ],
    emailUnconfirmed: [
      "Hesabın qeydiyyatdadır. Əvvəl e-poçtundakı təsdiq keçidini aç.",
      "Hesabın kayıtlı. Önce e-postandaki doğrulama bağlantısını aç.",
      "ანგარიში რეგისტრირებულია. ჯერ ელფოსტაში დადასტურების ბმული გახსენი.",
    ],
    emailLinkError: [
      "E-poçt keçidi açılmadı və ya vaxtı bitib. Yeni məktub istə.",
      "E-posta bağlantısı açılamadı veya süresi doldu. Yeni e-posta iste.",
      "ელფოსტის ბმული ვერ გაიხსნა ან ვადა გაუვიდა. მოითხოვე ახალი წერილი.",
    ],
    forgotPassword: [
      "Şifrəni unutmusan?",
      "Şifreni mi unuttun?",
      "პაროლი დაგავიწყდა?",
    ],
    resendEmail: [
      "Təsdiq məktubunu yenidən göndər",
      "Doğrulama e-postasını yeniden gönder",
      "დადასტურების წერილის ხელახლა გაგზავნა",
    ],
    sendEmail: ["Məktub göndər", "E-posta gönder", "წერილის გაგზავნა"],
    recoverySent: [
      "Bu ünvanda hesab varsa, şifrəni yeniləmək üçün e-poçt gələcək.",
      "Bu adreste hesap varsa şifre yenileme e-postası gelecek.",
      "თუ ამ მისამართზე ანგარიში არსებობს, პაროლის აღდგენის წერილს მიიღებ.",
    ],
    newPassword: ["Yeni şifrə", "Yeni şifre", "ახალი პაროლი"],
    emailRateLimit: [
      "E-poçt limiti dolub. Bir az gözləyib yenidən cəhd et.",
      "E-posta sınırına ulaşıldı. Biraz bekleyip tekrar dene.",
      "ელფოსტის ლიმიტი ამოიწურა. ცოტა მოიცადე და ხელახლა სცადე.",
    ],
    emailDeliveryError: [
      "Təsdiq məktubunu göndərmək mümkün olmadı. E-poçt ünvanını yoxla və bir az sonra yenidən cəhd et.",
      "Doğrulama e-postası gönderilemedi. Adresi kontrol edip biraz sonra tekrar dene.",
      "დადასტურების წერილი ვერ გაიგზავნა. შეამოწმე მისამართი და მოგვიანებით სცადე.",
    ],
    codeLogin: [
      "E-poçt kodu ilə daxil ol",
      "E-posta koduyla giriş yap",
      "ელფოსტის კოდით შესვლა",
    ],
    sendCode: ["Kod göndər", "Kod gönder", "კოდის გაგზავნა"],
    emailCode: ["6 rəqəmli kod", "6 haneli kod", "6-ნიშნა კოდი"],
    verifyCode: ["Kodu təsdiqlə", "Kodu doğrula", "კოდის დადასტურება"],
    resendCode: ["Yeni kod göndər", "Yeni kod gönder", "ახალი კოდის გაგზავნა"],
    changeEmail: ["E-poçtu dəyiş", "E-postayı değiştir", "ელფოსტის შეცვლა"],
    codeEmailHint: [
      "Kodu bu e-poçta göndərdik",
      "Kodu şu e-posta adresine gönderdik",
      "კოდი გავაგზავნეთ ამ მისამართზე",
    ],
    emailCodeSent: [
      "Məktubdakı 6 rəqəmli kodu bura yaz.",
      "E-postadaki 6 haneli kodu buraya yaz.",
      "შეიყვანე წერილში მოცემული 6-ნიშნა კოდი.",
    ],
    invalidEmailCode: [
      "Kod yanlışdır və ya vaxtı bitib. Yenidən yoxla və ya yeni kod istə.",
      "Kod hatalı veya süresi dolmuş. Tekrar kontrol et veya yeni kod iste.",
      "კოდი არასწორია ან ვადაგასულია. შეამოწმე ან მოითხოვე ახალი კოდი.",
    ],
    bonus: ["Bonus sual · 2×", "Bonus soru · 2×", "ბონუს კითხვა · 2×"],
    duplicate: ["Surətini yarat", "Çoğalt", "დუბლირება"],
    firstQuizBadge: [
      "İlk viktorina tamamlandı",
      "İlk quiz tamamlandı",
      "პირველი ვიქტორინა დასრულდა",
    ],
    roomAnalysis: ["Sual təhlili", "Soru analizi", "კითხვების ანალიზი"],
    averageScore: ["Orta bal", "Ortalama puan", "საშუალო ქულა"],
    averageTime: [
      "Orta cavab vaxtı",
      "Ortalama yanıt süresi",
      "პასუხის საშუალო დრო",
    ],
    accuracy: [
      "Düzgün cavab faizi",
      "Doğru yanıt oranı",
      "სწორი პასუხების წილი",
    ],
    searchPlayers: ["Oyunçu axtar", "Oyuncu ara", "მოთამაშის ძებნა"],
    waitingAnswer: ["Cavab gözlənilir", "Yanıt bekleniyor", "პასუხის მოლოდინი"],
    previousAvatar: ["Əvvəlki avatar", "Önceki avatar", "წინა ავატარი"],
    nextAvatar: ["Növbəti avatar", "Sonraki avatar", "შემდეგი ავატარი"],
    avatarFrame: ["Avatar çərçivəsi", "Avatar çerçevesi", "ავატარის ჩარჩო"],
    plain: ["Sadə", "Sade", "სადა"],
    lavender: ["Lavanda", "Lavanta", "ლავანდა"],
    amber: ["Kəhrəba", "Kehribar", "ქარვა"],
    aurora: ["Qütb işığı", "Kutup ışığı", "პოლარული ნათება"],
    quizHistory: [
      "Viktorina tarixçəsi",
      "Quiz geçmişi",
      "ვიქტორინების ისტორია",
    ],
    exportResults: [
      "Nəticələri ixrac et",
      "Sonuçları dışa aktar",
      "შედეგების ექსპორტი",
    ],
    scoreSystem: ["Bal sistemi", "Puan sistemi", "ქულების სისტემა"],
    sound: ["Səs", "Ses", "ხმა"],
    music: ["Musiqi", "Müzik", "მუსიკა"],
    effects: ["Səs effektləri", "Ses efektleri", "ხმოვანი ეფექტები"],
    mute: ["Səsi söndür", "Sesi kapat", "ხმის გამორთვა"],
    connected: ["Qoşulub", "Bağlı", "დაკავშირებული"],
    skipPodium: ["Animasiyanı keç", "Animasyonu geç", "ანიმაციის გამოტოვება"],
    showRankings: ["Tam sıralama", "Tam sıralama", "სრული რეიტინგი"],
    disconnected: ["Bağlantı kəsilib", "Bağlantı kesildi", "კავშირი გაწყდა"],
    chooseSubject: [
      "Başlamaq üçün fənn seç",
      "Başlamak için ders seç",
      "დასაწყებად აირჩიე საგანი",
    ],
    chooseGrade: [
      "Davam etmək üçün sinif seç",
      "Devam etmek için sınıf seç",
      "გასაგრძელებლად აირჩიე კლასი",
    ],
    chooseYear: [
      "Davam etmək üçün imtahan ili seç",
      "Devam etmek için sınav yılı seç",
      "გასაგრძელებლად აირჩიე გამოცდის წელი",
    ],
    starting: ["Oyun başlayır", "Oyun başlıyor", "თამაში იწყება"],
    questionLoading: [
      "Sual yüklənir…",
      "Soru yükleniyor…",
      "კითხვა იტვირთება…",
    ],
    sending: ["Cavab göndərilir…", "Cevap gönderiliyor…", "პასუხი იგზავნება…"],
    podium: ["İlk üç oyunçu", "İlk üç oyuncu", "საუკეთესო სამი მოთამაშე"],
    join: ["PIN ilə qoşul", "PIN ile katıl", "PIN-ით შესვლა"],
    enterPin: ["Otaq PIN-i", "Oda PIN’i", "ოთახის PIN-კოდი"],
    continue: ["Davam et", "Devam et", "გაგრძელება"],
    home: ["Ana səhifə", "Ana sayfa", "მთავარი"],
    practice: ["Özünü sına", "Kendini Dene", "გამოსცადე თავი"],
    sezAcLesson: [
      "SezAc-da dərsə bax",
      "SezAc’ta dersi aç",
      "გაკვეთილის გახსნა SezAc-ში",
    ],
    practiceHint: [
      "Öz sürətinlə sualları həll et.",
      "Soruları kendi hızında çöz.",
      "უპასუხე კითხვებს შენს ტემპში.",
    ],
    login: ["Daxil ol", "Giriş yap", "შესვლა"],
    panel: ["Panel", "Panel", "მართვის პანელი"],
    signup: ["Qeydiyyatdan keç", "Kayıt ol", "რეგისტრაცია"],
    google: ["Google ilə daxil ol", "Google ile giriş yap", "Google-ით შესვლა"],
    email: ["E-poçt", "E-posta", "ელფოსტა"],
    password: ["Şifrə", "Şifre", "პაროლი"],
    emailSent: [
      "Qeydiyyatı təsdiqləmək üçün e-poçtunu yoxla.",
      "Kaydı doğrulamak için e-postanı kontrol et.",
      "რეგისტრაციის დასადასტურებლად შეამოწმე ელფოსტა.",
    ],
    oauthError: [
      "Giriş tamamlanmadı. Yenidən cəhd et.",
      "Giriş tamamlanmadı. Tekrar dene.",
      "შესვლა ვერ დასრულდა. ხელახლა სცადე.",
    ],
    authError: [
      "Giriş məlumatlarını yoxla və yenidən cəhd et.",
      "Giriş bilgilerini kontrol edip tekrar dene.",
      "შეამოწმე შესვლის მონაცემები და ხელახლა სცადე.",
    ],
    logout: ["Çıxış", "Çıkış yap", "გასვლა"],
    name: ["Görünən ad", "Görünen ad", "საჩვენებელი სახელი"],
    profile: ["Profil", "Profil", "პროფილი"],
    avatar: ["Avatar", "Avatar", "ავატარი"],
    eraser: ["Raven", "Raven", "Raven"],
    calculator: ["Kairo", "Kairo", "Kairo"],
    globe: ["Zyne", "Zyne", "Zyne"],
    compass: ["Kompas", "Pusula", "კომპასი"],
    telescope: ["Raket", "Roket", "რაკეტა"],
    pen: ["Lynx", "Lynx", "Lynx"],
    lamp: ["Velis", "Velis", "Velis"],
    knight: ["Şahmat atı", "Satranç atı", "ჭადრაკის მხედარი"],
    book: ["Orion", "Orion", "Orion"],
    save: ["Saxla", "Kaydet", "შენახვა"],
    saved: ["Saxlanıldı.", "Kaydedildi.", "შენახულია."],
    developer: ["Tərtibatçı", "Geliştirici", "დეველოპერი"],
    language: ["Dil", "Dil", "ენა"],
    soundMuted: ["Səs bağlıdır", "Ses kapalı", "ხმა გამორთულია"],
    soundActive: ["Səs açıqdır", "Ses açık", "ხმა ჩართულია"],
    dark: ["Tünd rejim", "Koyu tema", "მუქი თემა"],
    light: ["Açıq rejim", "Açık tema", "ღია თემა"],
    missingConfig: [
      "Supabase bağlantısı qurulmayıb. Quraşdırma təlimatı README-dədir.",
      "Supabase bağlantısı kurulmamış. Kurulum adımları README’de.",
      "Supabase კავშირი არ არის დაყენებული. ინსტრუქცია მოცემულია README-ში.",
    ],
    pinError: [
      "Otaq tapılmadı və ya cəhd limiti doldu. PIN-i yoxlayıb bir dəqiqə sonra cəhd et.",
      "Oda bulunamadı veya deneme sınırı doldu. PIN’i kontrol edip bir dakika sonra dene.",
      "ოთახი ვერ მოიძებნა ან ცდების ლიმიტი ამოიწურა. შეამოწმე PIN და სცადე ერთ წუთში.",
    ],
    forbidden: [
      "Bu əməliyyata icazən yoxdur. Hesabını və otaq üzvlüyünü yoxla.",
      "Bu işlem için yetkin yok. Hesabını ve oda üyeliğini kontrol et.",
      "ამ მოქმედების ნებართვა არ გაქვს. შეამოწმე ანგარიში და ოთახის წევრობა.",
    ],
    network: [
      "Əməliyyat tamamlanmadı. Bağlantını yoxla və yenidən cəhd et.",
      "İşlem tamamlanmadı. Bağlantıyı kontrol edip tekrar dene.",
      "მოქმედება ვერ დასრულდა. შეამოწმე კავშირი და ხელახლა სცადე.",
    ],
    loading: ["Yüklənir…", "Yükleniyor…", "იტვირთება…"],
    retry: ["Yenidən cəhd et", "Tekrar dene", "ხელახლა სცადე"],
    guest: ["Qonaq", "Misafir", "სტუმარი"],
    lobby: [
      "Müəllimin viktorinaya başlaması gözlənilir…",
      "Öğretmenin quizi başlatması bekleniyor…",
      "დაელოდე, სანამ მასწავლებელი დაიწყებს ვიქტორინას…",
    ],
    answered: ["Cavab qəbul edildi", "Cevabın alındı", "პასუხი მიღებულია"],
    expired: ["Vaxt bitdi", "Süre doldu", "დრო ამოიწურა"],
    closed: ["Otaq bağlandı.", "Oda kapatıldı.", "ოთახი დაიხურა."],
    results: ["Nəticələr", "Sonuçlar", "შედეგები"],
    score: ["Bal", "Puan", "ქულა"],
    rank: ["Sıra", "Sıra", "ადგილი"],
    answer: ["Cavabın", "Cevabın", "შენი პასუხი"],
    correct: ["Düzgün cavab", "Doğru cevap", "სწორი პასუხი"],
    blank: ["Cavabsız", "Boş", "უპასუხო"],
    wrong: ["Səhv", "Yanlış", "არასწორი"],
    explanation: ["İzah", "Açıklama", "განმარტება"],
    teacherApply: [
      "Müəllim müraciəti",
      "Öğretmen başvurusu",
      "მასწავლებლის განაცხადი",
    ],
    fullName: ["Ad və soyad", "Ad ve soyad", "სახელი და გვარი"],
    school: ["Məktəb", "Okul", "სკოლა"],
    schoolEmail: [
      "Məktəb e-poçtu (istəyə bağlı)",
      "Okul e-postası (isteğe bağlı)",
      "სკოლის ელფოსტა (არასავალდებულო)",
    ],
    pending: ["Gözləmədə", "Beklemede", "განხილვის მოლოდინში"],
    approved: ["Təsdiqlənib", "Onaylandı", "დამტკიცებულია"],
    rejected: ["Rədd edilib", "Reddedildi", "უარყოფილია"],
    revoked: ["Yetki ləğv edilib", "Yetki kaldırıldı", "უფლება გაუქმებულია"],
    approve: ["Təsdiqlə", "Onayla", "დამტკიცება"],
    reject: ["Rədd et", "Reddet", "უარყოფა"],
    revoke: ["Yetkini ləğv et", "Yetkiyi kaldır", "უფლების გაუქმება"],
    applications: ["Müraciətlər", "Başvurular", "განაცხადები"],
    activeRooms: ["Aktiv otaqlar", "Aktif odalar", "აქტიური ოთახები"],
    online: [
      "Son 25 saniyədə qoşulu iştirakçılar",
      "Son 25 saniyede bağlı katılımcılar",
      "ბოლო 25 წამში აქტიური მონაწილეები",
    ],
    quizzes: ["Viktorinalarım", "Quizlerim", "ჩემი ვიქტორინები"],
    rooms: ["Otaqlarım", "Odalarım", "ჩემი ოთახები"],
    newQuiz: ["Yeni viktorina", "Yeni quiz", "ახალი ვიქტორინა"],
    title: ["Başlıq", "Başlık", "სათაური"],
    openRoom: ["Otaq aç", "Oda aç", "ოთახის გახსნა"],
    cancelRoom: ["Otağı bağla", "Odayı kapat", "ოთახის დახურვა"],
    cancel: ["Ləğv et", "Vazgeç", "გაუქმება"],
    confirmClose: [
      "Otağı bağlamaq istəyirsən?",
      "Odayı kapatmak istiyor musun?",
      "გსურს ოთახის დახურვა?",
    ],
    open: ["Aç", "Aç", "გახსნა"],
    edit: ["Düzəliş et", "Düzenle", "რედაქტირება"],
    preview: ["Önizlə", "Önizle", "წინასწარი ნახვა"],
    library: ["Sual bankı", "Soru havuzu", "კითხვების ბანკი"],
    add: ["Sual əlavə et", "Soru ekle", "კითხვის დამატება"],
    remove: ["Çıxar", "Çıkar", "ამოღება"],
    up: ["Yuxarı", "Yukarı", "ზემოთ"],
    down: ["Aşağı", "Aşağı", "ქვემოთ"],
    question: ["Sual", "Soru", "კითხვა"],
    image: [
      "Şəkil URL-i (HTTPS)",
      "Görsel URL’si (HTTPS)",
      "სურათის URL (HTTPS)",
    ],
    seconds: ["Saniyə", "Saniye", "წამი"],
    participants: ["İştirakçılar", "Katılımcılar", "მონაწილეები"],
    start: ["Başlat", "Başlat", "დაწყება"],
    previous: ["Əvvəlki", "Önceki", "წინა"],
    next: ["Növbəti", "Sonraki", "შემდეგი"],
    finish: ["Bitir", "Bitir", "დასრულება"],
    topWrong: [
      "Ən çox səhv edilən 3 sual",
      "En çok yanlış yapılan 3 soru",
      "3 კითხვა ყველაზე მეტი შეცდომით",
    ],
    subject: ["Fənn", "Ders", "საგანი"],
    math: ["Riyaziyyat", "Matematik", "მათემატიკა"],
    georgian: ["Gürcü dili", "Gürcüce", "ქართული ენა"],
    english: ["İngilis dili", "İngilizce", "ინგლისური ენა"],
    yearPath: [
      "Keçmiş imtahan sualları",
      "Çıkmış Sorular",
      "წინა გამოცდების კითხვები",
    ],
    levelPath: ["Səviyyəyə görə", "Seviyeye Göre", "დონის მიხედვით"],
    year: ["NAEC ili", "NAEC yılı", "NAEC-ის წელი"],
    variant: ["Variant", "Varyant", "ვარიანტი"],
    grade: ["Sinif", "Sınıf", "კლასი"],
    topic: ["Mövzu", "Konu", "თემა"],
    difficulty: ["Çətinlik", "Zorluk", "სირთულე"],
    easy: ["Asan", "Kolay", "მარტივი"],
    normal: ["Orta", "Normal", "საშუალო"],
    hard: ["Çətin", "Zor", "რთული"],
    mixed: ["Qarışıq", "Karışık", "შერეული"],
    all: ["Hamısı", "Tümü", "ყველა"],
    unavailable: ["Hazır deyil", "Hazır değil", "მზად არ არის"],
    empty: [
      "Bu seçimdə sual yoxdur.",
      "Bu seçimde soru yok.",
      "ამ არჩევანში კითხვები არ არის.",
    ],
    noItems: [
      "Hələ heç nə yoxdur.",
      "Henüz kayıt yok.",
      "ჩანაწერები ჯერ არ არის.",
    ],
    select: ["Seç", "Seç", "არჩევა"],
    demo: ["Demo", "Demo", "დემო"],
    official: ["Rəsmi sual", "Resmî soru", "ოფიციალური კითხვა"],
    adapted: [
      "Mənbədən uyğunlaşdırılıb",
      "Kaynaktan uyarlandı",
      "წყაროდან ადაპტირებულია",
    ],
    original: ["Orijinal sual", "Özgün soru", "ორიგინალური კითხვა"],
    source: ["Mənbə", "Kaynak", "წყარო"],
    translation: [
      "Yoxlanılmış tərcümə",
      "Kontrol edilmiş çeviri",
      "შემოწმებული თარგმანი",
    ],
    originalLanguage: ["Orijinal dil", "Orijinal dil", "ორიგინალის ენა"],
    en: ["İngiliscə", "İngilizce", "ინგლისური"],
    numbers: ["Ədədlər", "Sayılar", "რიცხვები"],
    geometry: ["Həndəsə", "Geometri", "გეომეტრია"],
    algebra: ["Cəbr", "Cebir", "ალგებრა"],
    grammar: ["Qrammatika", "Dil bilgisi", "გრამატიკა"],
    vocabulary: ["Söz ehtiyatı", "Kelime bilgisi", "ლექსიკა"],
    roomChanged: [
      "Otağın vəziyyəti dəyişib. Məlumat yenilənir.",
      "Oda durumu değişti. Bilgiler güncelleniyor.",
      "ოთახის მდგომარეობა შეიცვალა. მონაცემები ახლდება.",
    ],
    invalidQuiz: [
      "1–100 sual əlavə et və hər sualın məlumatlarını yoxla.",
      "1–100 soru ekle ve her sorunun bilgilerini kontrol et.",
      "დაამატე 1–100 კითხვა და შეამოწმე თითოეული მათგანის მონაცემები.",
    ],
    invalidEmail: [
      "Məktəb e-poçtunu yoxla.",
      "Okul e-postasını kontrol et.",
      "შეამოწმე სკოლის ელფოსტა.",
    ],
    invalidChoice: [
      "Etibarlı cavab seç.",
      "Geçerli bir şık seç.",
      "აირჩიე სწორი ფორმატის პასუხი.",
    ],
    time: ["Qalan vaxt", "Kalan süre", "დარჩენილი დრო"],
    durationHint: ["5–600 saniyə", "5–600 saniye", "5–600 წამი"],
    signupHint: ["Ən az 8 simvol", "En az 8 karakter", "მინიმუმ 8 სიმბოლო"],
  };
function k3(e, E) {
  return i1[E] ?? b3[E]?.[Object.keys(i1).indexOf(e)] ?? E;
}
const R = {
    language: Object.hasOwn(i1, localStorage.getItem("quiz-language"))
      ? localStorage.getItem("quiz-language")
      : "az",
    theme: ["dark", "light"].includes(localStorage.getItem("quiz-theme"))
      ? localStorage.getItem("quiz-theme")
      : null,
  },
  L8 = matchMedia("(prefers-color-scheme: dark)"),
  P1 = () => R.theme ?? (L8.matches ? "dark" : "light"),
  i = (e) => k3(R.language, e),
  X = ["A", "B", "C", "D"],
  u = (e) =>
    String(e ?? "").replace(
      /[&<>"']/g,
      (E) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[E],
    );
function O1() {
  ((document.documentElement.dataset.theme = P1()),
    (document.documentElement.lang = R.language));
}
L8.addEventListener("change", O1);
function V(e) {
  return String(e ?? "")
    .split(/(\$[^$\n]+\$)/g)
    .map((E, t) =>
      t % 2
        ? d3.renderToString(E.slice(1, -1), {
            throwOnError: !1,
            trust: !1,
            maxExpand: 100,
            maxSize: 10,
          })
        : u(E),
    )
    .join("");
}
function G8(e) {
  try {
    return new URL(e).protocol === "https:" ? u(e) : "";
  } catch {
    return "";
  }
}
function g(e, E, t = "", a = "") {
  return `<button type="button" class="${t}" data-action="${E}" ${a}>${u(i(e))}</button>`;
}
const P = (e, E, t = "") => `<a class="${t}" href="#/${E}">${u(i(e))}</a>`,
  L = (e = "noItems") =>
    e === "loading"
      ? `<p class="muted loading-state" role="status">${i(e)}</p><div class="loading-placeholder" aria-hidden="true"></div>`
      : `<p class="muted">${i(e)}</p>`,
  j = (e) => `<h1>${i(e)}</h1>`;
let $3 = 0;
const Y = (e, E = "plain") =>
  `<span class="avatar" data-frame="${u(E)}" data-character="${u(e)}" role="img" aria-label="${u(i(e))}">${T8[e]?.replaceAll("__ART__", "quizoo-avatar-" + ++$3) ?? ""}</span>`;
function T(e, E, t = "", a = "") {
  return `<label>${i(e)}<input name="${E}" value="${u(t)}" ${a}></label>`;
}
function Z1(e, E, t, a = "") {
  return `<label>${i(e)}<textarea name="${E}" ${a}>${u(t)}</textarea></label>`;
}
function j1(e, E, t, a = !1) {
  return `<option value="${u(e)}" ${e === t ? "selected" : ""} ${a ? "disabled" : ""}>${u(E)}</option>`;
}
const a8 = (e, E, t, a = "") =>
    `<label>${i(e)}<select name="${E}" ${a}>${t.join("")}</select></label>`,
  W = (e) => `<button class="primary" type="submit">${i(e)}</button>`,
  m = (e, E = "") => `<section class="card ${E}">${e}</section>`;
function m1(e, E = u(i(e))) {
  const t = {
    correct: "✓",
    wrong: "×",
    blank: "–",
    answered: "✓",
    sending: "…",
  }[e];
  return `<p class="feedback" data-feedback="${e}" role="status"><span aria-hidden="true">${t}</span>${E}</p>`;
}
const w3 = ["plain", "lavender", "amber", "aurora"];
function C3(e = "plain") {
  return `<fieldset class="frame-picker"><legend>${i("avatarFrame")}</legend>
    <input type="hidden" name="frame" value="${u(e)}">
    <div class="frame-options">${w3
      .map(
        (
          E,
        ) => `<button type="button" data-frame-choice="${E}" aria-pressed="${E === e}">
      <span class="frame-sample" data-frame="${E}" aria-hidden="true"></span><span>${i(E)}</span>
    </button>`,
      )
      .join("")}</div></fieldset>`;
}
function _3(e = "book", E = "plain") {
  const t = Object.hasOwn(T8, e) && !H1.includes(e) ? [...H1, e] : H1,
    a = Math.max(0, t.indexOf(e));
  return `<fieldset class="avatar-picker" data-avatar-picker data-frame="${u(E)}">
    <legend class="sr-only">${i("avatar")}</legend>
    <input type="hidden" name="avatar" value="${t[a]}">
    <div class="avatar-stage" role="radiogroup" aria-label="${u(i("avatar"))}"><div class="stage-halo" aria-hidden="true"></div>${t
      .map((n, o) => {
        const r =
          ((o - a + t.length + Math.floor(t.length / 2)) % t.length) -
          Math.floor(t.length / 2);
        return `<button class="avatar-card" type="button" role="radio" data-avatar-choice="${n}" data-offset="${r}"
        aria-label="${u(i(n))}" aria-checked="${o === a}" tabindex="${o === a ? 0 : -1}">${Y(n)}</button>`;
      })
      .join("")}</div>
    <div class="avatar-controls">
      <button type="button" data-avatar-step="-1" aria-label="${i("previousAvatar")}">‹</button>
      <strong class="character-name" aria-live="polite">${i(t[a])}</strong>
      <button type="button" data-avatar-step="1" aria-label="${i("nextAvatar")}">›</button>
    </div>
    <div class="avatar-positions" aria-hidden="true">${t.map((n, o) => `<i data-avatar-position ${o === a ? "data-active" : ""}></i>`).join("")}</div>
    </fieldset>`;
}
function n8(e) {
  const E = e?.source;
  if (!E?.kind) return "";
  const t = G8(E.url),
    a = [E.year, E.variant, E.number ? "#" + E.number : ""]
      .filter(Boolean)
      .map(u)
      .join(" · "),
    n =
      E.language && E.language !== E.originalLanguage
        ? ` · ${i("translation")} (${u(i(E.language))}) · ${i("originalLanguage")}: ${u(i(E.originalLanguage))}`
        : "";
  return `<div class="source">${i(E.kind)}${a ? " · " + a : ""}${n}
    ${t ? ` · <a href="${t}" rel="noopener noreferrer" target="_blank">${i("source")}</a>` : ""}</div>`;
}
function b1(e) {
  const E = G8(e?.image);
  return `${e?.bonus ? `<span class="bonus-sticker" aria-label="${i("bonus")}">2×</span>` : ""}${n8(e)}<div class="prompt">${V(e?.text)}</div>
    ${E ? `<img class="question-image" src="${E}" alt="${i("question")}" referrerpolicy="no-referrer">` : ""}`;
}
function o8(e, E, t, a) {
  return `<div class="choices">${e.options
    .map(
      (
        n,
        o,
      ) => `<button type="button" class="choice ${o === E ? "selected" : ""}" aria-pressed="${o === E}"
      data-action="${t}" data-id="${o}" ${a ? "disabled" : ""}><strong>${X[o]}</strong><span>${V(n)}</span></button>`,
    )
    .join("")}</div>`;
}
function P8(e) {
  return e
    .map(
      (
        { question: E, correct: t, choice: a, explanation: n, position: o },
        r,
      ) =>
        m(
          `<small>${i("question")} ${o ?? r + 1}</small>${b1(E)}
    ${m1(a == null ? "blank" : a === t ? "correct" : "wrong")}
    <p>${i("answer")} · ${a == null ? i("blank") : V(E.options[a])}</p>
    <p>${i("correct")} · ${V(E.options[t])}</p>
    ${n ? `<details class="explanation"><summary>${i("explanation")}</summary><div class="detail">${V(n)}</div></details>` : ""}`,
          "result-review",
        ),
    )
    .join("");
}
const x3 = JSON.parse(
    '[{"id":"naec-2024-georgian-language-literature-ka-standard-i","subject":"georgian","year":2024,"language":"ka","variant":"I","session":"standard","paper":"https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%E1%83%93%E1%83%90%20%E1%83%9A%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%90%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%90%20-%20I%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98.pdf","scoring":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%E1%83%93%E1%83%90%20%E1%83%9A%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%90%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%90%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98%20%E1%83%93%E1%83%90%20%E1%83%99%E1%83%A0%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%98%E1%83%A3%E1%83%9B%E1%83%94%E1%83%91%E1%83%98.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2024-georgian-language-literature-ka-standard-ii","subject":"georgian","year":2024,"language":"ka","variant":"II","session":"standard","paper":"https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%E1%83%93%E1%83%90%20%E1%83%9A%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%90%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%90%20-%20II%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98.pdf","scoring":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%E1%83%93%E1%83%90%20%E1%83%9A%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%90%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%90%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98%20%E1%83%93%E1%83%90%20%E1%83%99%E1%83%A0%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%98%E1%83%A3%E1%83%9B%E1%83%94%E1%83%91%E1%83%98.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2024-georgian-language-literature-ka-standard-iii","subject":"georgian","year":2024,"language":"ka","variant":"III","session":"standard","paper":"https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%E1%83%93%E1%83%90%20%E1%83%9A%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%90%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%90%20-%20III%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98.pdf","scoring":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%E1%83%93%E1%83%90%20%E1%83%9A%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%90%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%90%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98%20%E1%83%93%E1%83%90%20%E1%83%99%E1%83%A0%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%98%E1%83%A3%E1%83%9B%E1%83%94%E1%83%91%E1%83%98.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2024-georgian-language-literature-ka-standard-iv","subject":"georgian","year":2024,"language":"ka","variant":"IV","session":"standard","paper":"https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%E1%83%93%E1%83%90%20%E1%83%9A%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%90%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%90%20-%20IV%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98.pdf","scoring":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%E1%83%93%E1%83%90%20%E1%83%9A%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%90%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%90%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98%20%E1%83%93%E1%83%90%20%E1%83%99%E1%83%A0%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%98%E1%83%A3%E1%83%9B%E1%83%94%E1%83%91%E1%83%98.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2024-georgian-language-literature-ka-standard-v","subject":"georgian","year":2024,"language":"ka","variant":"V","session":"standard","paper":"https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%E1%83%93%E1%83%90%20%E1%83%9A%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%90%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%90%20-%20V%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98.pdf","scoring":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%E1%83%93%E1%83%90%20%E1%83%9A%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%90%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%90%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98%20%E1%83%93%E1%83%90%20%E1%83%99%E1%83%A0%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%98%E1%83%A3%E1%83%9B%E1%83%94%E1%83%91%E1%83%98.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2024-georgian-language-literature-ka-additional-unlabeled","subject":"georgian","year":2024,"language":"ka","variant":null,"session":"additional","paper":"https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98%20-%20%E1%83%93%E1%83%90%E1%83%9B%E1%83%90%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%E1%83%97%E1%83%98%20%E1%83%A1%E1%83%94%E1%83%A1%E1%83%98%E1%83%90.pdf","scoring":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%E1%83%93%E1%83%90%20%E1%83%9A%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%90%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%90%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98%20%E1%83%93%E1%83%90%20%E1%83%99%E1%83%A0%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%98%E1%83%A3%E1%83%9B%E1%83%94%E1%83%91%E1%83%98.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2024-foreign-languages-en-standard-i","subject":"english","year":2024,"language":"en","variant":"I","session":"standard","paper":"https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%201.pdf","scoring":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%98%E1%83%A1%20%E1%83%9E%E1%83%90%E1%83%A1%E1%83%A3%E1%83%AE%E1%83%94%E1%83%91%E1%83%98.pdf"],"audio":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/ENG%20ABIT%202024%20V1.mp3"],"rubrics":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%97%E1%83%94%E1%83%9B%E1%83%98%E1%83%A1%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90%20%282%29.pdf"]},{"id":"naec-2024-foreign-languages-en-standard-ii","subject":"english","year":2024,"language":"en","variant":"II","session":"standard","paper":"https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%202.pdf","scoring":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%98%E1%83%A1%20%E1%83%9E%E1%83%90%E1%83%A1%E1%83%A3%E1%83%AE%E1%83%94%E1%83%91%E1%83%98.pdf"],"audio":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/ENG%20ABIT%202024%20V2.mp3"],"rubrics":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%97%E1%83%94%E1%83%9B%E1%83%98%E1%83%A1%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90%20%282%29.pdf"]},{"id":"naec-2024-foreign-languages-en-standard-iii","subject":"english","year":2024,"language":"en","variant":"III","session":"standard","paper":"https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%203.pdf","scoring":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%98%E1%83%A1%20%E1%83%9E%E1%83%90%E1%83%A1%E1%83%A3%E1%83%AE%E1%83%94%E1%83%91%E1%83%98.pdf"],"audio":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/ENG%20ABIT%202024%20V3.mp3"],"rubrics":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%97%E1%83%94%E1%83%9B%E1%83%98%E1%83%A1%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90%20%282%29.pdf"]},{"id":"naec-2024-foreign-languages-en-standard-iv","subject":"english","year":2024,"language":"en","variant":"IV","session":"standard","paper":"https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%204.pdf","scoring":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%98%E1%83%A1%20%E1%83%9E%E1%83%90%E1%83%A1%E1%83%A3%E1%83%AE%E1%83%94%E1%83%91%E1%83%98.pdf"],"audio":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/ENG%20ABIT%202024%20V4.mp3"],"rubrics":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%97%E1%83%94%E1%83%9B%E1%83%98%E1%83%A1%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90%20%282%29.pdf"]},{"id":"naec-2024-foreign-languages-en-standard-v","subject":"english","year":2024,"language":"en","variant":"V","session":"standard","paper":"https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%205.pdf","scoring":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%98%E1%83%A1%20%E1%83%9E%E1%83%90%E1%83%A1%E1%83%A3%E1%83%AE%E1%83%94%E1%83%91%E1%83%98.pdf"],"audio":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/ENG%20ABIT%202024%20V5.mp3"],"rubrics":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%97%E1%83%94%E1%83%9B%E1%83%98%E1%83%A1%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90%20%282%29.pdf"]},{"id":"naec-2024-foreign-languages-en-additional-unlabeled","subject":"english","year":2024,"language":"en","variant":null,"session":"additional","paper":"https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%28%E1%83%93%E1%83%90%E1%83%9B%E1%83%90%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%E1%83%97%E1%83%98%20%E1%83%A1%E1%83%94%E1%83%A1%E1%83%98%E1%83%90%29.pdf","scoring":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%20-%20%E1%83%93%E1%83%90%E1%83%9B%E1%83%90%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%E1%83%97%E1%83%98%20%E1%83%A1%E1%83%94%E1%83%A1%E1%83%98%E1%83%90%20-%20%E1%83%A1%E1%83%AC%E1%83%9D%E1%83%A0%E1%83%98%20%E1%83%9E%E1%83%90%E1%83%A1%E1%83%A3%E1%83%AE%E1%83%94%E1%83%91%E1%83%98.pdf"],"audio":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%20-%20%E1%83%9B%E1%83%9D%E1%83%A1%E1%83%9B%E1%83%94%E1%83%9C%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%90%E1%83%95%E1%83%90%E1%83%A0%E1%83%AF%E1%83%98%E1%83%A8%E1%83%9D%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A9%E1%83%90%E1%83%9C%E1%83%90%E1%83%AC%E1%83%94%E1%83%A0%E1%83%98%20%28%E1%83%93%E1%83%90%E1%83%9B%E1%83%90%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%E1%83%97%E1%83%98%20%E1%83%A1%E1%83%94%E1%83%A1%E1%83%98%E1%83%90%29.mp3"],"rubrics":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%97%E1%83%94%E1%83%9B%E1%83%98%E1%83%A1%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90%20%282%29.pdf"]},{"id":"naec-2024-mathematics-ka-standard-i","subject":"math","year":2024,"language":"ka","variant":"I","session":"standard","paper":"https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%9B%E1%83%90%E1%83%97%E1%83%94%E1%83%9B%E1%83%90%E1%83%A2%E1%83%98%E1%83%99%E1%83%90%201.pdf","scoring":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%9B%E1%83%90%E1%83%97%E1%83%94%E1%83%9B%E1%83%90%E1%83%A2%E1%83%98%E1%83%99%E1%83%90/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90%20-%20I%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2024-mathematics-ka-standard-ii","subject":"math","year":2024,"language":"ka","variant":"II","session":"standard","paper":"https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%9B%E1%83%90%E1%83%97%E1%83%94%E1%83%9B%E1%83%90%E1%83%A2%E1%83%98%E1%83%99%E1%83%90%202.pdf","scoring":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%9B%E1%83%90%E1%83%97%E1%83%94%E1%83%9B%E1%83%90%E1%83%A2%E1%83%98%E1%83%99%E1%83%90/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90%20-%20II%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2024-mathematics-ka-additional-unlabeled","subject":"math","year":2024,"language":"ka","variant":null,"session":"additional","paper":"https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%9B%E1%83%90%E1%83%97%E1%83%94%E1%83%9B%E1%83%90%E1%83%A2%E1%83%98%E1%83%99%E1%83%90%20-%20%E1%83%93%E1%83%90%E1%83%9B%E1%83%90%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%E1%83%97%E1%83%98%20%E1%83%A1%E1%83%94%E1%83%A1%E1%83%98%E1%83%90.pdf","scoring":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%9B%E1%83%90%E1%83%97%E1%83%94%E1%83%9B%E1%83%90%E1%83%A2%E1%83%98%E1%83%99%E1%83%90/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90%20-%20III%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2025-georgian-language-literature-ka-standard-i","subject":"georgian","year":2025,"language":"ka","variant":"I","session":"standard","paper":"https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98%201.pdf","scoring":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%E1%83%93%E1%83%90%20%E1%83%9A%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%90%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%90%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2025-georgian-language-literature-ka-standard-ii","subject":"georgian","year":2025,"language":"ka","variant":"II","session":"standard","paper":"https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98%202.pdf","scoring":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%E1%83%93%E1%83%90%20%E1%83%9A%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%90%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%90%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2025-georgian-language-literature-ka-standard-iii","subject":"georgian","year":2025,"language":"ka","variant":"III","session":"standard","paper":"https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98%203.pdf","scoring":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%E1%83%93%E1%83%90%20%E1%83%9A%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%90%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%90%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2025-georgian-language-literature-ka-standard-iv","subject":"georgian","year":2025,"language":"ka","variant":"IV","session":"standard","paper":"https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98%204.pdf","scoring":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%E1%83%93%E1%83%90%20%E1%83%9A%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%90%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%90%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2025-foreign-languages-en-standard-i","subject":"english","year":2025,"language":"en","variant":"I","session":"standard","paper":"https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98%201.pdf","scoring":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90/ENG%20ABIT%202025%20%E1%83%9E%E1%83%90%E1%83%A1%E1%83%A3%E1%83%AE%E1%83%94%E1%83%91%E1%83%98.pdf"],"audio":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90/ENG%20ABIT%202025%20V1.mp3"],"rubrics":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90/%E1%83%97%E1%83%94%E1%83%9B%E1%83%98%E1%83%A1%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90%202025.pdf"]},{"id":"naec-2025-foreign-languages-en-standard-ii","subject":"english","year":2025,"language":"en","variant":"II","session":"standard","paper":"https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98%202.pdf","scoring":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90/ENG%20ABIT%202025%20%E1%83%9E%E1%83%90%E1%83%A1%E1%83%A3%E1%83%AE%E1%83%94%E1%83%91%E1%83%98.pdf"],"audio":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90/ENG%20ABIT%202025%20V2.mp3"],"rubrics":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90/%E1%83%97%E1%83%94%E1%83%9B%E1%83%98%E1%83%A1%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90%202025.pdf"]},{"id":"naec-2025-foreign-languages-en-standard-iii","subject":"english","year":2025,"language":"en","variant":"III","session":"standard","paper":"https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98%203.pdf","scoring":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90/ENG%20ABIT%202025%20%E1%83%9E%E1%83%90%E1%83%A1%E1%83%A3%E1%83%AE%E1%83%94%E1%83%91%E1%83%98.pdf"],"audio":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90/ENG%20ABIT%202025%20V3.mp3"],"rubrics":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90/%E1%83%97%E1%83%94%E1%83%9B%E1%83%98%E1%83%A1%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90%202025.pdf"]},{"id":"naec-2025-foreign-languages-en-standard-iv","subject":"english","year":2025,"language":"en","variant":"IV","session":"standard","paper":"https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98%204.pdf","scoring":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90/ENG%20ABIT%202025%20%E1%83%9E%E1%83%90%E1%83%A1%E1%83%A3%E1%83%AE%E1%83%94%E1%83%91%E1%83%98.pdf"],"audio":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90/ENG%20ABIT%202025%20V4.mp3"],"rubrics":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90/%E1%83%97%E1%83%94%E1%83%9B%E1%83%98%E1%83%A1%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90%202025.pdf"]},{"id":"naec-2025-mathematics-ka-standard-i","subject":"math","year":2025,"language":"ka","variant":"I","session":"standard","paper":"https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%9B%E1%83%90%E1%83%97%E1%83%94%E1%83%9B%E1%83%90%E1%83%A2%E1%83%98%E1%83%99%E1%83%90/Version_1_2025.pdf","scoring":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%9B%E1%83%90%E1%83%97%E1%83%94%E1%83%9B%E1%83%90%E1%83%A2%E1%83%98%E1%83%99%E1%83%90/I%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98_%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90_2025.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2025-mathematics-ka-standard-ii","subject":"math","year":2025,"language":"ka","variant":"II","session":"standard","paper":"https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%9B%E1%83%90%E1%83%97%E1%83%94%E1%83%9B%E1%83%90%E1%83%A2%E1%83%98%E1%83%99%E1%83%90/Version_2_2025.pdf","scoring":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%9B%E1%83%90%E1%83%97%E1%83%94%E1%83%9B%E1%83%90%E1%83%A2%E1%83%98%E1%83%99%E1%83%90/II%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98_%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90_2025.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2025-mathematics-ka-additional-unlabeled","subject":"math","year":2025,"language":"ka","variant":null,"session":"additional","paper":"https://www.naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%9B%E1%83%90%E1%83%97%E1%83%94%E1%83%9B%E1%83%90%E1%83%A2%E1%83%98%E1%83%99%E1%83%90/%E1%83%9B%E1%83%90%E1%83%97%E1%83%94%E1%83%9B%E1%83%90%E1%83%A2%E1%83%98%E1%83%99%E1%83%90%20-%20%E1%83%93%E1%83%90%E1%83%9B%E1%83%90%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%E1%83%97%E1%83%98%20%E1%83%A1%E1%83%94%E1%83%A1%E1%83%98%E1%83%90.pdf","scoring":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%9B%E1%83%90%E1%83%97%E1%83%94%E1%83%9B%E1%83%90%E1%83%A2%E1%83%98%E1%83%99%E1%83%90/%E1%83%93%E1%83%90%E1%83%9B%E1%83%90%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%E1%83%97%E1%83%98%20%E1%83%A1%E1%83%94%E1%83%A1%E1%83%98%E1%83%90_%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90_2025%20%281%29.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2026-georgian-language-literature-ka-standard-i","subject":"georgian","year":2026,"language":"ka","variant":"I","session":"standard","paper":"https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/I%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98.pdf","scoring":["https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98/%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98%201.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2026-georgian-language-literature-ka-standard-ii","subject":"georgian","year":2026,"language":"ka","variant":"II","session":"standard","paper":"https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/II%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98%20-%20%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%E1%83%93%E1%83%90%20%E1%83%9A%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%90%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%90.pdf","scoring":["https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98/%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98%202.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2026-georgian-language-literature-ka-standard-iii","subject":"georgian","year":2026,"language":"ka","variant":"III","session":"standard","paper":"https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/III%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98.pdf","scoring":["https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98/%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98%203.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2026-georgian-language-literature-ka-standard-iv","subject":"georgian","year":2026,"language":"ka","variant":"IV","session":"standard","paper":"https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/IV%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98.pdf","scoring":["https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98/%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98%204.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2026-foreign-languages-en-standard-i","subject":"english","year":2026,"language":"en","variant":"I","session":"standard","paper":"https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%20-%20%E1%83%9E%E1%83%98%E1%83%A0%E1%83%95%E1%83%94%E1%83%9A%E1%83%98%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98.pdf","scoring":["https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%28%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98%20I%29%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90.pdf"],"audio":["https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/ENG%20-%20V1.mp3"],"rubrics":["https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%98/%E1%83%97%E1%83%94%E1%83%9B%E1%83%98%E1%83%A1%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90.pdf"]},{"id":"naec-2026-foreign-languages-en-standard-ii","subject":"english","year":2026,"language":"en","variant":"II","session":"standard","paper":"https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%20-%20%E1%83%9B%E1%83%94%E1%83%9D%E1%83%A0%E1%83%94%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98.pdf","scoring":["https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%E1%83%A1%20%E1%83%94%E1%83%9C%E1%83%90%20%28%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98%20II%29%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90.pdf"],"audio":["https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/ENG-%20V2.mp3"],"rubrics":["https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%98/%E1%83%97%E1%83%94%E1%83%9B%E1%83%98%E1%83%A1%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90.pdf"]},{"id":"naec-2026-foreign-languages-en-standard-iii","subject":"english","year":2026,"language":"en","variant":"III","session":"standard","paper":"https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%20-%20%E1%83%9B%E1%83%94%E1%83%A1%E1%83%90%E1%83%9B%E1%83%94%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98.pdf","scoring":["https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%28%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98%20III%29%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90.pdf"],"audio":["https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/ENG%20-%20V3.mp3"],"rubrics":["https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%98/%E1%83%97%E1%83%94%E1%83%9B%E1%83%98%E1%83%A1%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90.pdf"]},{"id":"naec-2026-foreign-languages-en-standard-iv","subject":"english","year":2026,"language":"en","variant":"IV","session":"standard","paper":"https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%20-%20%E1%83%9B%E1%83%94%E1%83%9D%E1%83%97%E1%83%AE%E1%83%94%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98.pdf","scoring":["https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%28%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98%20IV%29%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90.pdf"],"audio":["https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/ENG%20-V4.mp3"],"rubrics":["https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%98/%E1%83%97%E1%83%94%E1%83%9B%E1%83%98%E1%83%A1%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90.pdf"]},{"id":"naec-2026-mathematics-ka-standard-i","subject":"math","year":2026,"language":"ka","variant":"I","session":"standard","paper":"https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%9B%E1%83%90%E1%83%97%E1%83%94%E1%83%9B%E1%83%90%E1%83%A2%E1%83%98%E1%83%99%E1%83%90/Version_1_2026.pdf","scoring":["https://www.naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%9B%E1%83%90%E1%83%97%E1%83%94%E1%83%9B%E1%83%90%E1%83%A2%E1%83%98%E1%83%99%E1%83%90/I%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98_%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90_2026.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2026-mathematics-ka-standard-ii","subject":"math","year":2026,"language":"ka","variant":"II","session":"standard","paper":"https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%9B%E1%83%90%E1%83%97%E1%83%94%E1%83%9B%E1%83%90%E1%83%A2%E1%83%98%E1%83%99%E1%83%90/Version_2_2026.pdf","scoring":["https://www.naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%9B%E1%83%90%E1%83%97%E1%83%94%E1%83%9B%E1%83%90%E1%83%A2%E1%83%98%E1%83%99%E1%83%90/II%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98_%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90_2026.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2025-georgian-language-literature-ka-additional-unlabeled","subject":"georgian","year":2025,"language":"ka","variant":null,"session":"additional","paper":"https://www.naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%E1%83%93%E1%83%90%20%E1%83%9A%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%90%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%90%20-%20%E1%83%93%E1%83%90%E1%83%9B%E1%83%90%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%E1%83%97%E1%83%98%20%E1%83%A1%E1%83%94%E1%83%A1%E1%83%98%E1%83%90.pdf","scoring":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%E1%83%93%E1%83%90%20%E1%83%9A%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%90%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%90%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2025-foreign-languages-en-additional-unlabeled","subject":"english","year":2025,"language":"en","variant":null,"session":"additional","paper":"https://www.naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%20-%20%E1%83%93%E1%83%90%E1%83%9B%E1%83%90%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%E1%83%97%E1%83%98%20%E1%83%A1%E1%83%94%E1%83%A1%E1%83%98%E1%83%90.pdf","scoring":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90/ENG%20ABIT%202025%20%E1%83%9E%E1%83%90%E1%83%A1%E1%83%A3%E1%83%AE%E1%83%94%E1%83%91%E1%83%98.pdf"],"audio":["https://www.naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90/ENG%20ABIT%202025%20%20%E1%83%93%E1%83%90%E1%83%9B%E1%83%90%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%E1%83%97%E1%83%98%20%E1%83%A1%E1%83%94%E1%83%A1%E1%83%98%E1%83%90.mp3"],"rubrics":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90/%E1%83%97%E1%83%94%E1%83%9B%E1%83%98%E1%83%A1%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90%202025.pdf"]}]',
  ),
  Y1 = 100;
function q3(e) {
  return {
    teacher: e,
    data: [],
    path: "level",
    subject: "",
    year: "",
    variant: "",
    grade: "",
    topic: "",
    difficulty: "mixed",
    contentLanguage: "original",
    questionCount: "all",
    items: [],
    chosen: new Set(),
    page: 0,
    pages: 0,
    ready: !1,
  };
}
async function S3(e) {
  ((e.data = await x("catalog")), (e.ready = !0));
}
const D1 = (e) =>
    [...new Set(e)].sort((E, t) =>
      String(E).localeCompare(String(t), "en", { numeric: !0 }),
    ),
  p8 = (e) => D1(e.map(String));
function D3(e) {
  return e.subject
    ? e.data.filter(
        (E) =>
          E.subject === e.subject &&
          (e.contentLanguage === "original" ||
            (E.languages ?? [E.language]).includes(e.contentLanguage)) &&
          (e.path === "years"
            ? e.year &&
              String(E.year) === e.year &&
              ["official", "adapted"].includes(E.kind) &&
              (!e.variant || (E.variant ?? "none") === e.variant)
            : e.grade &&
              String(E.grade) === e.grade &&
              (!e.topic || E.topic === e.topic) &&
              (e.difficulty === "mixed" || E.difficulty === e.difficulty)),
      )
    : [];
}
async function f8(e, E, t) {
  if (E === "questionCount") {
    e.questionCount = t;
    const l = t === "all" ? e.items.length : Number(t);
    e.chosen = new Set(e.items.slice(0, l).map((d) => d.source.id));
    return;
  }
  ((e[E] = t),
    E === "path" && (e.subject = ""),
    (E === "path" || E === "subject") &&
      ((e.year = e.grade = e.topic = e.variant = ""), (e.difficulty = "mixed")),
    E === "grade" && (e.topic = ""),
    E === "year" && (e.variant = ""),
    E !== "page" && (e.page = 0),
    (e.questionCount = "all"));
  const a = D3(e),
    n =
      !e.teacher && e.path === "level" && e.difficulty === "mixed" ? B3(a) : a;
  ((e.count = n.length), (e.pages = Math.ceil(n.length / Y1)));
  const o = n.slice(e.page * Y1, (e.page + 1) * Y1).map((l) => l.id),
    r = o.length
      ? await x("bank_items", {
          ids: o,
          lang: e.contentLanguage,
          teacher: e.teacher,
        })
      : [];
  ((e.items = r), (e.chosen = new Set(r.map((l) => l.source.id))));
}
function B3(e) {
  const E = ["normal", "hard", "easy"].map((t) =>
    e.filter((a) => a.difficulty === t),
  );
  return Array.from({ length: Math.max(...E.map((t) => t.length)) }, (t, a) =>
    E.flatMap((n) => (n[a] ? [n[a]] : [])),
  ).flat();
}
function z3(e) {
  const E = j(e.teacher ? "library" : "practice");
  if (!e.ready) return E + m(e.failed ? g("retry", "retry") : L("loading"));
  const t = e.data.filter((s) => s.subject === e.subject),
    a = t.filter((s) => ["official", "adapted"].includes(s.kind)),
    n = x3.filter((s) => s.subject === e.subject),
    o = D1(
      a
        .filter((s) => String(s.year) === e.year)
        .map((s) => s.variant || "none"),
    ),
    r = D1(t.filter((s) => String(s.grade) === e.grade).map((s) => s.topic)),
    l = (s, k, i3, A8 = "select") =>
      a8(
        s,
        k,
        [
          ...(A8 ? [j1("", i(A8), e[k])] : []),
          ...i3.map(([r3, s3, l3]) => j1(r3, s3, e[k], l3)),
        ],
        "data-filter",
      ),
    d = (s) => s.map((k) => [k, i(k)]),
    y = e.items
      .map(
        (
          s,
        ) => `<label class="catalog-item"><input type="checkbox" data-pick="${u(s.source.id)}"
    ${e.chosen.has(s.source.id) ? "checked" : ""}><div>${V(s.text)}${n8(s)}</div></label>`,
      )
      .join(""),
    $ = e.subject
      ? e.path === "years" && !e.year
        ? "chooseYear"
        : e.path === "level" && !e.grade
          ? "chooseGrade"
          : "empty"
      : "chooseSubject",
    b = e.path === "years" && n.filter((s) => String(s.year) === e.year),
    B = (s, k) =>
      `<a href="${u(s)}" target="_blank" rel="noopener noreferrer">${i(k)}</a>`,
    e1 = ["az", "tr", "ka", "en"],
    f =
      n.length || t.length
        ? new Set(t.flatMap((s) => s.languages ?? [s.language]))
        : new Set(e1);
  return (
    e.contentLanguage !== "original" && f.add(e.contentLanguage),
    E +
      m(
        `
    <div class="segmented" role="group">
      ${g("levelPath", "catalog-level", e.path === "level" ? "selected" : "", `aria-pressed="${e.path === "level"}"`)}
      ${g("yearPath", "catalog-years", e.path === "years" ? "selected" : "", `aria-pressed="${e.path === "years"}"`)}
    </div><div class="form-grid">
      ${l("subject", "subject", d(["math", "georgian", "english"]))}
      ${
        e.path === "years" && e.subject
          ? l(
              "year",
              "year",
              D1(["2024", "2025", "2026", ...p8(a.map((s) => s.year))]).map(
                (s) => [
                  s,
                  s,
                  !n.some((k) => String(k.year) === s) &&
                    !a.some((k) => String(k.year) === s),
                ],
              ),
            )
          : ""
      }
      ${
        o.some((s) => s !== "none") && e.path === "years"
          ? l(
              "variant",
              "variant",
              o.map((s) => [s, s === "none" ? i("blank") : s]),
              "all",
            )
          : ""
      }
      ${
        e.path === "level" && e.subject
          ? l(
              "grade",
              "grade",
              p8(t.map((s) => s.grade)).map((s) => [s, s]),
            )
          : ""
      }
      ${e.path === "level" && e.grade ? l("topic", "topic", d(r), "all") + l("difficulty", "difficulty", d(["mixed", "easy", "normal", "hard"]), null) : ""}
      ${e.path === "level" || a.length ? l("language", "contentLanguage", [["original", i("originalLanguage")], ...e1.filter((s) => f.has(s)).map((s) => [s, i(s)])], null) : ""}
      ${!e.teacher && e.path === "level" && e.items.length ? l("questionCount", "questionCount", [["all", i("all")], ...[5, 10, 15, 20].filter((s) => s < e.items.length).map((s) => [String(s), String(s)]), ["manual", i("customCount"), !0]], null) : ""}
    </div>
    ${
      b?.length
        ? `<section class="naec-documents"><h2>${i("naecDocuments")}</h2>
      <p>${i("naecDocumentsOnly")}</p><ul class="entries">${b
        .map(
          (
            s,
          ) => `<li><strong>${i(s.session === "additional" ? "additionalSession" : "standardSession")}${s.variant ? " · " + u(s.variant) : ""} · ${i(s.language)}</strong>
        <div class="source-links">${B(s.paper, "examPaper")}${s.scoring.map((k) => B(k, "examScoring")).join("")}
        ${s.audio.map((k) => B(k, "examAudio")).join("")}${s.rubrics.map((k) => B(k, "examRubric")).join("")}</div></li>`,
        )
        .join("")}</ul></section>`
        : ""
    }
    <div class="catalog-results">${
      y
        ? `<p class="source" role="status">${i("foundQuestions")} · ${e.count}
      <span class="selected-count">${i("selectedQuestions")} · <output data-catalog-picked>${e.chosen.size}</output></span></p>${y}`
        : b?.length
          ? ""
          : `<p class="muted" role="status">${i($)}</p>`
    }</div>
    ${e.items.length ? g("continue", "catalog-continue", "primary", e.chosen.size ? "" : "disabled") : ""}
    ${
      e.pages > 1
        ? `<div class="actions">
      ${g("previous", "catalog-prev", "", e.page === 0 ? "disabled" : "")}
      <span>${e.page + 1} / ${e.pages}</span>
      ${g("next", "catalog-next", "", e.page === e.pages - 1 ? "disabled" : "")}
    </div>`
        : ""
    }
  `,
        e.teacher ? "" : "practice-catalog",
      )
  );
}
function j3(e, E) {
  const t = (o) => (o.bonus ? 2 : 1),
    a = e.reduce((o, r) => o + t(r), 0),
    n = E.reduce((o, r) => o + (r.correct === r.choice ? t(r.question) : 0), 0);
  return a ? (100 * n) / a : 0;
}
const M3 = 1,
  I3 = "https://jalilovi.github.io/SezAc/public/",
  g8 = Object.freeze({ "math.fractions": "fractions" }),
  m8 = Object.freeze({ "demo-m2": "math.fractions" });
function R3(e) {
  return typeof e == "string" && Object.hasOwn(m8, e) ? m8[e] : null;
}
function T3(e, E) {
  if (typeof e != "string" || !Object.hasOwn(g8, e)) return null;
  const t = new URL(I3);
  return (
    t.searchParams.set("continuity", String(M3)),
    (E === "az" || E === "ka") && t.searchParams.set("lang", E),
    (t.hash = "/lessons/" + g8[e]),
    t.href
  );
}
const L3 = `<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.2 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.23 5.48-4.75 7.18l7.73 6C44.42 38.04 46.98 31.87 46.98 24.55z"/>
  <path fill="#FBBC05" d="M10.53 28.59A14.41 14.41 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.87 23.87 0 0 0 0 24c0 3.87.93 7.53 2.56 10.78z"/>
  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.15 1.45-4.92 2.3-8.18 2.3-6.26 0-11.57-4.22-13.46-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
</svg>`;
function G3(e, E) {
  return `<section class="home-hero">
    <div class="hero-content"><p class="wordmark">${u(E)}</p><h1>${i("heroTitle")}</h1><p>${i("heroHint")}</p>
      ${P(e ? "panel" : "login", e ? "panel" : "login", "button hero-account")}</div>
    <div class="hero-scene" aria-hidden="true">
      <div class="hero-beam"></div><div class="hero-deck"></div>
      <span class="hero-sticker hero-star">✦</span><span class="hero-sticker hero-sum">+</span><span class="hero-sticker hero-check">✓</span>
      <div class="hero-cast hero-world">${Y("calculator")}</div><div class="hero-cast hero-pencil">${Y("lamp")}</div>
      <div class="hero-cast hero-book">${Y("book")}</div>
    </div>
  </section>
  <div class="home-grid">
    ${m(
      `<div class="action-icon">${S1.join}</div><h2>${i("join")}</h2>
      <form data-form="pin">${T("enterPin", "pin", "", 'inputmode="numeric" maxlength="6" pattern="[0-9]{6}" required autocomplete="off" placeholder="000000" class="pin-input"')}
      ${W("continue")}</form>`,
      "home-card join-card",
    )}
    ${m(
      `<div class="action-icon">${S1.host}</div><h2>${i("openRoom")}</h2>
      <p>${i("hostHint")}</p>${P("openRoom", "create-room", "button secondary")}`,
      "home-card host-entry",
    )}
    ${m(
      `<div class="action-icon">${S1.practice}</div><h2>${i("practice")}</h2>
      <p>${i("practiceHint")}</p>${P("practice", "practice", "button secondary")}`,
      "home-card practice-entry",
    )}
  </div>`;
}
function k1(e, E = "") {
  if (e === "otp-verify")
    return m(
      j("verifyCode") +
        `<p>${i("codeEmailHint")} <strong>${u(E)}</strong></p>
    <form data-form="otp-verify">
      ${T("emailCode", "code", "", 'inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required')}
      ${W("verifyCode")}
    </form><div class="auth-actions">${g("resendCode", "resend-code", "text-button")}${g("changeEmail", "show-otp", "text-button")}</div>`,
      "narrow auth-card",
    );
  const t = e === "signup",
    a = e === "login",
    n = {
      login: "login",
      signup: "signup",
      recovery: "forgotPassword",
      resend: "resendEmail",
      "otp-send": "codeLogin",
    }[e];
  return m(
    j(n) +
      `
    ${a || t ? `<button type="button" class="google-button" data-action="google">${L3}${i("google")}</button>` : ""}
    
    <form data-form="${e}">
      ${T("email", "email", E, 'type="email" required autocomplete="email"')}
      ${a || t ? T("password", "password", "", t ? 'type="password" minlength="8" required autocomplete="new-password" placeholder="' + i("signupHint") + '"' : 'type="password" required autocomplete="current-password"') : ""}
      ${W(a || t ? n : e === "otp-send" ? "sendCode" : "sendEmail")}
    </form><div class="auth-actions">
      ${a ? g("signup", "show-signup", "text-button") + g("forgotPassword", "show-recovery", "text-button") + g("resendEmail", "show-resend", "text-button") : g("login", "show-login", "text-button")}
    </div>`,
    "narrow auth-card",
  );
}
function P3() {
  return m(
    j("newPassword") +
      `<form data-form="new-password">
    ${T("newPassword", "password", "", 'type="password" minlength="8" required autocomplete="new-password"')}
    ${W("save")}
  </form>`,
    "narrow auth-card",
  );
}
function O3(e) {
  const E = e.quizzes.length
    ? `<form data-form="room-saved">
    ${a8(
      "chooseQuiz",
      "quiz",
      e.quizzes.map((t) => j1(t.id, t.title)),
    )}
    ${W("openRoom")}
  </form>`
    : L("noQuizzes");
  return (
    j("openRoom") +
    `<div class="host-grid">
    ${m(`<h2>${i("quizzes")}</h2>${E}${g("newQuiz", "new-quiz", "secondary")}`, "menu-card")}
    ${m(`<h2>${i("demoRoom")}</h2><p>${i("demoRoomHint")}</p>
      <form data-form="room-demo">${T("title", "title", i("demoRoom"), 'maxlength="100" required')}${W("openDemo")}</form>`)}
  </div>`
  );
}
function $1(e = {}, E = !1, t = null) {
  return `<div class="profile-space ${E ? "guest-space" : ""}"><div class="profile-heading">${j(E ? "guest" : "profile")}</div>
    <form data-form="${E ? "guest" : "profile"}" class="character-studio">
      ${_3(e.avatar, e.frame)}
      <div class="character-identity"><h2>${i("characterIdentity")}</h2>
        ${T("name", "name", e.name, 'required maxlength="60" autocomplete="nickname"')}
        ${E ? "" : C3(e.frame)}
        ${W(E ? "join" : "save")}</div>
    </form><div data-profile-history>${t ? O8(t) : ""}</div></div>`;
}
function O8(e) {
  const E = new Intl.DateTimeFormat(R.language, { dateStyle: "medium" });
  return m(
    `<h2>${i("quizHistory")}</h2>${
      e.length
        ? `
    <div class="history-award"><span aria-hidden="true">✦</span><div><strong>${i("firstQuizBadge")}</strong><small>${i("recentResults")} · ${e.length}</small></div></div>
    <ul class="entries">${e
      .map(
        (t) => `<li>
      <span><strong>${u(t.title)}</strong><small>${E.format(new Date(t.created_at))}</small></span>
      <strong class="history-score">${N1(t.score, t.scoreVersion)} / ${t.scoreVersion === 2 ? 100 : t.total}</strong>
    </li>`,
      )
      .join("")}</ul>`
        : `<div class="history-empty"><div aria-hidden="true">${S1.practice}</div>
      <p>${i("historyEmpty")}</p>${P("practice", "practice", "button subtle")}</div>`
    }`,
    "history-card",
  );
}
function N3(e) {
  return (
    m(
      j("teacherApply") +
        (e.application ? `<p class="pill">${i(e.application)}</p>` : "") +
        `
    <form data-form="apply">
      ${T("fullName", "name", "", 'required maxlength="100"')}
      ${T("school", "school", "", 'required maxlength="150"')}
      ${T("schoolEmail", "email", "", 'type="email" maxlength="254"')}
      ${W("save")}
    </form>`,
      "narrow",
    ) +
    P("profile", "profile", "button") +
    g("logout", "logout")
  );
}
function h8(e) {
  return (
    j("quizzes") +
    m(`<div class="actions">${g("newQuiz", "new-quiz", "primary")}${P("openRoom", "create-room", "button secondary")}</div>
    ${
      e.quizzes.length
        ? `<ul class="entries">${e.quizzes
            .map(
              (E) => `<li><strong>${u(E.title)}</strong>
      <div class="actions">${g("edit", "edit-quiz", "", `data-id="${E.id}"`)}
      ${g("openRoom", "open-room", "secondary", `data-id="${E.id}"`)}</div></li>`,
            )
            .join("")}</ul>`
        : L()
    }`) +
    `<h2>${i("rooms")}</h2>` +
    m(
      e.rooms.length
        ? `<ul class="entries">${e.rooms
            .map(
              (
                E,
              ) => `<li><div><strong>${u(E.title)}</strong><div class="source">PIN ${E.pin} · ${i({ lobby: "participants", question: "question", finished: "results", closed: "closed" }[E.phase])}</div></div>
      ${P("open", "host/" + E.id, "button")}</li>`,
            )
            .join("")}</ul>`
        : L(),
    ) +
    P("profile", "profile", "button") +
    g("logout", "logout")
  );
}
function V3(e) {
  return (
    j("adminPanel") +
    `<div class="actions panel-actions">${P("openRoom", "create-room", "button primary")}${P("quizzes", "host-tools", "button secondary")}</div><div class="stats">${m(`<strong>${e.rooms}</strong><span>${i("activeRooms")}</span>`)}
    ${m(`<strong>${e.online}</strong><span>${i("online")}</span>`)}</div><h2>${i("applications")}</h2>` +
    m(
      e.applications.length
        ? `<ul class="entries">${e.applications
            .map(
              (E) => `
      <li><div><strong>${u(E.name)}</strong><div>${u(E.school)}</div>
      ${E.email ? `<small>${u(E.email)}</small>` : ""}<p class="pill">${i(E.status)}</p></div>
      <div class="actions">${
        E.status === "pending"
          ? [
              ["approve", "approved"],
              ["reject", "rejected"],
            ]
              .map(([t, a]) =>
                g(
                  t,
                  "moderate",
                  "",
                  `data-id="${E.user_id}" data-status="${a}"`,
                ),
              )
              .join("")
          : E.status === "approved"
            ? g(
                "revoke",
                "moderate",
                "",
                `data-id="${E.user_id}" data-status="revoked"`,
              )
            : ""
      }</div></li>`,
            )
            .join("")}</ul>`
        : L(),
    ) +
    g("logout", "logout")
  );
}
function H3(e, E) {
  return (
    j(e.id ? "edit" : "newQuiz") +
    `<form data-form="editor">
    ${m(
      T("title", "title", e.title, 'required maxlength="100"') +
        `<div class="actions">
      ${g("library", "editor-library")}${g("add", "editor-add")}${g(E ? "edit" : "preview", "editor-preview")}
      ${E ? "" : W("save")}</div>`,
    )}
    ${e.questions
      .map((t, a) =>
        m(`<div class="split"><h2><span class="drag-handle" draggable="true" data-drag-question="${a}" aria-hidden="true">⠿</span> ${i("question")} ${a + 1}</h2>
      <div class="actions">${[
        ["up", a === 0],
        ["down", a === e.questions.length - 1],
        ["duplicate", !1],
        ["remove", !1],
      ]
        .map(([n, o]) =>
          g(n, "editor-" + n, "", `data-id="${a}" ${o ? "disabled" : ""}`),
        )
        .join("")}</div></div>
      ${
        E
          ? b1(t) +
            o8(t, t.correct, "ignore", !0) +
            (t.explanation ? `<p>${V(t.explanation)}</p>` : "")
          : `
        <div data-question="${a}">${n8(t)}
        ${Z1("question", "text", t.text, 'required maxlength="4000"')}
        ${X.map((n, o) => Z1(n, "option-" + o, t.options[o], 'required maxlength="1000" rows="1"')).join("")}
        <div class="form-grid">${a8(
          "correct",
          "correct",
          X.map((n, o) => j1(String(o), n, String(t.correct))),
        )}
          ${T("seconds", "seconds", t.seconds, 'required type="number" min="5" max="600"')}</div>
        <label class="bonus-toggle"><input name="bonus" type="checkbox" ${t.bonus ? "checked" : ""}> ${i("bonus")}</label>
        ${T("image", "image", t.image ?? "", 'type="url" pattern="https://.+" maxlength="2000"')}
        ${Z1("explanation", "explanation", t.explanation ?? "", 'maxlength="2000"')}</div>`
      }
    `),
      )
      .join("")}</form>`
  );
}
function Z3(e, E, t) {
  if (e.position >= e.items.length) {
    const o = e.review.flatMap((y, $) =>
        y.correct === y.choice ? [] : [{ ...y, position: $ + 1 }],
      ),
      r = o.map((y) => R3(y.question.source?.id)).find(Boolean),
      l = T3(r, R.language),
      d = l
        ? `<a class="button secondary" href="${u(l)}" referrerpolicy="no-referrer">${i("sezAcLesson")}</a>`
        : "";
    return (
      j("results") +
      H8(
        j3(e.items, e.review),
        100,
        e.review,
        e.items.length,
        t?.avatar ?? "book",
        t?.frame ?? "plain",
        null,
        !0,
      ) +
      P8(o) +
      `<div class="actions">${g("practice", "practice-reset", "primary")}${d}</div>`
    );
  }
  const a = e.items[e.position],
    n = e.review[e.position];
  return (
    j("practice") +
    m(
      `${V8(e.position + 1, e.items.length, null, !0)}
    <div class="question-stage">${b1(a)}</div>
    ${o8(a, n?.choice ?? E, "practice-answer", !!n || E != null)}
    ${E != null ? m1("sending") : ""}
    ${
      n
        ? `${m1(n.choice === n.correct ? "correct" : "wrong", i(n.choice === n.correct ? "correct" : "wrong") + " · " + V(a.options[n.correct]))}
    ${n.explanation ? `<details class="explanation"><summary>${i("explanation")}</summary><div class="detail">${V(n.explanation)}</div></details>` : ""}
    ${g(e.position + 1 === e.items.length ? "finish" : "next", "practice-next", "primary")}`
        : ""
    }
  `,
      "quiz-card question-card practice-question",
    )
  );
}
function h1(e, E) {
  const t = Date.now() + E,
    a = Math.ceil((Date.parse(e.starts) - t) / 1e3),
    n = Date.parse(e.ends) - t,
    o = Math.max(0, Math.ceil(n / 1e3)),
    r = Math.max(
      0,
      Math.min(1, n / (Date.parse(e.ends) - Date.parse(e.starts))),
    );
  return {
    count: a > 0 ? Math.min(3, a) : o,
    countdown: a > 0,
    expired: o <= 0,
    fraction: r,
  };
}
const N8 = (e) =>
  `<div class="countdown" role="status" aria-label="${i("starting")}"><span>${e}</span></div>`;
function V8(e, E, t, a = !1) {
  const n = t
    ? `<div class="timer question-timer" aria-label="${i("time")}" data-urgent="${t.count <= 5}" style="--time-left:${t.fraction}">
    <svg viewBox="0 0 48 48" aria-hidden="true"><circle class="timer-track" cx="24" cy="24" r="20"/>
    <circle class="timer-arc" cx="24" cy="24" r="20" pathLength="1"/></svg><span class="timer-number">${t.count}</span></div>`
    : "";
  return `<div class="question-head"><div class="question-progress">
    <strong ${a ? 'tabindex="-1"' : ""}>${i("question")} ${e} / ${E}</strong>
    <progress ${a ? 'class="sr-only"' : ""} max="${E}" value="${e}" aria-label="${i("question")}"></progress>
    ${
      a
        ? `<span class="practice-progress-track" aria-hidden="true"><span data-practice-progress="${e / E}"
      style="transform:scaleX(${e / E})"></span></span>`
        : ""
    }
    </div>${n}${a && e > 1 ? `<span class="practice-step-sticker" aria-hidden="true"><b>↗</b>${i("continuePractice")}</span>` : ""}</div>`;
}
const N1 = (e, E) =>
  E === 2
    ? new Intl.NumberFormat(R.language, { maximumFractionDigits: 1 }).format(e)
    : e;
function H8(e, E, t, a, n, o, r, l = !1) {
  const d = t.filter((b) => b.choice != null && b.choice === b.correct).length,
    y = t.filter((b) => b.choice != null).length,
    $ = N1(e, E === 100 ? 2 : 1);
  return `<section class="card result-summary" tabindex="-1">
    <div class="result-top">
      <div class="result-ring" role="img" aria-label="${u(i("score"))} · ${$} / ${E}"
        style="--result-fraction:${E ? Math.max(0, Math.min(1, e / E)) : 0}">
        <svg aria-hidden="true" viewBox="0 0 120 120"><circle class="result-ring-track" cx="60" cy="60" r="53"/>
          <circle class="result-ring-value" cx="60" cy="60" r="53" pathLength="1"/></svg>
        <div class="score" aria-hidden="true"><span data-count-score="${e}">${$}</span> / ${E}</div>
      </div>
      <div class="result-character">${Y(n, o)} <strong>${r ? u(r) : i(l ? "practiceFinished" : "results")}</strong></div>
    </div>
    <dl class="result-counts">${[
      ["correct", d],
      ["wrong", y - d],
      ["blank", a - y],
    ]
      .map(
        ([b, B]) =>
          `<div data-result-count="${b}"><dt>${i(b)}</dt><dd>${B}</dd></div>`,
      )
      .join("")}</dl>
  </section>`;
}
function Y3(e, E, t) {
  return e.phase === "lobby"
    ? m(
        `<div class="identity">${Y(e.avatar, e.frame)}
    <strong>${u(e.name)}</strong></div><h1>${i("lobby")}</h1>`,
        "lobby waiting-lobby",
      )
    : e.phase === "closed"
      ? m(j("closed"))
      : e.phase === "finished"
        ? j("results") +
          H8(
            e.score,
            e.scoreVersion === 2 ? 100 : e.total,
            e.review,
            e.total,
            e.avatar,
            e.frame,
            e.name,
          ) +
          P8(e.review)
        : E.countdown
          ? m(`<h1>${i("starting")}</h1>${N8(E.count)}`, "lobby countdown-card")
          : e.question
            ? m(
                `${V8(e.position, e.total, E)}
    <div class="question-stage">${b1(e.question)}</div>
    ${o8(e.question, e.choice ?? t, "answer", e.choice != null || t != null || E.expired)}
    ${e.choice != null ? `<div class="answer-receipt">${e.avatar ? Y(e.avatar, e.frame) : ""}${m1("answered")}</div>` : t != null ? m1("sending") : E.expired ? `<p role="status">${i("expired")}</p>` : ""}`,
                "quiz-card question-card",
              )
            : m(
                `<p class="loading-state" role="status">${i("questionLoading")}</p>`,
                "lobby countdown-card",
              );
}
function F3(e, E) {
  return e.length
    ? m(
        `<h1>${i("podium")}</h1>
    <div class="celebration" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>
    <ol class="podium">${e
      .slice(0, 3)
      .map(
        (t) => `<li>
      <span class="podium-rank">${i("rank")} ${t.rank}</span>
      ${Y(t.avatar, t.frame)}<strong>${u(t.name)}</strong><span>${i("score")} ${N1(t.score, E)}</span>
    </li>`,
      )
      .join("")}</ol>
    <div class="actions">${g("skipPodium", "skip-podium", "text-button")}${g("showRankings", "show-rankings", "secondary")}</div>`,
        "podium-card",
      )
    : "";
}
function Z8(e, E) {
  const t = e.roster.length
      ? e.roster.reduce((o, r) => o + Number(r.score), 0) / e.roster.length
      : null,
    a = new Map(E.people.map((o) => [o.id, o])),
    n = (o) =>
      new Intl.NumberFormat(R.language, { maximumFractionDigits: 1 }).format(o);
  return m(
    `<h2>${i("roomAnalysis")}</h2>
    <p>${i("averageScore")} · ${t == null ? "–" : n(t)}${e.scoreVersion === 2 ? " / 100" : ""}</p>
    ${E.questions
      .map((o) => {
        const r = o.correct + o.wrong,
          l = r ? (o.correct * 100) / r : null;
        return `<details data-report="analysis-${o.position}"><summary>${o.position}. ${V(o.text)} · ${i("accuracy")} ${l == null ? "–" : n(l) + "%"}</summary>
        <div class="detail"><p>✓ ${o.correct} · × ${o.wrong} · – ${o.blank}</p>
        <p>${i("averageTime")} · ${o.averageMs == null ? "–" : n(o.averageMs / 1e3) + " " + i("seconds")}</p>
        <div class="distribution">${o.choices.map((d, y) => `<label>${X[y]} · ${d}<meter min="0" max="${Math.max(1, r)}" value="${d}"></meter></label>`).join("")}</div>
        </div></details>`;
      })
      .join("")}
    <details data-report="people"><summary>${i("averageTime")} · ${i("participants")}</summary>
      <ul class="entries">${e.roster
        .map((o) => {
          const r = a.get(o.id)?.averageMs;
          return `<li><span>${u(o.name)}</span><strong>${r == null ? "–" : n(r / 1e3) + " " + i("seconds")}</strong></li>`;
        })
        .join("")}</ul></details>`,
    "analysis-card",
  );
}
function Q3(e, E, t, a = "") {
  const n = ["lobby", "question"].includes(e.phase),
    o = e.phase === "finished",
    r = o
      ? m(
          `<h2>${i("topWrong")}</h2>${e.report
            .map(
              (
                f,
              ) => `<details data-report="${f.position}"><summary>${f.position}. ${V(f.text)} · ${i("wrong")} ${f.wrong}</summary>
    <div class="detail"><p>${i("correct")} · ${X[f.correct]}</p>
      <ul>${f.options.map((s, k) => `<li>${X[k]} · ${V(s)} · ${f.counts[k]}</li>`).join("")}</ul>
      <p>${i("blank")} · ${f.blank}</p></div></details>`,
            )
            .join("")}`,
        )
      : "",
    l = e.roster.filter((f) => f.connected).length,
    d = e.roster.filter((f) => f.currentCorrect === !0).length,
    y = e.roster.filter((f) => f.currentCorrect === !1).length,
    $ = e.roster.filter((f) => !f.answered).length,
    b = X.map((f, s) => e.roster.filter((k) => k.currentChoice === s).length),
    B =
      e.phase === "question" && !E.countdown && e.scoreVersion === 2
        ? `<div class="question-stats"><span data-room-metric="correct"><i aria-hidden="true">✓</i> ${i("correct")} <b>${d}</b></span>
       <span data-room-metric="wrong"><i aria-hidden="true">×</i> ${i("wrong")} <b>${y}</b></span>
       <span data-room-metric="blank"><i aria-hidden="true">–</i> ${i("blank")} <b>${$}</b></span></div>
       <div class="distribution">${b.map((f, s) => `<label>${X[s]} · ${f}<meter min="0" max="${Math.max(1, e.roster.length)}" value="${f}"></meter></label>`).join("")}</div>`
        : "",
    e1 =
      e.phase === "lobby"
        ? "start"
        : e.position === e.total
          ? "finish"
          : "next";
  return (
    (o ? F3(e.roster, e.scoreVersion) : "") +
    r +
    `<div class="${n ? "host-room-layout" : ""}">` +
    m(
      `<h1>${u(e.title)}</h1>
    ${
      n
        ? `<div class="split"><div><small>PIN</small><div class="pin-display">${e.pin}</div></div>
      ${e.phase === "question" ? (E.countdown ? N8(E.count) : `<div class="timer" aria-label="${i("time")}">${E.count}</div>`) : ""}</div>
      <div class="actions">${g(e1, "advance", "primary", e.phase === "lobby" || E.expired ? "" : "disabled")}
      ${g("cancelRoom", "close-room", "subtle")}</div>`
        : `<p>${i(o ? "results" : "closed")}</p>`
    }
    ${e.phase === "question" && !E.countdown && e.question ? b1(e.question) + B : ""}`,
      "host-controls",
    ) +
    m(
      `<div class="split"><h2 data-rankings tabindex="-1">${i("participants")} · ${e.roster.length}</h2>
      ${o && e.roster.length ? g("exportResults", "export-results", "secondary") : ""}
      ${n && e.scoreVersion === 2 ? `<span>${i("connected")} · ${l} / ${i("disconnected")} · ${e.roster.length - l}</span>` : ""}
      ${e.phase === "question" ? `<span>${i("answered")} · ${e.roster.filter((f) => f.answered).length}</span>` : ""}</div>
      ${
        e.roster.length
          ? T(
              "searchPlayers",
              "roster-search",
              a,
              'type="search" class="roster-search"',
            ) +
            `<ul class="entries">${e.roster
              .map(
                (
                  f,
                ) => `<li data-player="${u(f.id)}" data-name="${u(f.name)}" ${f.name.toLowerCase().includes(a.trim().toLowerCase()) ? "" : "hidden"}><div class="identity">${Y(f.avatar, f.frame)}
        <div><strong>${u(f.name)}</strong>${f.guest ? `<small>${i("guest")}</small>` : ""}</div></div>
        ${
          e.phase === "lobby"
            ? ""
            : `<div class="player-status">${i("rank")} ${f.rank} · ${i("score")} ${N1(f.score, e.scoreVersion)}
          ${!o && f.answered ? `<small>${i(f.currentCorrect ? "correct" : "wrong")}${f.responseMs == null ? "" : " · " + new Intl.NumberFormat(R.language, { maximumFractionDigits: 2 }).format(f.responseMs / 1e3) + " " + i("seconds")}</small>` : ""}
          ${!o && !f.answered ? `<small>… ${i("waitingAnswer")}</small>` : ""}
          ${f.connected === !1 && !o ? `<small>${i("disconnected")}</small>` : ""}</div>`
        }</li>`,
              )
              .join("")}</ul>`
          : L()
      }`,
      "host-roster",
    ) +
    "</div>" +
    (t ? Z8(e, t) : "")
  );
}
const y8 = (e) => {
    const E = Number(localStorage.getItem("quizoo-volume-" + e));
    return Number.isFinite(E) ? Math.max(0, Math.min(1, E)) : 0;
  },
  F = { effects: y8("effects"), music: y8("music") };
let N, w1;
const K3 = {
  countdown: [392],
  tick: [294],
  answer: [523, 659],
  bonus: [523, 659, 784, 1047],
  victory: [392, 523, 659, 784],
  page: [330, 392],
};
function Y8(e, E, t, a, n = "sine") {
  if (!N || N.state !== "running" || a <= 0) return;
  const o = N.createOscillator(),
    r = N.createGain();
  ((o.type = n),
    (o.frequency.value = e),
    r.gain.setValueAtTime(0, E),
    r.gain.linearRampToValueAtTime(a, E + 0.02),
    r.gain.exponentialRampToValueAtTime(1e-4, E + t),
    o.connect(r).connect(N.destination),
    o.start(E),
    o.stop(E + t));
}
async function i8() {
  if (!(!Object.values(F).some(Boolean) || !window.AudioContext))
    try {
      ((N ??= new AudioContext()),
        N.state === "suspended" && (await N.resume()));
    } catch {}
}
document.addEventListener("pointerdown", i8);
document.addEventListener("keydown", i8);
async function W1(e, E) {
  Object.hasOwn(F, e) &&
    ((F[e] = E),
    localStorage.setItem("quizoo-volume-" + e, String(E)),
    await i8());
}
function c1(e) {
  if (!N || document.hidden || !F.effects) return;
  K3[e].forEach((t, a) =>
    Y8(t, N.currentTime + a * 0.075, 0.17, F.effects * 0.065, "triangle"),
  );
}
function d1(e) {
  if (!e || !F.music || document.hidden) {
    (clearInterval(w1), (w1 = null));
    return;
  }
  if (w1) return;
  const E = [196, 247, 294, 247, 174.6, 220, 261.6, 220];
  let t = 0;
  w1 = setInterval(() => {
    N && (Y8(E[t % E.length], N.currentTime, 0.55, F.music * 0.019), t++);
  }, 480);
}
const F8 = matchMedia("(prefers-reduced-motion: reduce)"),
  U3 = {
    book: { peak: "translateY(-5px) scale(1.025)", duration: 460 },
    pen: { peak: "translate(2px,-8px) rotate(4deg)", duration: 380 },
    eraser: { peak: "translateX(5px) rotate(-3deg)", duration: 420 },
    lamp: { peak: "translateY(3px) rotate(3deg)", duration: 470 },
    calculator: { peak: "scale(1.025,.97) translateY(2px)", duration: 490 },
    globe: { peak: "translateY(-4px) rotate(-4deg)", duration: 510 },
  },
  v8 = new WeakMap();
function W3(e) {
  const E = e.closest(".avatar-stage");
  v8.get(E)?.cancel();
  const t = U3[e.dataset.avatarChoice],
    a = e.querySelector(".avatar-body");
  !t ||
    !a ||
    F8.matches ||
    v8.set(
      E,
      a.animate(
        [
          { transform: "none" },
          { transform: t.peak, offset: 0.42 },
          { transform: "none" },
        ],
        { duration: t.duration, easing: "cubic-bezier(.25,.68,.36,1)" },
      ),
    );
}
function J3(e) {
  const E = new WeakMap();
  setInterval(() => {
    if (document.hidden || F8.matches) return;
    const t = performance.now();
    for (const a of e.querySelectorAll(
      ".hero-cast .avatar-eyes, .waiting-lobby .avatar-eyes, .podium .avatar-eyes",
    ))
      (E.has(a) || E.set(a, t + 1e3 + Math.random() * 3700),
        !(t < E.get(a)) &&
          (E.set(a, t + 3700 + Math.random() * 5200),
          a.animate(
            [
              { transform: "none" },
              { transform: "scaleY(.13)", offset: 0.48 },
              { transform: "none" },
            ],
            { duration: 190, easing: "ease-in-out" },
          )));
  }, 550);
}
const M1 = matchMedia("(prefers-reduced-motion: reduce)"),
  n1 = new WeakMap(),
  Q8 = (e, E) => ((e % E) + E) % E,
  f1 = (e, E) => Q8(e + E / 2, E) - E / 2;
function K8(e) {
  return Math.max(72, Math.min(165, e.stage.clientWidth * 0.28));
}
function y1(e) {
  e.cards.forEach((E, t) => {
    const a = f1(t - e.position, e.cards.length),
      n = Math.abs(a),
      o = 1 - Math.exp(-n * 0.78),
      r = a * e.step,
      l = -305 * o,
      d = -Math.sign(a) * 64 * o,
      y = 1 - 0.39 * o;
    ((E.style.transform = `translate3d(${r.toFixed(2)}px,${(o * 16).toFixed(2)}px,${l.toFixed(2)}px) rotateY(${d.toFixed(2)}deg) scale(${y.toFixed(3)})`),
      (E.style.opacity = String(
        Math.max(
          0,
          Math.min(
            1 - 0.43 * o,
            (Math.min(2.35, e.cards.length / 2) - n) * 1.35,
          ),
        ),
      )),
      (E.style.zIndex = String(100 - Math.round(n * 25))),
      (E.style.pointerEvents = n < 1.8 ? "" : "none"));
  });
}
function U8(e, E, t) {
  const a = Q8(Math.round(E), e.cards.length),
    n = e.cards[a];
  return (
    (e.input.value = n.dataset.avatarChoice),
    (e.name.textContent = n.getAttribute("aria-label")),
    e.cards.forEach((o, r) => {
      const l = f1(r - a, e.cards.length);
      ((o.dataset.offset = String(l)),
        o.setAttribute("aria-checked", String(r === a)),
        (o.tabIndex = r === a ? 0 : -1),
        e.positions[r].toggleAttribute("data-active", r === a));
    }),
    t && n.focus({ preventScroll: !0 }),
    n
  );
}
function r8(e) {
  (cancelAnimationFrame(e.animation), (e.animation = 0));
}
function C1(e, E, t = !1, a = 0) {
  r8(e);
  const n = e.target !== E;
  e.target = E;
  const o = U8(e, E, t);
  if (M1.matches) {
    ((e.position = E), y1(e));
    return;
  }
  n && W3(o);
  let r = a,
    l = performance.now();
  const d = (y) => {
    if (((e.animation = 0), !e.stage.isConnected)) return;
    let $ = Math.min(0.035, (y - l) / 1e3);
    for (l = y; $ > 0;) {
      const b = Math.min(0.008333333333333333, $);
      ((r += ((E - e.position) * 325 - r * 30) * b),
        (e.position += r * b),
        ($ -= b));
    }
    (M1.matches || (Math.abs(E - e.position) < 0.001 && Math.abs(r) < 0.03)
      ? (e.position = E)
      : (e.animation = requestAnimationFrame(d)),
      y1(e));
  };
  e.animation = requestAnimationFrame(d);
}
function W8(e, E) {
  const t = e.closest("form").querySelector('input[name="frame"]');
  (t && (t.value = E),
    (e.dataset.frame = E),
    e
      .closest("form")
      .querySelectorAll("[data-frame-choice]")
      .forEach((a) =>
        a.setAttribute("aria-pressed", String(a.dataset.frameChoice === E)),
      ));
}
function J8(e) {
  if (!e) return;
  const E = e.querySelector('input[name="avatar"]'),
    t = [...e.querySelectorAll("[data-avatar-choice]")],
    a = Math.max(
      0,
      t.findIndex((r) => r.dataset.avatarChoice === E.value),
    ),
    n = n1.get(e);
  n && r8(n);
  const o = {
    input: E,
    cards: t,
    stage: e.querySelector(".avatar-stage"),
    name: e.querySelector(".character-name"),
    positions: [...e.querySelectorAll("[data-avatar-position]")],
    position: a,
    target: a,
    animation: 0,
    suppressClickUntil: 0,
  };
  ((o.step = K8(o)),
    n1.set(e, o),
    W8(
      e,
      e.closest("form").querySelector('input[name="frame"]')?.value ?? "plain",
    ),
    U8(o, a, !1),
    y1(o));
}
function X3(e) {
  let E;
  const t = () => {
    e.querySelectorAll("[data-avatar-picker]").forEach((n) => {
      const o = n1.get(n);
      o && ((o.step = K8(o)), y1(o));
    });
  };
  (addEventListener("resize", t),
    e.addEventListener("click", (n) => {
      const o = n.target.closest("[data-frame-choice]");
      if (o) {
        W8(
          o.closest("form").querySelector("[data-avatar-picker]"),
          o.dataset.frameChoice,
        );
        return;
      }
      const r = n.target.closest("[data-avatar-step],[data-avatar-choice]");
      if (!r) return;
      const l = n1.get(r.closest("[data-avatar-picker]"));
      if (!l || (n.detail > 0 && performance.now() < l.suppressClickUntil))
        return;
      const d = l.cards.indexOf(r),
        y =
          d === -1
            ? Number(r.dataset.avatarStep)
            : f1(d - l.target, l.cards.length);
      C1(l, l.target + y, d !== -1);
    }),
    e.addEventListener("keydown", (n) => {
      const o = n.target.closest("[data-avatar-choice]");
      if (!o) return;
      const r = n1.get(o.closest("[data-avatar-picker]"));
      if (!r) return;
      const l = r.cards.length,
        d = {
          ArrowLeft: -1,
          ArrowUp: -1,
          ArrowRight: 1,
          ArrowDown: 1,
          Home: f1(-r.target, l),
          End: f1(l - 1 - r.target, l),
        };
      Object.hasOwn(d, n.key) &&
        (n.preventDefault(), C1(r, r.target + d[n.key], !0));
    }),
    e.addEventListener("pointerdown", (n) => {
      const o = n.target.closest(".avatar-stage");
      if (!o || !n.isPrimary || n.button !== 0) return;
      const r = n1.get(o.closest("[data-avatar-picker]"));
      r &&
        (E = {
          picker: r,
          id: n.pointerId,
          x: n.clientX,
          y: n.clientY,
          start: r.position,
        });
    }),
    e.addEventListener("pointermove", (n) => {
      if (!E || n.pointerId !== E.id || !E.picker.stage.isConnected) return;
      const { picker: o } = E,
        r = E.x - n.clientX;
      if (!E.captured) {
        if (Math.abs(r) <= 9 || Math.abs(r) < Math.abs(n.clientY - E.y)) return;
        (r8(o), (E.captured = !0));
        const l = { time: n.timeStamp, value: r };
        ((E.recent = [l]), o.stage.setPointerCapture(n.pointerId));
      }
      ((E.recent = E.recent.filter((l) => n.timeStamp - l.time < 110)),
        E.recent.push({ time: n.timeStamp, value: r }),
        M1.matches || ((o.position = E.start + r / o.step), y1(o)));
    }));
  const a = (n) => {
    if (!E || n.pointerId !== E.id) return;
    const { picker: o, x: r, recent: l, captured: d, start: y } = E;
    if (
      (n.type === "lostpointercapture" && n.target !== o.stage) ||
      ((E = null), !d || !o.stage.isConnected)
    )
      return;
    if (
      ((o.suppressClickUntil = performance.now() + 260), n.type !== "pointerup")
    ) {
      C1(o, o.target);
      return;
    }
    const $ = (r - n.clientX) / o.step,
      b = l.at(-1),
      B = l[0],
      e1 =
        n.timeStamp - b.time < 85 && b.time > B.time
          ? (((b.value - B.value) / o.step) * 1e3) / (b.time - B.time)
          : 0,
      f = M1.matches ? 0 : Math.max(-0.42, Math.min(0.42, e1 * 0.085)),
      s = Math.round(y + $ + f),
      k = s === o.target && Math.abs($) > 0.38 ? o.target + Math.sign($) : s;
    C1(o, k, !1, Math.max(-12, Math.min(12, e1)));
  };
  (e.addEventListener("pointerup", a),
    e.addEventListener("pointercancel", a),
    e.addEventListener("lostpointercapture", a));
}
function ee(e, E) {
  const t = e.querySelector("[data-practice-progress]");
  t &&
    (t.animate(
      [{ transform: "scaleX(" + E + ")" }, { transform: t.style.transform }],
      { duration: 270, easing: "cubic-bezier(.2,.75,.25,1)" },
    ),
    e.querySelector(".practice-step-sticker")?.animate(
      [
        { opacity: 0, transform: "translateY(4px) scale(.96)" },
        { opacity: 1, transform: "none", offset: 0.3 },
        { opacity: 1, transform: "none", offset: 0.72 },
        { opacity: 0, transform: "translateY(-3px)" },
      ],
      { duration: 430 },
    ));
}
function Ee(e, E, t) {
  const a = e.querySelector(".result-summary");
  if (!a) return;
  (a.animate(
    [
      { opacity: 0.55, transform: "translateY(6px)" },
      { opacity: 1, transform: "none" },
    ],
    220,
  ),
    a
      .querySelector(".result-ring-value")
      .animate([{ strokeDashoffset: 1 }, {}], {
        duration: 555,
        easing: "cubic-bezier(.2,.75,.25,1)",
      }),
    a
      .querySelector(".result-character .avatar-body")
      ?.animate(
        [
          { transform: "none" },
          { transform: "translateY(-3px) scale(1.03)", offset: 0.45 },
          { transform: "none" },
        ],
        { duration: 490, easing: "ease-out" },
      ),
    [...e.querySelectorAll(".result-review")].slice(0, 8).forEach((b, B) =>
      b.animate(
        [
          { opacity: 0.55, transform: "translateY(5px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 230, delay: B * 42, fill: "backwards" },
      ),
    ));
  const n = a.querySelector("[data-count-score]"),
    o = Number(n.dataset.countScore);
  if (!o) return;
  const r = n.textContent,
    l = new Intl.NumberFormat(E, { maximumFractionDigits: 1 }),
    d = performance.now(),
    y = 490;
  n.textContent = l.format(0);
  const $ = (b) => {
    if (!n.isConnected) return;
    const B = Math.min(1, (b - d) / y);
    t.matches || B >= 1
      ? (n.textContent = r)
      : ((n.textContent = l.format((1 - (1 - B) ** 3) * o)),
        requestAnimationFrame($));
  };
  requestAnimationFrame($);
}
const te = matchMedia("(prefers-reduced-motion: reduce)");
function X8(e) {
  te.matches ||
    e?.animate(
      [
        { transform: "scale(.91)" },
        { transform: "scale(1.1)", offset: 0.45 },
        { transform: "none" },
      ],
      { duration: 195, easing: "ease-out" },
    );
}
const ae = `<svg class="language-globe" viewBox="0 0 24 24" fill="none" aria-hidden="true">
  <circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="1.45"/>
  <path d="M12 3.5c2.35 2.3 3.5 5.2 3.5 8.5S14.35 18.2 12 20.5c-2.35-2.3-3.5-5.2-3.5-8.5S9.65 5.8 12 3.5Z" stroke="currentColor" stroke-width="1.25"/>
  <path d="M4.6 8.5c4.9 1.65 9.9 1.65 14.8 0M4.6 15.5c4.9-1.65 9.9-1.65-14.8 0" stroke="currentColor" stroke-width="1.15"/>
  <circle cx="17.8" cy="5.6" r="1.75" fill="currentColor"/>
</svg>`,
  ne = `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 10v4h3l4 4V6l-4 4H4Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
  <path class="speaker-waves" d="M14 9a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"/>
  <path class="speaker-slash" d="m15 10 5 5m0-5-5 5" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"/></svg>`,
  e3 = '<span class="menu-chevron" aria-hidden="true"></span>';
function oe(e) {
  return `<details name="quizoo-preferences" class="preferences-menu language-menu"><summary aria-label="${u(i("language"))} · ${u(i1[e])}">
    ${ae}<span class="language-label">${u(i1[e])}</span>${e3}</summary>
    <div class="preferences-panel language-options" role="menu" aria-label="${u(i("language"))}">${Object.entries(
      i1,
    )
      .map(
        ([
          E,
          t,
        ]) => `<button role="menuitemradio" type="button" aria-checked="${E === e}" data-language="${E}">
        <span lang="${E}">${u(t)}</span><span class="language-mark" aria-hidden="true"></span></button>`,
      )
      .join("")}</div></details>`;
}
function ie(e) {
  const E = !e.music && !e.effects;
  return `<details name="quizoo-preferences" class="preferences-menu sound-menu" data-muted="${E}"><summary aria-label="${u(i("sound"))}">${ne}<span>${i("sound")}</span>${e3}</summary>
    <div class="preferences-panel sound-options">
      ${["music", "effects"]
        .map((t) => {
          const a = Math.round(e[t] * 100);
          return `<label class="volume-option"><span>${i(t)}</span><output aria-hidden="true">${a}%</output>
          <input type="range" name="quiz-volume-${t}" min="0" max="100" value="${a}" style="--level:${a}%" aria-label="${u(i(t))}"></label>`;
        })
        .join("")}
      <div class="sound-footer"><span role="status">${i(E ? "soundMuted" : "soundActive")}</span>
        <button type="button" class="subtle" data-action="mute-sound" ${E ? "disabled" : ""}>${i("mute")}</button></div>
    </div>
  </details>`;
}
function s8(e) {
  (e.style.setProperty("--level", e.value + "%"),
    (e.closest("label").querySelector("output").value = e.value + "%"));
}
function E3(e, E) {
  const t = !E.music && !E.effects;
  ((e.dataset.muted = String(t)),
    (e.querySelector('[role="status"]').textContent = i(
      t ? "soundMuted" : "soundActive",
    )),
    (e.querySelector('[data-action="mute-sound"]').disabled = t));
}
function re(e, E) {
  const t = () => e.querySelector(".preferences-menu[open]");
  (document.addEventListener("pointerdown", (a) => {
    const n = t();
    n && !n.contains(a.target) && (n.open = !1);
  }),
    document.addEventListener("keydown", (a) => {
      const n = t();
      !n ||
        a.key !== "Escape" ||
        (a.preventDefault(), (n.open = !1), n.querySelector("summary").focus());
    }),
    e.addEventListener("click", (a) => {
      const n = a.target.closest("[data-language]");
      n && E(n.dataset.language);
    }),
    e.addEventListener("keydown", (a) => {
      const n = a.target.closest(".language-menu");
      if (!n) return;
      const o = [...n.querySelectorAll("[data-language]")],
        r = o.indexOf(a.target);
      if (r === -1 && !["ArrowDown", "ArrowUp"].includes(a.key)) return;
      const l = {
        ArrowDown: (r + 1) % o.length,
        ArrowUp: ((r === -1 ? 0 : r) - 1 + o.length) % o.length,
        Home: 0,
        End: o.length - 1,
      };
      if (!Object.hasOwn(l, a.key)) return;
      a.preventDefault();
      const d = o[l[a.key]];
      n.open
        ? d.focus()
        : ((n.open = !0),
          requestAnimationFrame(() => {
            n.open && d.focus();
          }));
    }));
}
const M = document.querySelector("#app");
M.innerHTML =
  '<header></header><main id="main"><div id="notice" role="status" aria-live="polite"></div><div id="view"></div></main><footer></footer>';
const J = M.querySelector("header"),
  se = M.querySelector("footer"),
  c = M.querySelector("#view"),
  le = M.querySelector("#notice");
X3(M);
re(J, ue);
J3(c);
document.title = t8;
let O,
  z = {},
  A = "",
  D = "",
  v = 0,
  r1 = "",
  s1 = !1,
  E1 = "login",
  K = "",
  Z = null,
  h = null,
  l1 = !1,
  w = null,
  Q = null,
  p = null,
  A1 = 0,
  g1,
  I1 = "",
  t3 = "",
  t1,
  J1,
  a1,
  b8,
  F1 = new Set(),
  B1 = !1,
  R1 = 0,
  Q1 = () => {},
  K1,
  T1 = sessionStorage.getItem("quiz-pending-pin");
const G = () => O?.user && !O.user.is_anonymous,
  L1 = () => ["admin", "teacher"].includes(z.role),
  S = (e) => {
    location.hash = "#/" + e;
  },
  k8 = {
    forbidden: "forbidden",
    invalid_quiz: "invalidQuiz",
    invalid_email: "invalidEmail",
    invalid_choice: "invalidChoice",
    answer_closed: "expired",
    room_changed: "roomChanged",
    profile_required: "profile",
    question_missing: "empty",
    email_not_confirmed: "emailUnconfirmed",
    over_email_send_rate_limit: "emailRateLimit",
    over_request_rate_limit: "emailRateLimit",
    email_address_not_authorized: "emailDeliveryError",
    email_address_invalid: "emailDeliveryError",
    googleUnavailable: "googleUnavailable",
    otp_expired: "invalidEmailCode",
  },
  _ = (e) => {
    ((r1 = e), (le.textContent = e ? i(e) : ""));
  },
  v1 = (e, E = "network") =>
    k8[e.code] ??
    k8[e.message] ??
    (e.message === "missingConfig" ? "missingConfig" : E);
function V1() {
  const e = P1(),
    E = I8(e);
  ((J.innerHTML = `<nav aria-label="${i("home")}"><a class="brand" href="#/" ${A ? "" : 'aria-current="page"'}><img class="brand-icon" alt="" width="28" height="28" src="${E.quizoo}">${u(t8)}</a>
    <div class="nav-actions">${oe(R.language)}${ie(F)}
    <button type="button" data-action="theme" class="theme-button" title="${i(e === "dark" ? "light" : "dark")}"
      aria-label="${i(e === "dark" ? "light" : "dark")}">${e === "dark" ? "☼" : "☾"}</button><span class="profile-slot"></span></div>
  </nav>`),
    l8());
  const t = `<img width="26" height="26" src="${E.labs}" alt="">Designed &amp; Developed by Sezar Labs`;
  se.innerHTML = `<span class="labs-credit">${t}</span>`;
}
function l8() {
  const e = J.querySelector(".profile-slot");
  if (!e) return;
  const E = G() ? z.profile : null,
    t = G() ? "profile" : A === "room" && O?.user?.is_anonymous ? "" : "login",
    a = JSON.stringify([t, E?.avatar, E?.frame, A === t]);
  e.dataset.state !== a &&
    ((e.dataset.state = a),
    (e.innerHTML = t
      ? `<a class="profile-shortcut" href="#/${t}" aria-label="${u(i(t === "login" ? "accountLogin" : t))}"
    ${A === t ? 'aria-current="page"' : ""}>
    ${E?.avatar ? Y(E.avatar, E.frame) : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="8" r="3.3"/><path d="M5 20v-1a7 7 0 0 1 14 0v1" stroke-linecap="round"/></svg>'}
    <span class="profile-shortcut-text">${i(t)}</span></a>`
      : ""));
}
let $8, w8, X1, e8, C8;
const H = matchMedia("(prefers-reduced-motion: reduce)");
function _8(e, E = "") {
  const t = c.contains(document.activeElement) ? document.activeElement : null,
    a = Number(
      c.querySelector("[data-practice-progress]")?.dataset.practiceProgress ??
        0,
    ),
    n = c.querySelector('.question-card .choice[aria-pressed="true"]')?.dataset
      .id;
  ((c.dataset.page = A || "home"), l8());
  const o = J.querySelector(".brand");
  (A
    ? o.removeAttribute("aria-current")
    : o.setAttribute("aria-current", "page"),
    (c.innerHTML = e),
    c.querySelectorAll("[data-avatar-picker]").forEach(J8));
  const r = [A, D, E].join(":");
  r !== $8
    ? (["room", "host", "practice"].includes(A) || c1("page"),
      ($8 = r),
      w8?.cancel(),
      H.matches ||
        ((w8 = c.animate([{ opacity: 0.76 }, { opacity: 1 }], {
          duration: 190,
        })),
        c
          .querySelectorAll(
            ".home-hero,.home-card,.profile-heading,.character-studio,.auth-card,.quiz-card,.podium-card",
          )
          .forEach((y, $) =>
            y.animate(
              [
                { opacity: 0.6, transform: "translateY(9px)" },
                { opacity: 1, transform: "none" },
              ],
              {
                duration: 300,
                delay: Math.min($, 3) * 42,
                easing: "cubic-bezier(.2,.75,.25,1)",
              },
            ),
          ),
        c.querySelectorAll(".question-card .choice").forEach((y, $) =>
          y.animate(
            [
              { opacity: 0.48, transform: "translateY(7px)" },
              { opacity: 1, transform: "none" },
            ],
            {
              duration: 245,
              delay: $ * 34,
              easing: "cubic-bezier(.2,.75,.25,1)",
              fill: "backwards",
            },
          ),
        ),
        ee(c, a),
        Ee(c, R.language, H),
        c.querySelector(".question-stage .bonus-sticker")?.animate(
          [
            {
              opacity: 0.28,
              transform: "translateY(5px) scale(.77) rotate(-13deg)",
            },
            { opacity: 1, transform: "rotate(-5deg)" },
          ],
          { duration: 540, easing: "cubic-bezier(.23,1.55,.35,1)" },
        )))
    : t?.name === "roster-search"
      ? c.querySelector('[name="roster-search"]')?.focus({ preventScroll: !0 })
      : t?.dataset.action &&
        [...c.querySelectorAll("button[data-action]:enabled")]
          .find(
            (d) =>
              d.dataset.action === t.dataset.action &&
              d.dataset.id === t.dataset.id,
          )
          ?.focus({ preventScroll: !0 });
  const l = c.querySelector('.question-card .choice[aria-pressed="true"]');
  l &&
    n !== l.dataset.id &&
    !H.matches &&
    l.animate(
      [
        { transform: "scale(.982)" },
        { transform: "scale(1.008)", offset: 0.55 },
        { transform: "none" },
      ],
      { duration: 285, easing: "ease-out" },
    );
}
H.addEventListener("change", () => {
  H.matches && c.getAnimations({ subtree: !0 }).forEach((e) => e.cancel());
});
function ce() {
  if (A !== "host" || !p) return;
  if (p.phase === "lobby") {
    b8 !== D && ((b8 = D), (F1 = new Set(p.roster.map((t) => t.id))));
    for (const t of c.querySelectorAll("[data-player]")) {
      const a = t.dataset.player;
      F1.has(a) ||
        (F1.add(a), t.querySelector(".avatar").classList.add("avatar-arrived"));
    }
  }
  const e = "quiz-celebrated:" + D,
    E = c.querySelector(".podium-card");
  E &&
    !sessionStorage.getItem(e) &&
    (sessionStorage.setItem(e, "1"),
    E.classList.add("celebrated"),
    c1("victory"));
}
function q() {
  let e;
  switch (A) {
    case "login":
      e = k1(E1, K);
      break;
    case "reset-password":
      e = G() ? P3() : k1("recovery", K);
      break;
    case "profile":
      e = G() ? $1(z.profile ?? {}, !1, J1) : k1(E1, K);
      break;
    case "join":
      e = $1({}, !0);
      break;
    case "panel":
      e = G()
        ? z.profile
          ? z.role === "teacher" && Z
            ? h8(Z)
            : z.role === "admin" && Z
              ? V3(Z)
              : z.role
                ? L("loading")
                : N3(z)
          : $1()
        : k1(E1, K);
      break;
    case "create-room":
    case "host-tools":
      e = G()
        ? z.profile
          ? L1()
            ? Z
              ? A === "create-room"
                ? O3(Z)
                : h8(Z)
              : m(L(r1 ? "retry" : "loading") + (r1 ? g("retry", "retry") : ""))
            : m(
                j("openRoom") +
                  L("hostPermission") +
                  P("teacherApply", "panel", "button primary"),
                "narrow",
              )
          : $1()
        : m(
            j("openRoom") +
              L("hostLogin") +
              g("login", "host-login", "primary"),
            "narrow",
          );
      break;
    case "editor":
      e = h ? H3(h, l1) : P("panel", "panel", "button");
      break;
    case "library":
    case "practice":
      ((e =
        A === "practice" && Q
          ? Z3(Q, t1?.choice, z.profile)
          : w
            ? z3(w)
            : L("loading")),
        A === "library" && (e += P("edit", "editor", "button")));
      break;
    case "room":
    case "host": {
      const E = new Map(
          [...c.querySelectorAll("[data-player]")].map((r) => [
            r.dataset.player,
            r.getBoundingClientRect().top,
          ]),
        ),
        t = new Map(
          [...c.querySelectorAll("[data-room-metric]")].map((r) => [
            r.dataset.roomMetric,
            r.textContent,
          ]),
        ),
        a = [...c.querySelectorAll("details[open][data-report]")].map(
          (r) => r.dataset.report,
        ),
        n = p?.phase === "question" ? h1(p, A1) : null;
      t3 = n ? [n.countdown, n.expired].join(":") : "";
      const o = p?.position === t1?.position ? t1?.choice : null;
      if (
        ((e = p
          ? A === "host"
            ? Q3(p, n, g1, I1)
            : Y3(p, n, o)
          : m(L(r1 ? "retry" : "loading") + g("retry", "retry"))),
        _8(
          e,
          p
            ? [p.phase, p.position, n?.countdown, !!p.question].join(":")
            : "loading",
        ),
        ce(),
        p?.phase === "question" && p.question && !n.countdown)
      ) {
        const r = D + ":" + p.position;
        r !== X1 && ((X1 = r), p.question.bonus && c1("bonus"));
      }
      if (
        (d1(
          A === "room" && p?.phase === "question" && !n.countdown && !n.expired,
        ),
        p?.phase === "question" && A === "host" && !H.matches)
      ) {
        for (const r of c.querySelectorAll("[data-room-metric]"))
          t.has(r.dataset.roomMetric) &&
            t.get(r.dataset.roomMetric) !== r.textContent &&
            r.querySelector("b").animate(
              [
                { opacity: 0.42, transform: "translateY(3px)" },
                { opacity: 1, transform: "none" },
              ],
              230,
            );
        for (const r of c.querySelectorAll("[data-player]")) {
          const l =
            (E.get(r.dataset.player) ?? r.getBoundingClientRect().top) -
            r.getBoundingClientRect().top;
          l &&
            r.animate(
              [{ transform: `translateY(${l}px)` }, { transform: "none" }],
              { duration: 240, easing: "ease-out" },
            );
        }
      }
      c.querySelectorAll("details[data-report]").forEach((r) => {
        r.open = a.includes(r.dataset.report);
      });
      return;
    }
    default:
      e = G3(G(), t8);
  }
  _8(e, A === "practice" ? (Q?.position ?? "") : A === "login" ? E1 : "");
}
async function G1() {
  ((z = G() ? await x("me") : {}), l8());
}
async function z1(e) {
  if (!L1()) return;
  const E =
    A === "panel" && z.role === "admin" ? await x("admin") : await x("teacher");
  e === v && JSON.stringify(E) !== JSON.stringify(Z) && ((Z = E), q());
}
async function U(e = v) {
  if (B1 || !["room", "host"].includes(A)) return;
  ((B1 = !0), (R1 = Date.now()));
  const E = R1;
  try {
    const t = await x(A === "room" ? "student_room" : "host_room", { room: D });
    if (e !== v) return;
    A1 = Date.parse(t.serverTime) - (E + Date.now()) / 2;
    const { serverTime: a, ...n } = t;
    A === "room" &&
      n.phase === "question" &&
      n.position === p?.position &&
      p.choice != null &&
      (n.choice ??= p.choice);
    const o = JSON.stringify(n) !== JSON.stringify(p);
    if (
      ((p = n),
      r1 === "network" && _(""),
      o && q(),
      A === "host" && p.phase === "finished" && !g1)
    ) {
      const r = await x("room_analysis", { room: D });
      e === v && ((g1 = r), c.insertAdjacentHTML("beforeend", Z8(p, g1)));
    }
  } catch (t) {
    e === v && _(v1(t));
  } finally {
    e === v && (B1 = !1);
  }
}
async function u1() {
  const e = ++v;
  if (
    (M.querySelector("dialog[open]")?.close(),
    C8?.skipTransition(),
    Q1(),
    (Q1 = () => {}),
    clearInterval(K1),
    ([A, D] = (
      location.hash.startsWith("#/") ? location.hash.slice(2) : ""
    ).split("/")),
    (p = Z = J1 = g1 = null),
    (I1 = ""),
    d1(!1),
    (X1 = e8 = null),
    (t1 = null),
    (B1 = !1),
    (R1 = 0),
    _(""),
    A === "login" && G())
  ) {
    S("panel");
    return;
  }
  if (A === "join" && (!/^\d{6}$/.test(D ?? "") || !O?.user?.is_anonymous)) {
    S("");
    return;
  }
  if (["editor", "library"].includes(A) && !L1()) {
    S("panel");
    return;
  }
  if (A === "library" && !h) {
    S("panel");
    return;
  }
  (["practice", "library"].includes(A) && (w = q3(A === "library")),
    A !== "practice" && (Q = null));
  const E = ["home", "login", "create-room", "profile"];
  if (
    E.includes(c.dataset.page) &&
    E.includes(A || "home") &&
    c.dataset.page !== (A || "home") &&
    document.startViewTransition &&
    !H.matches
  ) {
    const t = document.startViewTransition(() => {
      e === v && q();
    });
    if (((C8 = t), await t.updateCallbackDone, e !== v)) return;
  } else q();
  try {
    if (A === "profile" && G()) {
      const t = await x("my_history");
      if (e === v) {
        J1 = t;
        const a = c.querySelector("[data-profile-history]");
        a && (a.innerHTML = O8(t));
      }
    }
    if (
      (A === "panel" &&
        G() &&
        (await z1(e),
        z.role === "admin" &&
          e === v &&
          (K1 = setInterval(() => {
            s1 || z1(e).catch((t) => _(v1(t)));
          }, 4e3))),
      ["create-room", "host-tools"].includes(A) && G() && L1() && (await z1(e)),
      ["practice", "library"].includes(A))
    ) {
      const t = w;
      try {
        await S3(t);
      } catch (a) {
        throw ((t.failed = !0), a);
      } finally {
        e === v && q();
      }
    }
    if (["room", "host"].includes(A)) {
      if (
        !O ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          D ?? "",
        )
      ) {
        _("forbidden");
        return;
      }
      let t = !1;
      ((Q1 = p3(
        D,
        () => {
          e === v && U(e);
        },
        (a) => {
          t = a;
        },
      )),
        await U(e),
        e === v &&
          (K1 = setInterval(() => {
            if (s1 || ["finished", "closed"].includes(p?.phase)) return;
            const a =
              A === "host"
                ? 1200
                : p?.phase === "question" && !p.question
                  ? 500
                  : p?.phase === "lobby" && !t
                    ? 1e3
                    : 4500;
            Date.now() - R1 >= a && U(e);
          }, 250)));
    }
  } catch (t) {
    e === v && (_(v1(t)), ["create-room", "host-tools"].includes(A) && q());
  }
}
function a3() {
  ((T1 = null), sessionStorage.removeItem("quiz-pending-pin"));
}
async function E8(e, E = null, t = null) {
  const a = await x("join", { room_pin: e, display_name: E, icon: t });
  if (!a) {
    _("pinError");
    return;
  }
  (a3(), S("room/" + a));
}
async function de(e) {
  if (
    (O || ({ session: O } = await I(C?.auth.signInAnonymously())),
    !(await x("pin", { room_pin: e })))
  ) {
    _("pinError");
    return;
  }
  G()
    ? z.profile
      ? await E8(e)
      : ((T1 = e), sessionStorage.setItem("quiz-pending-pin", e), S("profile"))
    : S("join/" + e);
}
async function _1(e) {
  ((O = e), await G1(), S(c8()));
}
function c8() {
  return z.profile
    ? sessionStorage.getItem("quiz-create-after-login")
      ? (sessionStorage.removeItem("quiz-create-after-login"), "create-room")
      : "panel"
    : "profile";
}
const x8 = {
    "otp-send": async ({ email: e }) => o3(),
    "otp-verify": async ({ code: e }) => {
      if (!/^[0-9]{6}$/.test(e)) throw new Error("invalidEmailCode");
      const E = await I(
        C?.auth.verifyOtp({ email: K, token: e, type: "email" }),
      );
      await _1(E.session);
    },
    pin: async (e) => de(e.pin),
    guest: async (e) => E8(D, e.name, e.avatar),
    profile: async (e) => {
      (await x("save_profile", {
        display_name: e.name,
        icon: e.avatar,
        avatar_frame: e.frame,
      }),
        await G1(),
        T1 ? await E8(T1) : S(c8()));
    },
    login: async (e) => {
      const E = await I(C?.auth.signInWithPassword(e));
      await _1(E.session);
    },
    signup: async (e) => {
      const E = await I(
        C?.auth.signUp({ ...e, options: { emailRedirectTo: q1 } }),
      );
      E.session ? await _1(E.session) : _("emailSent");
    },
    resend: async ({ email: e }) => {
      (await I(
        C?.auth.resend({
          type: "signup",
          email: e,
          options: { emailRedirectTo: q1 },
        }),
      ),
        _("emailSent"));
    },
    recovery: async ({ email: e }) => {
      (await I(C?.auth.resetPasswordForEmail(e, { redirectTo: q1 })),
        _("recoverySent"));
    },
    "new-password": async ({ password: e }) => {
      (await I(C?.auth.updateUser({ password: e })), await _1(O));
    },
    "room-saved": async ({ quiz: e }) =>
      S("host/" + (await x("open", { quiz_id: e }))),
    "room-demo": async ({ title: e }) =>
      S("host/" + (await x("open_demo", { room_title: e, lang: R.language }))),
    apply: async (e) => {
      (await x("apply", {
        full_name: e.name,
        school_name: e.school,
        school_email: e.email,
      }),
        await G1(),
        q(),
        _("saved"));
    },
    editor: async () => {
      const e = await x("save", {
        quiz_id: h.id ?? null,
        quiz_title: h.title,
        items: h.questions,
      });
      ((h = (await x("teacher")).quizzes.find((t) => t.id === e)),
        q(),
        _("saved"));
    },
  },
  n3 = () => ({
    text: "",
    options: ["", "", "", ""],
    correct: 0,
    seconds: 20,
    image: "",
    explanation: "",
  }),
  q8 = {
    "editor-add": () => {
      h.questions.length < 100 ? h.questions.push(n3()) : _("invalidQuiz");
    },
    "editor-preview": () => {
      l1 = !l1;
    },
    "editor-duplicate": (e) => {
      h.questions.length < 100
        ? h.questions.splice(e + 1, 0, structuredClone(h.questions[e]))
        : _("invalidQuiz");
    },
    "editor-remove": (e) => {
      h.questions.splice(e, 1);
    },
    "editor-up": (e) => S8(e, e - 1),
    "editor-down": (e) => S8(e, e + 1),
  };
function S8(e, E) {
  [h.questions[e], h.questions[E]] = [h.questions[E], h.questions[e]];
}
const D8 = {
  retry: () => u1(),
  "export-results": () => {
    const e = (o) => {
        const r = String(o ?? "");
        return (
          '"' + (/^\s*[=+@-]/.test(r) ? "'" + r : r).replaceAll('"', '""') + '"'
        );
      },
      E = [
        [i("rank"), i("name"), i("score"), i("scoreSystem")],
        ...p.roster.map((o) => [o.rank, o.name, o.score, p.scoreVersion ?? 1]),
      ],
      t = new Blob(
        [
          "\uFEFF",
          E.map((o) => o.map(e).join(",")).join(`\r
`),
        ],
        { type: "text/csv;charset=utf-8" },
      ),
      a = URL.createObjectURL(t),
      n = document.createElement("a");
    ((n.href = a),
      (n.download = "quizoo-" + D + ".csv"),
      n.click(),
      setTimeout(() => URL.revokeObjectURL(a), 1e3));
  },
  "mute-sound": async () => {
    await Promise.all([W1("effects", 0), W1("music", 0)]);
    const e = J.querySelector(".sound-menu");
    (e.querySelectorAll('[name^="quiz-volume-"]').forEach((E) => {
      ((E.value = 0), s8(E));
    }),
      E3(e, F),
      e.querySelector("summary").focus(),
      d1(!1));
  },
  "skip-podium": () => {
    (c.querySelector(".podium-card")?.classList.remove("celebrated"),
      c.querySelector('[data-action="show-rankings"]')?.focus());
  },
  "show-rankings": () => {
    (c.querySelector(".podium-card")?.classList.remove("celebrated"),
      c.querySelector("[data-rankings]")?.focus());
  },
  "host-login": () => {
    (sessionStorage.setItem("quiz-create-after-login", "1"),
      (E1 = "login"),
      S("login"));
  },
  "show-login": () => x1("login"),
  "show-otp": () => {},
  "resend-code": () => o3(),
  "show-signup": () => x1("signup"),
  "show-recovery": () => x1("recovery"),
  "show-resend": () => x1("resend"),
  google: async () => {
    (await A3(),
      O?.user?.is_anonymous && (await I(C.auth.signOut({ scope: "local" }))));
    const { url: e } = await I(
      C?.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: q1, skipBrowserRedirect: !0 },
      }),
    );
    (sessionStorage.setItem("quiz-google-pending", "1"), location.assign(e));
  },
  logout: async () => {
    (await I(C?.auth.signOut({ scope: "local" })),
      (O = null),
      (z = {}),
      (h = null),
      (K = ""),
      (E1 = "login"),
      sessionStorage.removeItem("quiz-create-after-login"),
      a3(),
      S(""));
  },
  "new-quiz": () => {
    ((h = { title: "", questions: [n3()] }), (l1 = !1), S("editor"));
  },
  "edit-quiz": (e) => {
    ((h = structuredClone(Z.quizzes.find((E) => E.id === e.dataset.id))),
      (l1 = !1),
      S("editor"));
  },
  "open-room": async (e) =>
    S("host/" + (await x("open", { quiz_id: e.dataset.id }))),
  "editor-library": () => S("library"),
  "catalog-level": () => p1("path", "level"),
  "catalog-years": () => p1("path", "years"),
  "catalog-prev": () => p1("page", w.page - 1),
  "catalog-next": () => p1("page", w.page + 1),
  "catalog-continue": () => {
    const e = w.items.filter((E) => w.chosen.has(E.source.id));
    if (w.teacher) {
      if (
        (h.questions.length === 1 &&
          !h.questions[0].text &&
          !h.questions[0].options.some(Boolean) &&
          (h.questions = []),
        h.questions.length + e.length > 100)
      ) {
        _("invalidQuiz");
        return;
      }
      (h.questions.push(...e), (l1 = !1), S("editor"));
    } else
      ((Q = { position: 0, items: e, review: [], language: w.contentLanguage }),
        z8());
  },
  "practice-answer": async (e) => {
    const E = Q,
      t = E.items[E.position],
      a = Number(e.dataset.id);
    (await B8(a, async () => {
      const n = await x("practice_answer", {
        item_id: t.source.id,
        lang: E.language,
        choice: a,
      });
      E.review[E.position] = { question: t, choice: a, ...n };
    }),
      Q === E &&
        E.review[E.position] &&
        c
          .querySelector('[data-action="practice-next"]')
          ?.focus({ preventScroll: !0 }));
  },
  "practice-next": () => {
    (Q.position++, z8());
  },
  "practice-reset": () => {
    ((Q = null), q());
  },
  advance: async () => {
    (await x("advance", { room: D, expected: p.position }), await U());
  },
  "close-room": async (e) => {
    const E = D;
    !(await Ae(e)) ||
      A !== "host" ||
      D !== E ||
      (await x("close", { room: E }), await U());
  },
  answer: async (e) => {
    const E = p.position,
      t = v;
    (await B8(Number(e.dataset.id), async (a) => {
      const n = await x("answer", {
        room: D,
        question_position: E,
        selected: a,
      });
      t === v && p?.position === E && p.phase === "question" && (p.choice = n);
    }),
      t === v && (await U()));
  },
  moderate: async (e) => {
    (await x("review", { applicant: e.dataset.id, decision: e.dataset.status }),
      await z1(v));
  },
};
function Ae(e) {
  const E = document.createElement("dialog");
  return (
    (E.className = "room-dialog"),
    E.setAttribute("aria-labelledby", "close-room-title"),
    (E.innerHTML = `<form method="dialog"><h2 id="close-room-title">${i("confirmClose")}</h2>
    <div class="actions"><button value="cancel" autofocus>${i("cancel")}</button>
      <button class="primary" value="close">${i("cancelRoom")}</button></div></form>`),
    E.querySelector("form").addEventListener("submit", (t) =>
      t.stopPropagation(),
    ),
    M.append(E),
    new Promise((t) => {
      (E.addEventListener(
        "close",
        () => {
          (E.remove(),
            e.isConnected
              ? e.focus({ preventScroll: !0 })
              : c
                  .querySelector('[data-action="close-room"]')
                  ?.focus({ preventScroll: !0 }),
            t(E.returnValue === "close"));
        },
        { once: !0 },
      ),
        E.showModal());
    })
  );
}
async function B8(e, E) {
  const t = { choice: e, position: p?.position, token: v };
  ((t1 = t), q());
  try {
    (await E(e), v === t.token && c1("answer"));
  } finally {
    t1 === t && v === t.token && ((t1 = null), q());
  }
}
function x1(e, E = c.querySelector('input[name="email"]')?.value ?? K) {
  ((K = E),
    (E1 = e),
    q(),
    c.querySelector('input[name="email"], input[name="code"]')?.focus());
}
async function o3(e) {
  throw new Error("forbidden");
}
async function d8(e, E) {
  if (s1) return;
  s1 = !0;
  const t = v;
  (c.setAttribute("aria-busy", "true"), _(""));
  try {
    await e();
  } catch (a) {
    t === v && _(v1(a, E));
  } finally {
    ((s1 = !1), c.removeAttribute("aria-busy"));
  }
}
function z8() {
  q();
  const e = c.querySelector(
    ".practice-question .question-progress strong, .result-summary",
  );
  (e?.focus({ preventScroll: !0 }),
    e &&
      e.getBoundingClientRect().top < J.offsetHeight &&
      window.scrollTo({ top: 0, behavior: "instant" }));
}
async function p1(e, E) {
  const t = w,
    a = v,
    n = { ...t };
  if (e === "questionCount") {
    if ((await f8(n, e, E), w !== t || a !== v)) return;
    ((w = n),
      c.querySelectorAll("[data-pick]").forEach((d) => {
        d.checked = w.chosen.has(d.dataset.pick);
      }),
      (c.querySelector('[data-action="catalog-continue"]').disabled =
        !w.chosen.size),
      (c.querySelector("[data-catalog-picked]").value = w.chosen.size),
      X8(c.querySelector("[data-catalog-picked]")));
    return;
  }
  const o = document.activeElement?.hasAttribute("data-filter")
      ? document.activeElement.name
      : null,
    r = [...c.querySelectorAll("select, button, input")].filter(
      (d) => !d.disabled,
    );
  r.forEach((d) => {
    d.disabled = !0;
  });
  const l = c.querySelector(".catalog-results");
  l && (l.innerHTML = L("loading"));
  try {
    (await f8(n, e, E),
      w === t &&
        a === v &&
        ((w = n),
        q(),
        A === "practice" &&
          !H.matches &&
          c.querySelector(".catalog-results")?.animate(
            [
              { opacity: 0.53, transform: "translateY(3px)" },
              { opacity: 1, transform: "none" },
            ],
            200,
          ),
        o &&
          c
            .querySelector(`select[name="${o}"]`)
            ?.focus({ preventScroll: !0 })));
  } catch (d) {
    throw (a === v && q(), d);
  } finally {
    r.forEach((d) => {
      d.disabled = !1;
    });
  }
}
M.addEventListener("submit", (e) => {
  e.preventDefault();
  const { form: E } = e.target.dataset;
  if (!x8[E]) return;
  const t = Object.fromEntries(new FormData(e.target));
  t.email &&
    ["login", "signup", "resend", "recovery", "otp-send"].includes(E) &&
    (t.email = K = t.email.trim().toLowerCase());
  const a =
    E === "login"
      ? "authError"
      : E === "otp-verify"
        ? "invalidEmailCode"
        : ["signup", "resend", "recovery", "otp-send"].includes(E)
          ? "emailDeliveryError"
          : "network";
  d8(() => x8[E](t), a);
});
M.addEventListener("click", (e) => {
  const E = e.target.closest("button[data-action]");
  if (!E) return;
  const { action: t } = E.dataset;
  t === "theme"
    ? ((R.theme = P1() === "dark" ? "light" : "dark"),
      localStorage.setItem("quiz-theme", R.theme),
      O1(),
      V1(),
      J.querySelector(".theme-button").focus(),
      H.matches ||
        c.animate([{ opacity: 0.8 }, { opacity: 1 }], { duration: 175 }))
    : Object.hasOwn(q8, t)
      ? (q8[t](Number(E.dataset.id)), q())
      : Object.hasOwn(D8, t) &&
        d8(
          () => D8[t](E),
          t === "google"
            ? "oauthError"
            : t === "resend-code"
              ? "emailDeliveryError"
              : "network",
        );
});
function ue(e) {
  const E = [...c.querySelectorAll("input, textarea, select")].map((t) => [
    t.value,
    t.checked,
  ]);
  ((R.language = e),
    localStorage.setItem("quiz-language", e),
    O1(),
    V1(),
    q(),
    _(r1),
    [...c.querySelectorAll("input, textarea, select")].forEach((t, a) => {
      E[a] && ([t.value, t.checked] = E[a]);
    }),
    c.querySelectorAll("[data-avatar-picker]").forEach(J8),
    J.querySelector(".language-menu summary").focus(),
    H.matches ||
      c.animate([{ opacity: 0.7 }, { opacity: 1 }], { duration: 165 }));
}
M.addEventListener("change", (e) => {
  const E = e.target;
  if (E.name?.startsWith("quiz-volume-")) {
    const t = W1(E.name.slice(12), Number(E.value) / 100);
    (s8(E),
      E3(E.closest(".sound-menu"), F),
      t.then(() =>
        d1(
          A === "room" &&
            p?.phase === "question" &&
            !h1(p, A1).countdown &&
            !h1(p, A1).expired,
        ),
      ));
  } else if (E.hasAttribute("data-filter")) d8(() => p1(E.name, E.value));
  else if (E.dataset.pick) {
    (E.checked ? w.chosen.add(E.dataset.pick) : w.chosen.delete(E.dataset.pick),
      (c.querySelector('[data-action="catalog-continue"]').disabled =
        !w.chosen.size),
      (c.querySelector("[data-catalog-picked]").value = w.chosen.size));
    const t = c.querySelector('[name="questionCount"]');
    (t && (t.value = w.questionCount = "manual"),
      X8(c.querySelector("[data-catalog-picked]")));
  }
});
M.addEventListener("dragstart", (e) => {
  const E = e.target.closest("[data-drag-question]");
  !E ||
    A !== "editor" ||
    ((a1 = Number(E.dataset.dragQuestion)),
    e.dataTransfer.setData("text/plain", String(a1)));
});
M.addEventListener("dragover", (e) => {
  a1 != null && e.target.closest("[data-question]") && e.preventDefault();
});
M.addEventListener("drop", (e) => {
  const E = e.target.closest("[data-question]");
  if (!E || A !== "editor" || a1 == null) return;
  e.preventDefault();
  const [t] = h.questions.splice(a1, 1);
  (h.questions.splice(Number(E.dataset.question), 0, t), (a1 = null), q());
});
M.addEventListener("dragend", () => {
  a1 = null;
});
M.addEventListener("input", (e) => {
  const E = e.target;
  if (
    (E.name?.startsWith("quiz-volume-") && s8(E), E.name === "roster-search")
  ) {
    I1 = E.value;
    for (const n of c.querySelectorAll("[data-player]"))
      n.hidden = !n.dataset.name
        .toLowerCase()
        .includes(I1.trim().toLowerCase());
    return;
  }
  if (A !== "editor" || !h) return;
  if (E.name === "title") {
    h.title = E.value;
    return;
  }
  const t = E.closest("[data-question]");
  if (!t) return;
  const a = h.questions[Number(t.dataset.question)];
  E.name === "bonus"
    ? (a.bonus = E.checked)
    : E.name.startsWith("option-")
      ? (a.options[Number(E.name.at(-1))] = E.value)
      : (a[E.name] = ["correct", "seconds"].includes(E.name)
          ? Number(E.value)
          : E.value);
});
setInterval(() => {
  if (p?.phase !== "question") return;
  const e = h1(p, A1);
  t3 !== [e.countdown, e.expired].join(":") &&
    (A === "room" && !e.countdown && !p.question && !s1 && U(), q());
  const E = c.querySelector(".question-timer");
  E &&
    (E.style.setProperty("--time-left", e.fraction),
    E.dataset.urgent !== String(e.count <= 5) &&
      (E.dataset.urgent = String(e.count <= 5)));
  const t =
    E?.querySelector(".timer-number") ??
    c.querySelector(".timer,.countdown span");
  if (!t) return;
  const a = [A, D, p.position, e.countdown, e.count].join(":");
  (a !== e8 &&
    ((e8 = a),
    e.countdown ? c1("countdown") : e.count > 0 && e.count <= 5 && c1("tick")),
    t.textContent !== String(e.count) &&
      ((t.textContent = e.count),
      (e.countdown || E) &&
        !H.matches &&
        t.animate(
          [
            { transform: "scale(.85)", opacity: 0.65 },
            { transform: "scale(1)", opacity: 1 },
          ],
          { duration: 220, easing: "ease-out" },
        )));
}, 150);
addEventListener("pageshow", (e) => {
  e.persisted &&
    sessionStorage.getItem("quiz-google-pending") &&
    (sessionStorage.removeItem("quiz-google-pending"), _("oauthError"));
});
addEventListener("online", () => {
  ["host", "room"].includes(A) && U();
});
addEventListener("visibilitychange", () => {
  if (document.hidden) d1(!1);
  else if (A === "room" && p?.phase === "question") {
    const e = h1(p, A1);
    d1(!e.countdown && !e.expired);
  }
  !document.hidden && ["host", "room"].includes(A) && U();
});
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
  R.theme || V1();
});
O1();
V1();
const U1 = new URL(location.href);
if (
  !sessionStorage.getItem("quizoo-started") &&
  U1.searchParams.get("continuity") !== "1" &&
  !U1.searchParams.has("code") &&
  !U1.searchParams.has("token_hash") &&
  !H.matches
) {
  const e = document.createElement("span");
  ((e.className = "startup-mark"), e.setAttribute("aria-hidden", "true"));
  const E = I8(P1());
  ((e.innerHTML = `<img src="${E.quizoo}" alt=""><img src="${E.labs}" alt="">`),
    J.querySelector("nav").append(e),
    e.addEventListener("animationend", () => e.remove(), { once: !0 }));
}
sessionStorage.setItem("quizoo-started", "1");
try {
  const e = await u3();
  ((O = e.session),
    await G1(),
    C?.auth.onAuthStateChange((E, t) => {
      (E === "TOKEN_REFRESHED" || E === "SIGNED_OUT") && (O = t);
    }),
    addEventListener("hashchange", u1),
    e.callback &&
      history.replaceState(
        null,
        "",
        "#/" + (e.error ? "login" : e.recovery ? "reset-password" : c8()),
      ),
    await u1(),
    e.error ? _(e.error) : C || _("missingConfig"));
} catch (e) {
  (addEventListener("hashchange", u1), await u1(), _(v1(e)));
}
