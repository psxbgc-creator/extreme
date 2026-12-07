# extreme — extreme sports games made from code alone

English · [한국어](README.ko.md)

Six extreme sports games built with three.js, plus the shared engine they run on.
There are no image, 3D model or sound files. The sky, terrain, trees, people, vehicles, water, mud, flags, snow, rain and every sound are generated in code, and each game ships as a single HTML file (about 650 KB, about 180 KB compressed over the wire).

Play: https://extreme.neonprecinct.com

| Game | Folder | In one line |
|---|---|---|
| Powder Rush | `games/board` | Snowboard or ski. Gate slalom, tree runs, big kickers (the camera orbits you in mid-air), and an avalanche sweeping in from the side |
| Whitewater Kayak | `games/kayak` | Rapids, waterfalls and whirlpools down to a lakeside village |
| Dawn Glide | `games/wing` | Wingsuit flying just above the ground, then a parachute landing in front of the finish gate |
| Mud Rush | `games/buggy` | Off-road buggy. Mud bogs, rocks to crawl over, a cliff ridge, a broken-road jump. Flip or fall and it's over. Rainy-day mode |
| Ridge Downhill | `games/bike` | Mountain bike down a ridge, jumping creeks and crossing log bridges and stepping stones |
| Above the Clouds | `games/roof` | Road bike across skyscraper rooftops above a sunset sea of clouds. Jump the railing at each roof's end, chain jumps over small buildings, weave through obstacle roofs, fly off wooden kickers (with drone-style camera shots). Normal / Vivid look toggle |
| Sled | `games/starter` | The smallest example. Copy it to start a new game |

The game menu (`hub/`) lets you pick Korean, English or Japanese, and the choice carries into all six games. On first visit it follows the browser language (English unless the browser is Korean or Japanese).

## Why
Making even a small 3D game usually starts with learning an engine, making or buying models, and importing and fitting them.
This skips all of that. You need an editor and a browser, and every change shows up immediately. It also works well with AI: "make this section harder" or "make the mud splash more realistically" are easy to ask for, because everything is text.

## What's inside
**People** — all the games share one body (`engine/body.js`). A single body sculpted from distance functions is skinned with 22 bones; each game only supplies the pose. A helmet with goggles and a face mask, fingers that grip, cloth folds and weave.
- Snowboard/ski: duck stance (front foot 15°, back foot 9°), leaning into turns, tucking, grabbing the board in the air
- Bike: hands on the grips, inside knee opening in turns, crouching in the air
- Kayak: life vest, hands on the paddle, torso rotating with each stroke
- Buggy: seated, turning the wheel, leaning with the load, bouncing on impacts
- Wingsuit is the exception: wings and body are one sculpted piece

**Vehicle motion**
- The buggy has four independent spring wheels that each read the ground. Put one wheel on a rock and the car tilts; go fast and it leaves the ground; corner too hard and it rolls. Steer sharply the other way at the moment it tips and you can save it.
- Crawlable rocks are part of the height function, so what you see is exactly what you drive on.
- Hitting a tree or rock pushes you back outside its surface and knocks you over, instead of sinking into it.

**Things that fly**
- Dust, snow spray and water spray: soft, ragged puffs
- Mud and clods: drops that stretch along their direction of travel, with broken tails
- Mud and muddy-water splats on the screen, and raindrops that bead and run down (HTML/SVG)
- Tire tracks, board tracks, landing impacts, and the avalanche (hundreds of snow chunks plus snow mist)

**Camera** — on big snowboard jumps time slows and the camera circles the rider. Tucking on the board, and boosting or diving in the wingsuit, trigger a dolly zoom: the rider stays the same size while the surroundings stretch wide and the edges bow like a fisheye lens.

**Weather and time of day** — runs move from day to sunset to night. Snow and rain modes. In the buggy's rain mode the ground darkens, puddles reflect the sky with raindrop ripples, and the car really does slide more.

**Also** — all sound is synthesized (engine, wind, water, gravel, mud, rain). Slow devices step the resolution down automatically. Touch drag and buttons on phones, keyboard on desktop.

## Getting started
```
npm install
npm run build              # build every game in games/
node tools/build.mjs buggy # just one
```
Open the resulting `games/<name>/dist/index.html` in a browser. No server needed.

```
npm run site               # gather the menu + six games into site/ → upload it to any static host
```

## Layout
```
engine/        the shared engine
  scenery.js     sky, sun, fog, shadows, post-processing, time-of-day and weather presets, lit() for all materials, setLens() dolly zoom
  sdf.js         sculpt shapes with distance functions and turn them into meshes (people, vehicles)
  body.js        the shared human body: sculpt → skin → pose, plus the helmet head
  props.js       tree, rock and grass shapes
  materials.js   tree and rock materials
  extras.js      water, logs, signs, lanterns
  finish.js      finish area: waving flags, finish banner, confetti
  weather.js     snowfall, rain
  i18n.js        translate on-screen text into the chosen language (English and Japanese dictionaries)
games/<name>/
  src/main.js    gameplay: controls, physics, camera, on-screen text, sound
  src/...        the course (terrain, sections, obstacles) and the vehicle
  template.html  the page shell; the built code is injected here
  tools/         automated test bots and screenshot scripts
hub/           the game menu (language picker)
tools/         build.mjs (bundle), site.mjs (deploy bundle)
docs/          how to make a new game, notes on the techniques used
```

## Further reading
- [Making a new game](docs/new-game.md)
- [Techniques used](docs/techniques.md)

## Test URL parameters
`?start` start immediately · `?s=560` start at that distance (buggy, board) · `?sec=3&back=-30` start 30 m into section 3 (bike, kayak, wingsuit) · `?seed=7` fixed layout · `?wx=1` weather mode · `?auto` autopilot (wingsuit, kayak) · `?noadapt` disable automatic quality scaling

## Good to know
- Speed and feel on phones vary by device. The games lower their resolution when they run slow (`govern`), but this hasn't been verified across many devices.
- The bike, kayak and wingsuit course files still carry their own tree and rock materials (merging them into `engine/materials.js` is still to do).
- The test bots point at the playwright and Chrome paths of the original environment (`/opt/npm-tools`, `/usr/bin/google-chrome`). Adjust them for your setup.
- Shader (GLSL) strings have long lines. The JavaScript is formatted; the shader strings are left as written.

## Origins
*Above the Clouds* was made after watching a video by [@hi_personality](https://x.com/hi_personality) on X.

The idea and `engine/sdf.js` started from [Cold Smoke](https://github.com/huiskylabs/cold-smoke) (MIT). See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for details.
The same author also publishes code-only-game-kit, a general toolkit for making games from code alone. This repository narrows that down to extreme sports games in three.js (WebGL) and shows each game taken all the way to finished.

## License

MIT — see [LICENSE](LICENSE). Code taken from other projects is listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
