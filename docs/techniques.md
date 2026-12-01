# Techniques used

Common techniques rewritten as formulas, without image files or extra render passes — with where each one lives.

## Scenery (`engine/scenery.js`)
| What | How |
|---|---|
| Sky | A blend of zenith and horizon colours with a glow around the sun. Clouds are noise; three layers of distant mountains are ridge noise |
| Fog | The three.js fog chunk is replaced so the fog colour is the sky colour in that direction. Distant things melt into the sky |
| Time of day | Numeric presets blended slowly by progress (`drive`) |
| Starry night | Three layers of stars from a grid hash (each with its own colour temperature and twinkle), the Milky Way as a great-circle band × noise, shooting stars from a time hash |
| Post-processing | Bloom → a finishing shader (speed blur, light rays, lens flare ring, vignette, lens water drops, fisheye lens) |
| Snow cover | Mix in snow colour the more a surface faces up. Added once in `lit()` so it applies to every material |

## Shapes
| What | Where | How |
|---|---|---|
| People and vehicles | `engine/sdf.js` | A distance function (spheres, capsules and ellipsoids blended smoothly) is turned into triangles once on a grid |
| Trees | `engine/props.js`, `materials.js` | Serrated branch shapes are cut out of flat cards in the fragment shader. They sway in the wind and glow when backlit |
| Flags and banners | `engine/finish.js` | Vertex shader: fixed at the tied edge, larger toward the free end, three waves at different speeds, normals recomputed |
| Parachute | `games/wing/src/flyer.js` | Inflated cells stacked by formula, with 40 lines drawn as segments |

## People (`engine/body.js`)
All the games share one body. Each game only supplies the bone end points.

| What | How |
|---|---|
| One-piece body | The whole body is sculpted as one distance function in a standing pose with arms out at 40° and legs slightly apart. Arms, legs and torso read as one continuous suit |
| 22 bones | Pelvis, chest, thighs, shins, upper arms, forearms, hands and fingers. Bones don't hang off each other; each is placed independently (`body.set(index, start, end, backDir)`) |
| Weights | Each vertex blends the two nearest bones, chosen by "distance ÷ thickness" |
| Middle bones | Knees, elbows, hips and shoulders get an extra bone with the halfway rotation of its two neighbours (`body.mids()`). This keeps joints from collapsing flat when they bend |
| Thickness | Bones are never stretched or squashed to fit (that makes limbs look thicker or thinner depending on the angle). Thickness is set when the body is sculpted |
| Hands | Finger bones follow the palm bone and curl by a `grip` value. They actually hold the handlebars, paddle and steering wheel |
| Head | Helmet + goggles + face mask (no face is modelled). Sculpted separately and placed on the neck |
| Outfit | `outfit` picks colours, backpack, hood and life vest. Each `key` is sculpted only once. Cloth weave up close; gloves and boots look like leather |
| Two-bone joints | Given shoulder→hand or hip→foot and a bend direction, the elbow or knee position falls out (`joint`) |

What we learned about poses: leaning into turns, crouching in the air, and sinking then rising on landing do most of the work of making a figure feel alive. For the board, fix the feet to the board first and then get the centre of mass over the board.

## Vehicle motion
| What | Where | How |
|---|---|---|
| Four-wheel springs | `drive` in `games/buggy/src/main.js` | Each wheel reads the ground height and pushes back by how far it's compressed. The body integrates vertical motion, pitch and roll separately. Each frame is split into three sub-steps |
| Rollover | Same place | Tyre side grip × centre-of-mass height is added to roll. Sharp turns or side slopes tip the car over |
| Saving a rollover | Same place | Steer newly the other way within 0.75 s of tipping and a righting force kicks in. A direction already held beforehand doesn't count |
| Crawlable rocks | `games/buggy/src/course.js` | Rocks are added into the height function. The rock meshes on screen are built from the same function |
| Mud and puddles | Same place | Noise makes patches that both physics (grip, top speed) and rendering (colour, sheen) read |
| Collisions | Each game's `main.js` | Push out of the surface by the overlap and reflect the inward velocity. When knocked over, fall away from the obstacle |
| Broken-road gap | Buggy | The kicker angle and gap width are tuned so boost speed clears it and normal speed doesn't |
| Parachute | `games/wing/src/main.js` | Height ÷ glide slope = reach. Deploy when the reach equals the distance to the finish gate |
| Air camera | `games/board/src/main.js` | On big jumps, slow time and orbit the camera once around the rider |
| Dolly zoom + fisheye | `setLens` in `engine/scenery.js` | Widen the field of view by the same ratio the camera is pulled toward the subject. The camera only moves along the subject–camera line, so the subject stays put on screen. The finishing shader then bulges the centre around the subject. The game's own camera values are left alone; they're changed only while drawing and then restored. Removed from the buggy because losing boost on jumps made it dizzying |
| Avalanche | `games/board` | Physics reads a single front line sweeping in from the side; rendering places hundreds of snow chunks and snow mist along it |

## Water (`games/kayak/src/river.js`)
| Common technique | How it's done here |
|---|---|
| Flow maps | "Time travelled along the river" is stored per vertex and the pattern flows with it. It follows bends and stretches where the water is fast |
| Planar reflection | If the reflected view ray is lower than the angle to the treetops on the bank, show forest colour; otherwise sky |
| Depth-based colour and refraction | The river cross-section is a formula, so depth is known directly. The gravel bed is offset by the normal for refraction, and red is absorbed first with depth |
| Foam around objects | Rock and wave positions are known, so foam strength is baked into the vertices |
| Wave normals | The same wave formula as the vertices, differentiated in the fragment shader |
| Impact ripples | Only the position and age of the last 4 impacts are passed; expanding rings are computed by formula |
| Raindrop marks | Rings whose centre and timing come from a per-cell hash, in two layers of different sizes |

The shader and the physics use the same wave height formula (`waveH`). The boat follows the surface on a spring with a slight lag, so it punches through waves and sinks then bobs up after a drop.

## Particles
| What | Where | How |
|---|---|---|
| Snowfall and rain | `engine/weather.js` | Only seeds are scattered in a box around the camera; the vertex shader drops them over time (wrapped with mod). Zero CPU updates |
| Confetti | `engine/finish.js` | Only the burst time is passed; the shader computes the arc and flutter |
| Spray and dust | Each game's `main.js` | A ring buffer updated on the CPU with gravity and drag |
| Soft puffs | Board and buggy `main.js` | Each point is drawn as a puff with a ragged edge. Colour, density and weight are per particle (dust is light and faint, muddy water heavy and dark) |
| Stretched drops | Buggy `main.js` | A single quad is stretched on screen along its direction of travel by its speed. Round head, thin tail, broken in places. It gets rid of the "spraying round dots" look |
| Screen splats | Buggy `main.js`, `template.html` | SVG draws a central blob + radiating drops + fine specks + running drips, merged into one shape by a blur → threshold filter. At most 4 on screen |
| Tyre and board tracks | Board and buggy | The path travelled is joined into a ribbon, broken while airborne |
| Wet ground | Buggy `course.js` | Puddle strength is baked into the vertices; only in rain mode do darkening, sky reflection and raindrop ripples switch on |

## Other systems
| What | Where | How |
|---|---|---|
| Language | `engine/i18n.js` | The game code keeps its Korean text. Text appearing on screen is watched (MutationObserver) and looked up in a dictionary — exact matches first, otherwise the longest fragments in order |
| Resolution scaling | `govern` in each game | When the 1.5 s average exceeds 27 ms twice in a row, drop to 85% → 72% → 60% of the starting resolution. Hitches aren't counted |
| Sound | Each game's `main.js` | Two sawtooth oscillators for the engine; filtered noise for wind, gravel, mud and rain. No files |

## What we learned about game design
- If nothing flies off behind you, it feels empty. Dirt, snow and water need to keep spraying from the wheels and board for speed to register.
- Nobody presses a button that only adds risk. Boost gets used once it's both necessary somewhere (the broken road, deep mud) and rewarded by how much you use it.
- Letting the car's tilt itself be the signal works better than flashing "do this now!" on screen.
- For anything that lowers quality when the game slows down, check per device pixel ratio that "lowering" really lowers (on a ratio-1 screen we once "lowered" it to 1.2×).
- The gap between "steering assist" and "plays itself" is narrow. Each time you add assist, measure how far it gets with hands off.
- A gentle push back at the edge feels fairer than instant death past a line.
- If something is tuned automatically (for example speed on the stepping stones), block the inputs that would break it (braking) in that section.
- A bot passing doesn't mean it's easy for people.
- Hiding an obstacle behind something (a rock behind a tall wave) becomes a skill: spotting it from far away.
