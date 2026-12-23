# Quizoo V3 Avatar Studio

The V3 worktree starts at living commit `c653dd7`. The previous release stays on `living`. No production configuration or deployment is included.

## Local preview

Use Node 22.12 or later. Run `npm ci`, `npm run build`, then `node serve-local.mjs --static`. Open [Avatar Studio](http://127.0.0.1:4190/#/studio). The preview ZIP already contains the build and supports `Onizleme.cmd`. The static server serves only local files. It cannot save account data or host quizzes.

For a local Supabase environment, apply the repository migrations in order, then use `node serve-local.mjs`. V3 requires `20261223000100_avatar_studio.sql` before signed-in saves and guest joins can work. Never use a service key in the frontend.

## Runtime contract

| ID | Character | Full-body clips | Main material | Headwear variant |
| --- | --- | ---: | --- | --- |
| globe | Zyne | 5 | Fur | Beret |
| lamp | Velis | 5 | Fur | Beanie |
| calculator | Kairo | 8 | Fur | Beanie |
| eraser | Raven | 9 | Fur | Beanie |
| book | Orion | 5 | Feathers | Beanie |
| pen | Lynx | 6 | Fur | Beanie |

The registry in `src/avatars.js` maps existing database IDs to models, portrait models, WebP images, clip names, materials and accessory sockets. The Velis and Raven files come from AnatomyRefine. Zyne is the approved root export. Kairo, Orion and Lynx use the individual Studio exports. Original GLBs are copied unchanged. Counts include legacy animation aliases.

The studio saves one active avatar, two optional sRGB hex colors and one optional accessory. Every launch accessory is available to every user of its compatible character. Guest preferences use `quizoo-v3-avatar` on this browser. Guest joins share the validated appearance with the room. Profile RPCs derive ownership from the current Supabase identity. The private tables remain inaccessible directly. Existing authenticated participants in open rooms receive profile appearance updates. Finished rooms retain their appearance snapshot. Explicit book still loads Orion. Missing or unknown IDs default to Zyne.

Open the studio from the home link or the profile editor. Drag horizontally or use arrow keys to rotate. Home resets the angle. Choose a motion from the menu, or select an accessory twice to remove it. Reduced motion pauses automatic studio playback but still permits user-selected previews. With no WebGL2 the baked images preserve character identity but cannot display custom colors, gear or motion.

## Checks

- `npm test` passed 13 tests including the release model baseline and V3 checks. The latter loaded all 12 character GLBs, sampled all 38 named clips on each model type and attached 42 accessories to each type. This checks playback and attachment geometry, not visual clearance in every combination.
- `python tests/regression.py studio:390 profile:390 guest:390 teacher:1366 practice:390 home:390 fallback:390` exercises the built app with intercepted API responses. The SDK, storage, WebGL renderer and UI are real. The suite supports `QUIZOO_CHANNEL=chromium` for Playwright Chromium.
- `node tests/avatar-access.mjs` uses optional test-only `@electric-sql/pglite@0.6.4`. All SQL migrations ran locally against PostgreSQL with simulated Supabase identities. Tests cover ownership, invalid payloads, all 42 gear choices, guest and account joins, teacher-only roster visibility and active room updates. Hosted Auth, PostgREST and Realtime remain unverified.
- `python tests/regression.py fps:1366 fps:390` measured distinct WebGL draw frames in a warm Zyne idle preview. Chromium with Intel UHD Graphics via ANGLE D3D11 reported 194 frames over 3210 ms at 1366 × 820 and 193 frames over 3200 ms at 390 × 844. Rates were 60.1 and 60.0 FPS. Both ran on the same computer. Physical phones, battery usage, long sessions and simultaneous multi-actor FPS were not measured.
- The 54 V3 GLBs total 11,456,500 bytes. The browser requests individual models on demand. The stage shares one WebGL context, bounds its asset and portrait caches, reduces pixel density under load and stops drawing offscreen or hidden actors. The studio targets 60 FPS. Other views use lower rates for ambient motion.
