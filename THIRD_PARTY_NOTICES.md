# 다른 사람의 코드에서 온 부분

## Cold Smoke

`engine/sdf.js` (거리 함수 기본 도형과, 그것을 메시로 바꾸는 표면 그물 알고리즘)는 Cold Smoke 의 `src/06_sdfmesh.js` 를 바탕으로 한다. 그 밖에 잡음 함수 한 줄(`games/bike/src/path.js`)과 두 마디 관절 계산식 한 줄(`engine/body.js` 의 `joint`, `games/bike/src/bike.js`)이 같다.

이 프로젝트의 전체 구상(그림·모델 파일 없이 코드만으로 만드는 내리막 게임)도 Cold Smoke 에서 출발했다.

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

렌더링에 three.js (MIT, https://threejs.org) 를 쓴다. 빌드하면 게임 HTML 안에 함께 묶인다.
