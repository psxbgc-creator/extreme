// 화면 글자 옮기기: 게임 코드는 한국어 그대로 두고, 화면에 올라가는 글자를 지켜보다가 영어·일본어로 바꿔 준다.
// 언어는 게임 고르기 화면에서 고른 것(localStorage "ext-lang"), 없으면 브라우저 언어(한국어·일본어, 그 밖은 영어).
// 항목: [한국어, 영어, 일본어]. 통째로 맞으면 그대로 바꾸고, 아니면 긴 조각부터 차례로 바꾼다.
const D = [
  // ── 공통
  ["소리 켬", "Sound on", "サウンド ON"],
  ["소리 끔", "Sound off", "サウンド OFF"],
  ["전체화면", "Fullscreen", "全画面"],
  ["전체화면 끄기", "Exit fullscreen", "全画面を終了"],
  ["‹ 게임 선택", "‹ Games", "‹ ゲーム選択"],
  ["게임 고르기", "Choose a game", "ゲームを選ぶ"],
  ["새 기록!", "New record!", "新記録!"],
  ["최고 기록", "Best", "ベスト"],
  ["최고 점수", "Best score", "ベストスコア"],
  ["최고 속도", "Top speed", "最高速度"],
  ["걸린 시간", "Time", "タイム"],
  ["달린 거리", "Distance", "走行距離"],
  ["내려온 거리", "Distance", "滑走距離"],
  ["날아온 거리", "Distance flown", "飛行距離"],
  ["거리", "Distance", "距離"],
  ["탭해서 출발", "Tap to start", "タップでスタート"],
  ["처음부터 다시", "Start over", "最初からやり直す"],
  ["완주!", "Finished!", "完走!"],
  ["도착!", "Arrived!", "ゴール!"],
  ["도착", "Finish", "ゴール"],
  ["출발", "Start", "スタート"],
  ["넘어졌다", "Wiped out", "転倒した"],
  ["뒤집혔다", "Capsized", "転覆した"],
  ["부딪혔다", "Crashed", "衝突した"],
  ["바위에 부딪혔다", "Hit a rock", "岩に衝突した"],
  ["나무에 부딪혔다", "Hit a tree", "木に衝突した"],
  ["끌기", "Drag", "ドラッグ"],
  ["방향", "Steer", "方向"],
  ["좌우 방향", "Steer left / right", "左右に操作"],
  ["점프", "Jump", "ジャンプ"],
  ["부스트", "Boost", "ブースト"],
  ["제동", "Brake", "ブレーキ"],
  ["브레이크", "Brake", "ブレーキ"],
  ["구간", "Section", "区間"],
  ["통과", "cleared", "通過"],
  ["비 오는 날", "Rainy day", "雨の日"],
  ["비 오는 날 ✓", "Rainy day ✓", "雨の日 ✓"],
  ["눈 오는 날", "Snowy day", "雪の日"],
  ["눈 오는 날 ✓", "Snowy day ✓", "雪の日 ✓"],
  ["초", "s", "秒"],
  ["번", "×", "回"],
  ["개", "", "個"],
  ["점", " pts", "点"],
  ["0번", "0×", "0回"],
  ["0개", "0", "0個"],
  ["0점", "0 pts", "0点"],
  ["점 ·", "pts ·", "点 ·"],
  // ── 능선 다운힐(자전거)
  [
    "능선 다운힐 — 산악 바이크 데모",
    "Ridge Downhill — Mountain Bike",
    "稜線ダウンヒル — マウンテンバイク",
  ],
  ["능선 다운힐", "Ridge Downhill", "稜線ダウンヒル"],
  [
    "한낮의 능선에서 출발해 밤이 내린 산 아래 호숫가 마을까지",
    "From a midday ridge down to a lakeside village at nightfall",
    "真昼の稜線から、夜の湖畔の村まで",
  ],
  [
    "← → 방향 · Space 점프(길게 눌렀다 떼기) · ↓ 브레이크 · T 시간대",
    "← → steer · Space jump (hold, then release) · ↓ brake · T time of day",
    "← → 方向 · Space ジャンプ(長押しして離す) · ↓ ブレーキ · T 時間帯",
  ],
  [
    "화면을 좌우로 끌어 방향 · 점프는 길게 눌렀다 떼면 높이 뜁니다",
    "Drag left / right to steer · hold Jump and release to jump higher",
    "左右にドラッグして操作 · ジャンプは長押しして離すと高く跳びます",
  ],
  ["km · 점프", "km · Jumps", "km · ジャンプ"],
  ["· 최단 완주", "· Best time", "· 最速タイム"],
  ["/15 · 최장 점프", "/15 · Longest jump", "/15 · 最長ジャンプ"],
  ["· 구간", "· Section", "· 区間"],
  ["최대 점프", "Longest jump", "最長ジャンプ"],
  ["통과한 구간", "Sections cleared", "通過した区間"],
  ["노을 무렵", "Sunset", "夕暮れ"],
  ["가파른 내리막", "Steep descent", "急な下り"],
  ["개울 점프", "Creek jump", "小川ジャンプ"],
  ["돌밭", "Rock garden", "ガレ場"],
  ["징검돌", "Stepping stones", "飛び石"],
  ["통나무길", "Log bridge", "丸太道"],
  [
    "마지막 구간 통과! 마을이 보인다",
    "Last section cleared! The village is in sight",
    "最終区間を通過! 村が見えてきた",
  ],
  ["물에 빠졌다", "Fell in the water", "水に落ちた"],
  ["쿵!", "Thud!", "ドン!"],
  ["풍덩!", "Splash!", "ドボン!"],
  // ── 설산 질주(보드·스키)
  [
    "설산 질주 — 스노보드",
    "Powder Rush — Snowboard",
    "雪山ラッシュ — スノーボード",
  ],
  ["설산 질주", "Powder Rush", "雪山ラッシュ"],
  [
    "기문 사이로 활강하고, 나무 숲을 빠져나와 큰 도약대를 날고, 산사태보다 먼저 내려간다",
    "Carve through the gates, slip through the trees, fly off the big kickers and outrun the avalanche",
    "旗門を抜け、林をすり抜け、大きなキッカーを飛び、雪崩より先に滑り降りる",
  ],
  ["보드", "Board", "ボード"],
  ["스키", "Ski", "スキー"],
  ["보드 ⇄ 스키", "Board ⇄ Ski", "ボード ⇄ スキー"],
  ["스키 ⇄ 보드", "Ski ⇄ Board", "スキー ⇄ ボード"],
  ["활강", "Downhill", "滑走"],
  ["급경사 활강", "Steep downhill", "急斜面"],
  ["나무 숲", "Tree run", "林間"],
  ["빽빽한 숲", "Dense trees", "深い林"],
  ["큰 점프", "Big jump", "ビッグジャンプ"],
  ["더 큰 점프", "Bigger jump", "さらにビッグジャンプ"],
  ["산사태", "Avalanche", "雪崩"],
  ["← 왼쪽으로! 산사태", "← Go left! Avalanche", "← 左へ! 雪崩"],
  ["산사태! 오른쪽으로 →", "Avalanche! Go right →", "雪崩! 右へ →"],
  ["눈에 묻혔다", "Buried in snow", "雪に埋もれた"],
  ["코스를 벗어났다", "Left the course", "コースを外れた"],
  ["기문 통과 +100", "Gate +100", "旗門通過 +100"],
  ["깔끔한 착지 +100", "Clean landing +100", "きれいな着地 +100"],
  ["타이밍 좋다!", "Nice timing!", "ナイスタイミング!"],
  ["비틀!", "Wobble!", "グラッ!"],
  ["· 스침", "· Near miss", "· ニアミス"],
  ["번 · 기문", "× · Gates", "回 · 旗門"],
  ["묘기 · 기문", "Tricks · Gates", "トリック · 旗門"],
  ["다시 타기", "Ride again", "もう一度滑る"],
  ["웅크리기", "Tuck", "クローチング"],
  ["가속", "speed up", "加速"],
  [
    "← → 로 회전 — 판을 똑바로 맞춰 착지",
    "← → to spin — land with the board straight",
    "← → で回転 — 板をまっすぐにして着地",
  ],
  [
    "누르는 동안 가속 — 대신 덜 꺾인다",
    "Hold to speed up — but you turn less",
    "押している間は加速 — そのかわり曲がりにくい",
  ],
  [
    "웅크려 가속 — 대신 덜 꺾인다",
    "Tuck to speed up — but you turn less",
    "クローチングで加速 — そのかわり曲がりにくい",
  ],
  [
    "도약대 끝에서 누르면 더 높이",
    "Press at the lip to go higher",
    "キッカーの先で押すとより高く",
  ],
  [
    "점프 — 도약대 끝에서 누르면 더 높이",
    "Jump — press at the lip to go higher",
    "ジャンプ — キッカーの先で押すとより高く",
  ],
  ["방향 (공중에서는 회전)", "Steer (spin in the air)", "方向 (空中では回転)"],
  [
    "좌우 방향 (공중에서는 회전)",
    "Steer left / right (spin in the air)",
    "左右に操作 (空中では回転)",
  ],
  // ── 진흙 질주(버기)
  [
    "진흙 질주 — 오프로드 버기",
    "Mud Rush — Off-road Buggy",
    "マッドラッシュ — オフロードバギー",
  ],
  ["진흙 질주", "Mud Rush", "マッドラッシュ"],
  [
    "진흙을 튀기며 늪을 가르고, 바위를 타 넘고, 절벽 능선을 달린다 — 뒤집히거나 떨어지면 끝",
    "Blast through the bog, climb over rocks and race the cliff ridge — flip or fall and it's over",
    "泥をはね上げて沼を突っ切り、岩を乗り越え、崖の稜線を走る — 転覆か転落で終了",
  ],
  ["들판 길", "Open trail", "野道"],
  ["진흙 늪", "Mud bog", "泥沼"],
  ["바위 밭", "Rock field", "岩場"],
  ["절벽 능선", "Cliff ridge", "崖の稜線"],
  ["둔덕 점프", "Whoops", "こぶジャンプ"],
  ["깊은 진창", "Deep mire", "深いぬかるみ"],
  ["벼랑길", "Cliff road", "崖道"],
  ["자갈 내리막", "Gravel descent", "砂利の下り"],
  ["— 부스트로 뚫어라", "— boost through it", "— ブーストで突破しろ"],
  [
    "끊긴 길 — 부스트로 뛰어넘어라!",
    "Broken road — boost and jump it!",
    "道が途切れている — ブーストで飛び越えろ!",
  ],
  ["끊긴 길에 떨어졌다", "Fell into the gap", "途切れた道に落ちた"],
  [
    "끊긴 길을 못 넘었다",
    "Didn't clear the gap",
    "途切れた道を越えられなかった",
  ],
  ["낭떠러지로 떨어졌다", "Fell off the cliff", "崖から落ちた"],
  ["길을 벗어났다", "Left the road", "道を外れた"],
  [
    "바위에 부딪혀 넘어졌다",
    "Hit a rock and rolled over",
    "岩にぶつかって横転した",
  ],
  ["벼랑에 처박혔다", "Slammed into the cliff", "崖に突っ込んだ"],
  ["차가 뒤집혔다", "Rolled over", "横転した"],
  ["버텼다! +", "Saved it! +", "こらえた! +"],
  ["(부스트 ×2)", "(boost ×2)", "(ブースト ×2)"],
  ["· 비", "· Rain", "· 雨"],
  ["번 · 최장", "× · longest", "回 · 最長"],
  ["초 +", "s +", "秒 +"],
  ["다시 달리기", "Drive again", "もう一度走る"],
  [
    "달린 만큼 점수 · 점프 2배 — 대신 잘 뒤집힌다",
    "Points for distance · double jump score — but you flip easily",
    "走った分だけ得点 · ジャンプ2倍 — そのかわり横転しやすい",
  ],
  [
    "부스트: 달린 만큼 점수 · 점프 2배 — 대신 잘 뒤집힌다",
    "Boost: points for distance · double jump score — but you flip easily",
    "ブースト: 走った分だけ得点 · ジャンプ2倍 — そのかわり横転しやすい",
  ],
  [
    "큰 바위·낭떠러지 앞에서",
    "Before big rocks and cliffs",
    "大きな岩や崖の手前で",
  ],
  // ── 급류 카약
  ["급류 카약", "Whitewater Kayak", "急流カヤック"],
  [
    "숲 골짜기의 강을 타고 호숫가 마을까지 — 뒤집히면 처음부터",
    "Ride the forest river down to the lakeside village — capsize and you start over",
    "森の谷の川を下って湖畔の村まで — 転覆したら最初から",
  ],
  ["여울", "Rapids", "早瀬"],
  ["바위 여울", "Rocky rapids", "岩の早瀬"],
  ["협곡 급류", "Gorge rapids", "峡谷の急流"],
  ["폭포", "Waterfall", "滝"],
  ["소용돌이", "Whirlpool", "渦"],
  ["낙차", "Drop", "落差"],
  ["m · 낙차", "m · Drops", "m · 落差"],
  ["/10 · 낙차", "/10 · Drops", "/10 · 落差"],
  ["km/h · 구간", "km/h · Section", "km/h · 区間"],
  ["· 완주", "· Finished", "· 完走"],
  ["최대 낙차", "Biggest drop", "最大落差"],
  ["바위에 긁힘", "Rock scrapes", "岩にこすった回数"],
  [
    "— 끝에서 힘껏 젓기!",
    "— paddle hard at the edge!",
    "— 端で力いっぱい漕げ!",
  ],
  [
    "— 물마루는 힘껏 저어 뚫기",
    "— paddle hard through the wave",
    "— 波は力いっぱい漕いで突破",
  ],
  [
    "— 힘껏 저어 벗어나자",
    "— paddle hard to break free",
    "— 力いっぱい漕いで抜け出そう",
  ],
  [
    "← → 방향 — Space 로 힘껏 젓기",
    "← → steer — Space to paddle hard",
    "← → 方向 — Space で力いっぱい漕ぐ",
  ],
  [
    "끌어서 방향 — 누를 때마다 한 번 힘껏 젓는다",
    "Drag to steer — each tap is one hard stroke",
    "ドラッグで方向 — タップするたびに力いっぱい一漕ぎ",
  ],
  ["뚫었다!", "Punched through!", "突破!"],
  ["마을에 닿았다!", "Reached the village!", "村に着いた!"],
  [
    "물마루에 먹혔다! — 들어갈 때 힘껏 젓기",
    "Swallowed by the wave! — paddle hard going in",
    "波にのまれた! — 入るときに力いっぱい漕ぐ",
  ],
  [
    "바위는 옆으로 비켜 가자. 정면으로 받으면 뒤집힌다",
    "Slip past rocks to the side. Hit one head-on and you capsize",
    "岩は横によけよう。正面からぶつかると転覆する",
  ],
  ["바위에 긁혔다!", "Scraped a rock!", "岩にこすった!"],
  ["벽에 튕겼다!", "Bounced off the wall!", "壁にはじかれた!"],
  ["붕!", "Whoosh!", "フワッ!"],
  [
    "셋 — 떨어질 때마다 힘껏 젓기!",
    "three — paddle hard on every drop!",
    "3連 — 落ちるたびに力いっぱい漕げ!",
  ],
  ["소용돌이에 빨려 들어갔다", "Sucked into the whirlpool", "渦に吸い込まれた"],
  ["폭포에 처박혔다", "Buried at the waterfall", "滝つぼに突っ込んだ"],
  ["한 번 더 내려가기", "Go again", "もう一度下る"],
  [
    "끝에서 힘껏 저어 붕 뜨기",
    "Paddle hard at the edge to launch",
    "端で力いっぱい漕いで飛び出す",
  ],
  ["누를 때마다", "Each tap", "タップするたびに"],
  ["방향 잡기", "Steer", "方向を決める"],
  ["좌우로 방향 잡기", "Steer left / right", "左右に方向を決める"],
  [
    "한 번 힘껏 젓기 (가속)",
    "One hard stroke (speed up)",
    "力いっぱい一漕ぎ (加速)",
  ],
  [
    "힘껏 저어 벗어나기",
    "Paddle hard to break free",
    "力いっぱい漕いで抜け出す",
  ],
  // ── 새벽 활강(윙슈트)
  [
    "새벽 활강 — 윙슈트",
    "Dawn Glide — Wingsuit",
    "夜明けの滑空 — ウイングスーツ",
  ],
  ["새벽 활강", "Dawn Glide", "夜明けの滑空"],
  [
    "동트는 산꼭대기에서 뛰어내려, 땅에 아슬아슬하게 붙어 날수록 점수가 오른다",
    "Leap from the summit at daybreak — the closer you skim the ground, the more you score",
    "夜明けの山頂から飛び降り、地面すれすれを飛ぶほどスコアが上がる",
  ],
  ["밤 비행", "Night flight", "夜間飛行"],
  ["밤 비행 ✓", "Night flight ✓", "夜間飛行 ✓"],
  ["집중", "Focus", "集中"],
  ["스침", "Near misses", "ニアミス"],
  ["착지 점수", "Landing score", "着地スコア"],
  ["탭해서 뛰어내리기", "Tap to jump", "タップで飛び降りる"],
  ["다시 뛰어내리기", "Jump again", "もう一度飛ぶ"],
  [
    "너무 높다 — 내리누르는 바람",
    "Too high — downdraft",
    "高すぎる — 下降気流",
  ],
  [
    "스릴 — 가까이 붙어 날면 찬다",
    "Thrill — fills as you fly close",
    "スリル — すれすれを飛ぶとたまる",
  ],
  ["km/h · 땅까지", "km/h · To ground", "km/h · 地面まで"],
  ["m · 구간", "m · Section", "m · 区間"],
  [
    "← ← / → → 로 배럴 롤 회피",
    "← ← / → → to barrel-roll dodge",
    "← ← / → → でバレルロール回避",
  ],
  [
    "좌우를 두 번 탭하면 배럴 롤 회피",
    "Double-tap left / right to barrel-roll dodge",
    "左右をダブルタップでバレルロール回避",
  ],
  [
    "끌어서 조종 — 땅 가까이 붙을수록 점수",
    "Drag to fly — score more the closer to the ground",
    "ドラッグで操縦 — 地面に近いほど高得点",
  ],
  [
    "방향키로 조종 — 땅 가까이 붙을수록 점수",
    "Arrow keys to fly — score more the closer to the ground",
    "矢印キーで操縦 — 地面に近いほど高得点",
  ],
  [
    "스릴이 차면 Space 부스트 · Shift 집중",
    "When Thrill is full: Space boost · Shift focus",
    "スリルがたまったら Space ブースト · Shift 集中",
  ],
  [
    "스릴이 차면 부스트 · 집중",
    "When Thrill is full: boost · focus",
    "スリルがたまったら ブースト · 集中",
  ],
  ["고개", "Mountain pass", "峠"],
  ["급경사", "Steep slope", "急斜面"],
  ["협곡", "Canyon", "峡谷"],
  ["바위 문", "Rock arch", "岩の門"],
  ["바위기둥 숲", "Spire forest", "岩柱の森"],
  [
    "빽빽한 기둥 숲 — 틈을 잘 골라야 한다",
    "Dense spires — pick your gap carefully",
    "密集した岩柱 — すき間をよく選べ",
  ],
  [
    "낙하산! 문 앞에 내려앉자",
    "Parachute! Land in front of the gate",
    "パラシュート! ゲートの前に降りよう",
  ],
  ["땅에 부딪혔다", "Hit the ground", "地面に衝突した"],
  ["문 통과! +", "Through the arch! +", "門を通過! +"],
  ["통과 +", "cleared +", "通過 +"],
  ["부스트!", "Boost!", "ブースト!"],
  ["스침! +", "Near miss! +", "ニアミス! +"],
  ["회전 스침! +", "Rolling near miss! +", "回転ニアミス! +"],
  ["정확한 착지!", "Perfect landing!", "ぴたり着地!"],
  ["착지 성공!", "Landed!", "着地成功!"],
  ["착지!", "Touchdown!", "着地!"],
  ["호수에 착수!", "Splashdown in the lake!", "湖に着水!"],
  [
    "그쪽으로 배럴 롤 회피",
    "Barrel-roll dodge that way",
    "その方向にバレルロール回避",
  ],
  ["방향 · 띄우기 · 급강하", "Steer · climb · dive", "方向 · 上昇 · 急降下"],
  ["배럴 롤 회피", "Barrel-roll dodge", "バレルロール回避"],
  ["부스트 / 집중", "Boost / Focus", "ブースト / 集中"],
  [
    "부스트 / 집중(슬로모션)",
    "Boost / Focus (slow motion)",
    "ブースト / 集中(スローモーション)",
  ],
  [
    "스릴 게이지를 써서 가속 / 슬로모션",
    "Spend Thrill to speed up / slow time",
    "スリルゲージを使って加速 / スローモーション",
  ],
  ["좌우 두 번 탭", "Double-tap left / right", "左右をダブルタップ"],
  [
    "좌우 방향 · 위로 띄우기 · 아래로 급강하",
    "Steer left / right · up to climb · down to dive",
    "左右に操作 · 上で上昇 · 下で急降下",
  ],
  // ── 구름 위 질주
  ["구름 위 질주 — 옥상 자전거", "Above the Clouds — Rooftop Ride", "雲上ライド — 屋上自転車"],
  ["구름 위 질주", "Above the Clouds", "雲上ライド"],
  ["다시 출발", "Ride again", "もう一度走る"],
  ["노을 진 구름 바다 위, 고층 건물 옥상을 자전거로 내달리며 건물에서 건물로 뛰어 건넌다", "Race across skyscraper rooftops above a sunset sea of clouds, leaping from building to building", "夕焼けの雲海の上、高層ビルの屋上を自転車で駆け抜け、ビルからビルへ飛び移る"],
  ["옥상 끝 난간 앞에서 — 길게 누르면 더 멀리", "Before the railing at the roof's end — hold to fly farther", "屋上の端の手すりの手前で — 長押しでもっと遠くへ"],
  ["점프 — 옥상 끝 난간 앞에서, 길게 누르면 더 멀리", "Jump — before the railing at the roof's end, hold to fly farther", "ジャンプ — 屋上の端の手すりの手前で、長押しでもっと遠くへ"],
  ["좁은 옥상에서", "On narrow rooftops", "狭い屋上で"],
  ["길게 = 멀리", "hold = farther", "長押し=遠く"],
  ["난간 앞에서 점프!", "Jump before the railing!", "手すりの前でジャンプ!"],
  ["난간에 걸렸다", "Caught the railing", "手すりに引っかかった"],
  ["높고 낮은 옥상", "Ups and downs", "高い屋上と低い屋上"],
  ["먼 틈", "Wide gaps", "遠い隙間"],
  ["연속 점프", "Chain jumps", "連続ジャンプ"],
  ["배경: 일반", "Look: Normal", "背景: 通常"],
  ["옥상 자전거", "Rooftop bike", "屋上自転車"],
  ["노을 진 구름 바다 위 옥상을 내달리며 건물에서 건물로 뛰어 건넌다 — 떨어지면 끝", "Race over rooftops above a sunset sea of clouds, leaping building to building — don't fall", "夕焼けの雲海の上、屋上を駆け抜けビルからビルへ飛び移る — 落ちたら終わり"],
  ["배경: 강조", "Look: Vivid", "背景: 強調"],
  ["X의", "Made after watching", "X の"],
  ["님의 영상을 보고 만들었습니다", "'s video on X", "さんの動画を見て作りました"],
  ["도약대", "Kickers", "ジャンプ台"],
  ["엇갈린 옥상", "Staggered roofs", "ずれた屋上"],
  ["장애물 옥상", "Obstacle roof", "障害物の屋上"],
  ["마지막 질주", "Final sprint", "ラストスパート"],
  [
    "구름 바다 위로 솟은 옥상을 자전거로 달린다 — 도약대에서 뛰어 건물 사이를 건너고, 떨어지면 끝",
    "Ride across rooftops rising above a sea of clouds — jump the gaps between buildings, and don't fall",
    "雲海の上にそびえる屋上を自転車で走る — ジャンプ台からビルの間を飛び越え、落ちたら終わり",
  ],
  ["길게 눌렀다 떼면 높이 — 도약대 끝에서", "Hold and release to jump higher — at the end of the ramp", "長押しして離すと高く — ジャンプ台の先で"],
  ["점프 — 길게 눌렀다 떼면 높이, 도약대 끝에서", "Jump — hold and release to go higher, at the end of the ramp", "ジャンプ — 長押しして離すと高く、ジャンプ台の先で"],
  ["좁은 옥상과 틈 앞에서", "On narrow roofs and before gaps", "狭い屋上と隙間の手前で"],
  ["좌우 방향", "Steer left and right", "左右に方向"],
  ["끌기", "Drag", "ドラッグ"],
  ["눌렀다 떼기", "hold & release", "長押し→離す"],
  ["건넌 건물", "Buildings crossed", "渡ったビル"],
  ["출발 옥상", "Starting roof", "スタートの屋上"],
  ["첫 옥상", "First rooftop", "最初の屋上"],
  ["옥상 건너기", "Roof hopping", "屋上渡り"],
  ["좁은 옥상", "Narrow rooftops", "狭い屋上"],
  ["큰 틈 점프", "Big gap jumps", "大きな隙間ジャンプ"],
  ["외줄 옥상", "Tightrope roofs", "綱渡りの屋上"],
  ["마지막 옥상", "Final rooftop", "最後の屋上"],
  ["결승 옥상", "Finish rooftop", "ゴールの屋上"],
  ["난간에 부딪혔다", "Hit the railing", "手すりに衝突した"],
  ["벽에 부딪혔다", "Hit the wall", "壁に衝突した"],
  ["세게 떨어져 넘어졌다", "Landed too hard", "強く着地して転倒した"],
  ["떨어졌다", "Fell", "落ちた"],
  ["번 · 최장 ", "× · longest ", "回 · 最長 "],
  ["채", " buildings", "棟"],
];

function pick() {
  let l = "";
  try {
    l = localStorage.getItem("ext-lang") || "";
  } catch (e) {}
  if (l !== "ko" && l !== "ja" && l !== "en") {
    const n = (navigator.language || "en").toLowerCase();
    l = n.startsWith("ko") ? "ko" : n.startsWith("ja") ? "ja" : "en";
  }
  return l;
}
export const LANG = pick();

if (LANG !== "ko" && typeof document !== "undefined") {
  const col = LANG === "ja" ? 2 : 1,
    HAN = /[가-힣]/,
    exact = new Map(D.map((d) => [d[0], d[col]])),
    parts = D.map((d) => [d[0], d[col]]).sort(
      (a, b) => b[0].length - a[0].length,
    ),
    cache = new Map();
  const tr = (text) => {
    if (!HAN.test(text)) return text;
    let out = cache.get(text);
    if (out !== undefined) return out;
    const core = text.trim(),
      lead = text.slice(0, text.indexOf(core)),
      tail = text.slice(lead.length + core.length);
    let r = exact.get(core);
    if (r === undefined) {
      r = core;
      for (const [k, v] of parts) {
        if (r.includes(k)) r = r.split(k).join(v);
        if (!HAN.test(r)) break;
      }
    }
    out = lead + r + tail;
    if (cache.size > 4000) cache.clear();
    cache.set(text, out);
    return out;
  };
  const fix = (n) => {
    if (n.nodeType === 3) {
      const v = n.nodeValue;
      if (HAN.test(v)) {
        const t = tr(v);
        if (t !== v) n.nodeValue = t;
      }
    } else if (
      n.nodeType === 1 &&
      n.tagName !== "SCRIPT" &&
      n.tagName !== "STYLE"
    ) {
      for (let c = n.firstChild; c; c = c.nextSibling) fix(c);
    }
  };
  const go = () => {
    document.documentElement.lang = LANG;
    fix(document.documentElement);
    new MutationObserver((list) => {
      for (const m of list) {
        if (m.type === "characterData") fix(m.target);
        else for (const n of m.addedNodes) fix(n);
      }
    }).observe(document.documentElement, {
      childList: true,
      characterData: true,
      subtree: true,
    });
  };
  go();
}
