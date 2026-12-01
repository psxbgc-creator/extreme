# Code from other projects

## Cold Smoke

`engine/sdf.js` (the distance-function primitives and the surface-nets algorithm that turns them into meshes) is based on Cold Smoke's `src/06_sdfmesh.js`. In addition, one line of noise function (`games/bike/src/path.js`) and one line of two-bone joint math (`joint` in `engine/body.js`, and `games/bike/src/bike.js`) are the same.

The overall idea of this project (downhill games made from code alone, without image or model files) also started from Cold Smoke.

```
MIT License

Copyright (c) 2026 Huisky

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## three.js

Rendering uses three.js (MIT, https://threejs.org). It is bundled into each game's HTML at build time.
