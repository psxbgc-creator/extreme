# Making a new game

`games/starter` (the sled) is the smallest complete game. This guide walks through it from the top and explains what to change to turn it into your own.

## 0. Copy
```
cp -r games/starter games/mygame
node tools/build.mjs mygame
```
Open `games/mygame/dist/index.html` in a browser. Edit → rebuild → reload. That's the whole loop.

## 1. One rule: a single height function
```js
function ground(x, z) { ... return height; }
```
This one function is shared by **physics** (where the vehicle is standing) and **rendering** (the vertices of the terrain mesh). If the two ever use different values, things sink into the ground or float above it.
It's easiest to think of the course in terms of distance travelled, `s`. In world coordinates `z = -s`, and the middle of the track is `centerX(s)`.

To add sections (a steep drop, a creek, a rock arch…), make `ground` produce a different shape depending on `s`. The bike, kayak and wingsuit games precompute a table at 0.5 m spacing and read from it (the board and buggy evaluate their formulas directly):
- `games/bike/src/sections.js` — the section list and layout (varied per run by a seed)
- `resetSections` in `games/kayak/src/river.js` — tables of water height, width and flow speed
- `games/wing/src/terrain.js` — steep slopes, passes, canyons, spire forests, rock arches

## 2. The scenery is one line
```js
const kit = new Scenery(renderer, scene, camera, { range: 60, trip: [[0, 'day'], [0.6, 'golden'], [1, 'dusk']] });
```
- `trip`: the sky changes with progress (0–1). Call `kit.drive(progress, dt)` every frame.
- Presets: `day` `golden` `dusk` `night` `starry` `snow` `snowEve` `rain` `rainEve`. They are plain numbers in `PRESETS` in `engine/scenery.js`, so copying one to make a new mood is easy.
- Every frame, call `kit.update(dt, time, playerPosition, speedFeel)` and then `kit.render()`.
- Other options: `fogScale`, `shadow` (shadow map resolution), `shadowFar`, `fogFar`.
- Optional dolly zoom: call `kit.setLens(amount 0–1, subjectPosition, dt, ground)` every frame. See [Techniques used](techniques.md).

## 3. Every material goes through lit()
```js
lit(new THREE.MeshLambertMaterial({ vertexColors: true }), 'terrain', (sh) => { /* shader tweaks */ })
```
What `lit` does: it adds sky-coloured fog, the shared uniforms (`U`) and snow cover to that material.
- Materials with the same second argument (name) share a shader. If the tweak function differs, the name must differ too.
- Names starting with `std`, `cloth`, `check` or `signmap` don't get snow cover (vehicles, flags and so on).
- A hand-written `ShaderMaterial` can use `atmos()`, `vnoise()`, `fbm()` and the sky colours too, if it includes `uniforms: { ...U }` and `#include <fog_pars_fragment>` (the water shader is an example).

## 4. Shapes
- Trees and rocks: `spruce(1)`, `boulder(seed, detail)` plus `makeMaterials()`. Use an `InstancedMesh` to draw hundreds in one call.
- People and vehicles: sculpt them with distance functions.
  ```js
  const f = (x, y, z) => sd.smin(sd.cap(...torso), sd.sphere(...head), 0.05);
  const geo = meshSDF(f, [min], [max], cellSize, colourFunction);
  ```
  See `games/wing/src/flyer.js` (wingsuit), `games/kayak/src/boat.js` (boat) and `games/buggy/src/buggy.js` (buggy body and tyres).
- For people, don't sculpt your own — use the shared body.
  ```js
  const B = makeBody(rig, { key: 'mygame', colors: { jacket: 0x2b4f8f }, pack: false, hood: false });
  rig.add(makeHead(outfit));
  // every frame: give each bone its start point, end point and back direction
  B.set(0, pelvis, pelvis + up, back);          // 0 pelvis, 1 chest
  joint(knee, hip, foot, THIGH, SHIN, bendDir);  // two-bone joint
  B.set(2, hip, knee, BACK); B.set(4, knee, foot, BACK);
  B.mids();                                      // keeps joints from collapsing (call once, last)
  ```
  For a seated pose `games/buggy/src/buggy.js` is the easiest to read; for a standing pose, `games/board/src/rider.js`.
- Simple things are fine as a plain `BoxGeometry` (the sled).

## 5. Gameplay: one state object, one step
```js
const G = { mode: 'title', s: 0, x: 0, v: 0, ... };
function step(dt) { /* input → physics → collisions → camera → kit.update */ }
```
Rules we've kept to:
- **Let go of the controls and nothing steers for you.** Steering assists quickly turn into a game that plays itself. Autopilot is only for the title-screen background.
- **Give 0.3–0.5 s of slack before failing.** Don't end the run the instant a boundary is crossed; give the player a moment to recover while they slide or tip.
- **Fixed section order, seeded layout.** Players need to be able to learn a course to get better.
- When you raise the speed, scale the course dimensions with it, and keep the lateral speed the same.

## 6. Automated tests
Expose a handle such as `window.__game = { G, step, kit }` and you can run thousands of steps without rendering.
```js
window.__freeze = true;                       // stop the render loop
for (let i = 0; i < 6000; i++) step(1/60);    // 100 seconds at once
```
Each game's `tools/bot.mjs` imitates the kind of steering a person would do, to check that the course can be finished and that letting go really does fail. Run it whenever you change numbers.
A bot passing doesn't mean it's easy for people — bots never hesitate. The final call is made by hand.

## 7. Finishing pieces
- Finish area: `makeFinish({ width, height, flags })` → place `arch`, `flags[]` and `line` where you want, then call `celebrate(x, y, z)`.
- Weather: `makeSnowfall(scene)`, `makeRain(scene)`, turned on with `set(1)`. Snow cover is `U.uSnowK.value = 1`.
- Page shell: the code is injected at `/*__CODE__*/` in `template.html`. Text and buttons are plain HTML/CSS.
- Language: add `import "../../../engine/i18n.js";` as the first line of `main.js`. On-screen text is written in Korean in the code; add each new phrase to the dictionary in `engine/i18n.js` as `[Korean, English, Japanese]`.
- Resolution scaling: copy `govern` from any of the other games as-is.
- Adding to the game menu: one card in `hub/index.html` and one name in `games` in `tools/site.mjs`.

## Common pitfalls
- The whole screen goes black → somewhere in a shader, `pow(negative, fraction)` or a divide by zero produced a bad value in even one pixel, and the bloom pass spread it across the screen. Clamp with `max(…, 0.0)` before `pow`.
- The whole sky disappears → a shared uniform name collided (for example `uSnow` is already the far-mountain snow colour). Give new uniforms unique names.
- Point particles look tiny on phones → the maximum point size differs per device. Build big smoke out of several small points.
