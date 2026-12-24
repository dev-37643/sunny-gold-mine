# agent.md — 云端金矿 · CLOUD GOLD

> 给后续接手这个项目的开发者 / AI Agent 的工作指南。
> 先读本文件，再动代码。目标：小改动不破坏玩法、像素美术一致性与零依赖开箱即玩。

![标题界面](docs/preview-title.png)

![游玩界面](docs/preview-gameplay.png)

## 1. 项目是什么

**云端金矿** 是一款蓝天白云主题的像素风黄金矿工网页小游戏。

- 480 × 270 逻辑画布，全部像素美术由代码生成，**没有图片 / 字体 / 音频外部素材**。
- 原生 HTML + CSS + JavaScript（classic scripts），**零依赖、零构建**，`file://` 双击即可玩。
- 完整流程：标题页 → 抓钩约 3 秒摆荡一个周期 → 放钩 / 抓矿 / 回拉 → 达标过关 → 下一关；失败可重试本关或从头开始。
- 5 个手工关卡 + 第 6 关起无限生成；有 10 种矿石、倒计时、时间奖励、星级、最佳资产、音效开关、暂停、触屏适配。
- 已验证环境：Windows + Chrome 158（桌面 16:9 窗口）；Node v24 跑规则测试；小屏 compact 布局在 DevTools 停靠状态下人工检查过。

## 2. 快速开始

直接双击打开 `index.html` 即可（推荐 Chrome / Edge）。

也可以在项目根目录起一个静态服务器：

```powershell
python -m http.server 4173 --bind 127.0.0.1
# 打开 http://127.0.0.1:4173
```

不需要安装依赖，不需要打包。部署时把 `index.html`、`styles.css`、`src/` 一起发布即可（`tools/`、`tests/`、`docs/` 不是运行必需，但建议保留）。

## 3. 操作

| 场景 | 操作 |
| --- | --- |
| 标题页 | `Enter` / `Space` 或点击「开始挖矿」 |
| 游玩中 | `Space` / `↓` / `S` / `Enter`、鼠标点击画面、触屏按钮「放钩！」 |
| 暂停 / 继续 | `P` / `Esc`（暂停中 `Enter`、`Space` 也可继续） |
| 重开当前关（暂停时） | `R` 或暂停弹窗的「重开本关」 |
| 静音 | `M` 或 HUD 右上喇叭按钮（偏好会保存） |
| 过关后 | `Enter` 或点击「下一关」 |
| 失败后 | `Enter` 或点击「再挖一次」；「从头开始」回到第 1 关、$0 |

抓钩只有在**摆荡态（swing）**才能放钩；伸出、回收、载物途中输入会被忽略，不会吞掉其他状态。

## 4. 玩法规则（改动数值前必读）

所有可调数值集中在 `src/config.js`。

- **资产 `bankroll`**：跨关继承。本关失败后点「再挖一次」会恢复到**进入本关时**的资产，不能靠重试刷钱。
- **本关收入 `earnings`**：每关从 0 开始。`earnings >= level.goal` 的瞬间立即过关。
- **倒计时 `timeLeft`**：默认 60 秒，只在 `playing` 状态流逝；最后 10 秒触发 `tick` 音效。
- **过关奖励**：`timeBonus = ceil(timeLeft) * 3`，加到总资产，但不影响星级；同时记录 `lastTimeBonus`。
- **星级**：剩余时间比例 ≥ 50% 三星，≥ 25% 两星，否则一星（仅展示）。
- **神秘袋**：奖励从 `BAG_REWARDS = [90,150,240,380,600]` 随机（关卡构建时用种子随机确定写入实例），再乘矿脉倍率并取整到 10；实例保留 `baseValue` 便于核对。
- **炸药 TNT**：固定 `-$80`，会同时扣 `earnings` 和 `bankroll`，两者都**不会低于 0**；在拽回地表时爆炸并触发画面震动 + 粒子。

### 4.1 矿石表（`ITEMS`）

| type | 名称 | kind | 价值 | 重量 | 碰撞半径 | 备注 |
| --- | --- | --- | ---: | ---: | ---: | --- |
| gold_small | 小金块 | gold | $80 | 1.7 | 6.0 | 快而稳 |
| gold_medium | 金矿石 | gold | $160 | 3.2 | 8.5 | 主力收益 |
| gold_large | 大金块 | gold | $320 | 5.6 | 12.5 | 重型高价值 |
| gold_huge | 狗头金 | gold | $550 | 9.0 | 15.5 | 最重（除大岩石），但很值钱 |
| rock_small | 小石头 | rock | $25 | 4.0 | 7.5 | 低收益、耗时间 |
| rock_large | 大岩石 | rock | $40 | 8.0 | 13.5 | 经典陷阱 |
| ruby | 红宝石 | gem | $300 | 1.8 | 7.0 | 轻巧宝石 |
| diamond | 蓝钻石 | gem | $600 | 1.15 | 7.5 | 最轻、基础价值最高 |
| bag | 神秘袋 | bag | 随机 | 2.0 | 8.5 | 奖励池见上 |
| tnt | 炸药 | tnt | -$80 | 1.4 | 8.0 | 负收益，不可缩放 |

### 4.2 抓钩物理（`HOOK` / `pullSpeed`）

- 画布 `VIEW = { width:480, height:270, horizon:122, anchor:{x:241,y:90}, floorY:262, leftX:9, rightX:471 }`。
- 摆荡：`angle = sin(hook.phase) * swingAmplitude`，`phase += dt * level.swingSpeed`；默认摆幅 78°。出钩后角度冻结。
- 绳长 `length` 从 `idleLength = 32` 开始；伸出速度 `300 px/s`，空钩回收 `500 px/s`；最大绳长 330，但会先撞到 `floorY / leftX / rightX` 边界。
- 载物回收：`pullSpeed(weight) = 560 / (weight + 0.9)` px/s；重量越大越慢。
- 回收至 `length <= collectLength (34)` 入账，结算后空钩继续收回到 32 再恢复摆荡。
- 碰撞：**扫掠圆**（`sweepCircle`，半径 = 矿石 radius + 2.5），先延伸到上一帧到本帧线段的最近命中；不会因低帧率穿过小钻石。每帧最大 50ms，主循环会把大 dt 拆成多个 ≤50ms 子步。
- 层级：`hook.tipX/tipY` 是绳端/钩尖中心；载物时 `item.x/y = tip + hook.offsetX/Y`，矿石相对钩尖的偏移在命中时保留，不会瞬移。
- 抓钩撞空边界会触发 `miss` 并原路返回。

## 5. 目录结构

```text
.
├─ index.html               页面结构、内联像素 SVG 图标、脚本加载顺序
├─ styles.css               全部 UI：标题页、HUD、弹窗、按钮、响应式、动画
├─ package.json             仅提供 scripts，无 dependencies
├─ agent.md                 本文件
├─ src/
│  ├─ config.js             VIEW/HOOK/ITEMS/RULES/pullSpeed 等纯数值
│  ├─ levels.js             5 个手工关卡 + 确定性无限生成器 + 种子 RNG
│  ├─ engine.js             纯逻辑引擎 GoldMinerEngine（Node 可运行）
│  ├─ audio.js              SoundEngine：Web Audio 合成芯片音效
│  ├─ art.js                像素素材工坊：ASCII 精灵、矿工像素网格、云、像素字
│  ├─ renderer.js           Renderer：背景缓存、云/山、粒子、抓钩、弹字
│  └─ main.js               入口：DOM 绑定、输入、弹窗、音效事件、localStorage
├─ tests/
│  ├─ art.test.cjs          素材、调色板、字形、矿工网格
│  ├─ levels.test.cjs       手工关 / 生成关合法性、可复现、重叠与越界
│  └─ engine.test.cjs       物理、命中、TNT、过关、失败、暂停、机器人回归
├─ tools/
│  ├─ bot.cjs               自动瞄准机器人（平衡测试 / 可完成性回归）
│  └─ sprite-preview.html   浏览器打开可看全部像素素材总览
└─ docs/
   ├─ preview-title.png     干净标题页预览（CUA 实机截图裁切）
   └─ preview-gameplay.png  干净游玩预览
```

## 6. 架构与数据流

### 6.1 加载顺序（不可随意调整）

`index.html` 底部依次加载：

```text
config.js → levels.js → engine.js → audio.js → art.js → renderer.js → main.js
```

- 全部是 IIFE 风格的 **classic script**，挂载到 `window.CloudGold` 命名空间；不是 ES Module，所以 `file://` 可直接运行。
- `config.js` 同时支持 `module.exports`；Node 测试依赖它。`levels.js`、`engine.js`、`audio.js`、`art.js` 也有 CommonJS 导出。
- `renderer.js` / `main.js` 浏览器专用，不要在 Node 中 require。
- 浏览器调试入口：`window.CloudGoldGame = { engine, renderer, audio }`（正常玩法不读取它）。

### 6.2 分层

| 层 | 文件 | 允许做什么 | 禁止做什么 |
| --- | --- | --- | --- |
| 配置 | `config.js` | 常量、纯函数 | 引用 DOM / Canvas / 时间 |
| 关卡 | `levels.js` | 生成不可变关卡数据、RNG | 读写引擎运行时状态 |
| 引擎 | `engine.js` | 状态机、碰撞、计时、事件、统计 | 操作 DOM、调用 `Math.random`、画图、播音 |
| 音频 | `audio.js` | 合成并播放、静音 | 决定游戏状态 |
| 素材/渲染 | `art.js`, `renderer.js` | 读引擎状态绘制、局部粒子/弹字 | 修改 `engine.items` 等状态 |
| 控制器 | `main.js` | 输入 → 引擎方法；引擎事件 → UI/音频/存档 | 把核心规则写进 DOM 层 |

**核心原则：规则只写在 `engine.js`，数值只写在 `config.js`，关卡布局只写在 `levels.js`。** 画面与音频是引擎事件的消费者，反向依赖会破坏测试。

### 6.3 引擎状态机

`engine.phase`：`title | playing | paused | clear | over`

```text
title ──startRun()/startLevel()──▶ playing ──earnings>=goal──▶ clear ──startLevel(next,bankroll)──▶ playing
                                   │  ▲
                             pause()│  │resume()
                                   ▼  │
                                 paused
                                   │ timeLeft<=0
                                   ▼
                                  over ──retryLevel()──▶ playing（bankroll=levelEntryBankroll）
```

- `title`：只有抓钩自动摆荡（演示动画），不计时、不可放钩。
- `playing`：计时与抓钩更新。
- `paused`：任何 `update/fire` 都冻结。
- `clear` / `over`：世界冻结，主循环不再调用 `engine.update`，等待按钮或键盘切状态。
- `hook.state`：`swing → extend → retract → swing`（命中后马上进入载物 retract；入账后空钩回到 swing）。

### 6.4 引擎事件（供 `main.js` / 测试订阅）

| 事件 | 触发 | payload 关键字段 |
| --- | --- | --- |
| `start` | `startLevel` 设置完成后 | `level, bankroll` |
| `fire` | 成功放钩 | `angle, length` |
| `attach` | 首次碰到矿石 | `item{uid,type,kind,name,value,weight,x,y}` |
| `miss` | 抓空撞边界 | `x,y` |
| `collect` | 入账（含 TNT） | `item, x, y, value, kind, earnings, bankroll, goal` |
| `tick` | 最后 10 秒每秒 | `seconds` |
| `clear` | 达标立即触发 | `level,earnings,timeLeft,timeBonus,bankroll,stats` |
| `timeup` | 倒计时归零 | `level,earnings,bankroll,shortfall,stats` |
| `pause` / `resume` / `swing` | 状态切换 | `{}` |

主循环在 `src/main.js` 的 `frame(now)`：实时 RAF 间隔 → 拆子步驱动引擎 → `renderer.update(rawDt)` → `renderer.render(engine)` → `syncHud()`。标签页隐藏时 `visibilitychange` 会自动暂停。

### 6.5 渲染管线（`renderer.js`）

1. `_buildSky()`：阶梯蓝天色带 + 2px 棋盘抖动、像素太阳/光晕/光芒，缓存到离屏 canvas。
2. `_createClouds()/update()`：远云 `far` 在主云层后；`big/medium/small/wisp` 三种白 + 浅蓝阴影；每帧按速度漂移并循环。飞鸟两像素 V 形扇翅。
3. `_buildMountains()`：两层蓝色雪山，按 x 逐列生成像素；雪帽随高度阈值变化。
4. `_buildTerrain(level)`：5 条波浪土层 + 抖动过渡、150 个种子化砂砾/裂纹、草根、草叶、花、木制绞盘（立柱/斜撑/横梁/滑轮/摇柄/转轮）缓存。每关只重建一次。
5. 每帧动态：云 → 鸟 → 山 → 地表缓存 → 矿石（阴影、金/宝石闪烁）→ 绳索与抓钩 → 载物 → **矿工精灵** → 粒子 → 像素弹字。
6. 抓钩优先用整数像素填充 + DDA 像素线；`drawImage` 全部取整坐标，`imageSmoothingEnabled=false`，CSS `image-rendering: pixelated`。
7. 绳索从矿工/绞盘背后经过；矿石命中后的浮动位置直接来自引擎。
8. 粒子/弹字只存在 Renderer：`onAttach/onMiss/onCollect(payload)` 被 `main.js` 调用；`prepareLevel` 时清空。

### 6.6 美术素材（`art.js`）

- `SPRITE_DATA`：字符画 + 调色板。字符 `.` 透明；`normalizeRows` 会把长短不齐的行居中补齐（新增精灵建议尽量等宽）。外形：`goldSmall/Medium/Large/Huge`、`rockSmall/Large`、`ruby`、`diamond`、`bag`（`?` 在构建时叠加）、`tnt`（覆盖 `TNT` 小字）。
- `PixelGrid`：做程序化位图（`set/rect/ellipse/line/stroke/outline/toRows/toCanvas`），可链式调用、自动裁越界。
- `buildMinerGrid()`：47×42 的「老金」——安全帽、头灯、大胡子、红衬衫、背带裤、金扣、皮靴、握摇柄的手。`MINER_POS = {x:158,y:83}` 在 renderer 中。
- `CLOUD_DATA`：`makeCloudGrid` 用椭圆并集生成 4 种主云 + `far` 远云，色调 `W/L/S`。
- `GLYPHS`：5×7 像素字，支持 `0-9 + - $ ! ? .` 和空格；`drawPixelText` 绘制带 1px 描边弹字。新增符号必须补字形，否则显示为空格。
- 两处离线缓存：`sprites` 对象在浏览器加载时构建一次；修改素材后刷新页面即可。`tools/sprite-preview.html` 可快速检查。
- 坐标与尺寸全部是逻辑像素（整数）；命中半径可能与视觉尺寸略有出入，以游戏可读性优先。

### 6.7 UI / CSS（`styles.css` + `index.html`）

- `.game-frame` 是 `container-type: inline-size` 的 16:9 舞台；内部几乎全部用 `cqw`（1cqw = 舞台宽度 1%），这样标题、HUD、弹窗随画面等比缩放。
- 视觉语言：奶油色面板 `#fff5da`、深蓝墨线 `#15284b`、金色 `#ffd447`、硬阴影、无圆角方框、棋盘网格纸感、`steps()` 动画。
- HUD 由 `syncHud()` 更新并做文本缓存；`data-phase` 控制显示。暂停/过关/失败时 HUD `inert + aria-hidden`，弹窗出现后聚焦主按钮。
- 弹窗 `hidden` 属性切换；`syncPhaseUI()` 是唯一 UI 状态入口。`modalScreens` 映射 `paused/clear/over`。
- 响应式：`@container (max-width:700px)` 为小屏紧凑 HUD/标题/弹窗；`@container (max-width:520px)` 进一步隐藏说明、次要统计；`(hover:none),(pointer:coarse)` 才显示触屏大按钮；`prefers-reduced-motion` 降低动画与云速/震屏。
- 字体只用系统字体：中文 `Microsoft YaHei UI/雅黑` 等，数字英文 `Consolas`。标题金色描边 + 立体投影，不依赖外部字体文件。

### 6.8 音频（`audio.js`）

- `SoundEngine.unlock()` 必须在用户手势中调用（点击/按键）；首次创建 `AudioContext` + `gain master`，恢复 suspended。
- `play(name,payload)`：`click/start/fire/attach/miss/collect/tick/clear/timeup`；`collect` 再按 `kind = gold|gem|rock|bag|tnt` 分派。
- 所有音效用 `tone()`（square/triangle/sine/sawtooth）与 `noise()`（低通滤波）即时合成；爆炸带滑音 + 噪声 + 屏震。
- `muted` 时直接不调度新节点，同时把 master gain 置 0；切换静音会写入 localStorage。
- 没有 BGM，没有外链音频；想加音乐请新建独立调度器并保持可被当前静音键总控。

### 6.9 存档（`main.js`）

- key：`cloudGold.save.v1`；内容 `{ version: 1, bestBankroll, muted }`。
- 读取/写入都 `try/catch`，`file://` 或隐私模式禁用存储时静默降级。
- `bestBankroll` 在每次 `collect` / `clear` / `timeup` 后取 `engine.bankroll` 最大值；是跨局历史纪录，不是当前局成绩。
- 不保存进行中的关卡、抓钩位置或剩余时间——刷新即回标题页（有意的轻量设计）。

## 7. 关卡与平衡

### 7.1 手工关（`HANDCRAFTED`，index 0–4）

| 关卡 | 名称 | 目标 | 时间 | 摆速 rad/s | 设计意图 |
| --- | --- | ---: | ---: | ---: | --- |
| 1 | 云上来客 | $650 | 60s | 2.00 | 教学：无炸药，只有金块和少量石头，先尝到抓大金块的甜头 |
| 2 | 钻石在哪里 | $1050 | 60s | 2.05 | 引入蓝钻石、红宝石、神秘袋 |
| 3 | 别碰炸药 | $1450 | 60s | 2.10 | 首次出现 TNT 与狗头金，石头开始挡路 |
| 4 | 宝石迷阵 | $1900 | 60s | 2.15 | 多宝石 + 多岩石 + 两处炸药，要求规划路线 |
| 5 | 黄金大爆发 | $2400 | 60s | 2.20 | 高密度黄金 + 宝石 + 两处炸药，综合考试 |

手工布局是 `[type, x, y]` 列表，坐标均为矿石中心逻辑像素。修改后必须通过 `tests/levels.test.cjs` 的越界、重叠、目标与总价值余量检查。

### 7.2 无限生成（index ≥ 5，即第 6 关起）

- RNG：`makeRng(hash32(0xc10d + (index+1)*0x9e3779b1))`，**同关卡号永远同布局同奖励**；测试依赖此确定性。
- `tier = index - 5`，矿脉倍率 `multiplier = 1 + (tier + 1) * 0.12`（第 6 关 1.12、第 7 关 1.24……）；正价值矿石按倍率取整到 10，TNT 罚金保持 -80。
- 初始数量（第 6 关）：gold_huge 2、diamond 2、gold_large 3、rock_large 2、bag 2、ruby 2、gold_medium 4、rock_small 2、gold_small 4、tnt 2。随着 tier：每 4 层多 1 块大岩石（最多 +1）、每 3 层多 1 个 TNT（最多 +2）。
- 摆放：先放贵重/大型件，使用带种子的 Dart Throwing（最多 9000 次/件），间隙依次尝试 5 → 3 → 1.5 逻辑像素；坐标四舍五入为整数。每关最多约 28 件。若修改数量/半径导致无法摆放，会抛错，测试会立即发现。
- 目标：`ratio = 0.45 + min(0.06, tier * 0.01)`，`goal = ceil(totalPositive * ratio / 50) * 50`，保证目标严格小于场上正价值总和；这也是"可完成"的数学底线，不替代实际试玩。
- 摆速 `2.2 + min(0.2, tier*0.02)`；时间恒为 60 秒；场上有少量正面价值的岩石，长期高倍率下目标随总价值一起上涨，越深越难，理论上无终局。
- 关卡名在 8 个名称间循环；`terrainSeed` 只影响土壤装饰的随机纹理，不影响公平性。
- 想调难度优先改 `ratio / multiplier / counts`，然后立刻跑机器人与 `tests/levels.test.cjs`。

### 7.3 自动机器人（`tools/bot.cjs`）

- 纯逻辑运行，240Hz 步进，使用与游戏相同的物理。策略：只在摆荡态计算所有**当前视线首个可达**的正价值矿石，按 `value / (伸出+回拉+0.35)` 选目标，在预测下一帧扫过目标角度时放钩；不会主动吃 TNT、不做连招规划。它不是最优解，是保守的"熟练玩家下界"。
- 运行示例：`node tools/bot.cjs 1 12`（打印每关输赢、收入/目标、剩余时间、放钩/命中次数）；或 `require('./tools/bot.cjs').playLevel(index, {goalOverride:1e9})` 查看单关收益潜力。
- 最近基线：**前 20 关 20/20 通关**；引擎测试中抽查 1–20 关全部获胜；`tools/bot.cjs 1 40` 在调高第 6 关起倍率后需自行复测，若机器人某关失手先看是目标/倍率还是生成布局问题。

## 8. 测试与质量

```powershell
# 标准方式（普通桌面环境）
npm test              # 等价于 node --test tests
node --test tests

# 在禁止子进程派生的受限沙箱里（本项目实际验证方式）：逐文件直接运行
node tests/art.test.cjs
node tests/levels.test.cjs
node tests/engine.test.cjs
```

最近一次验证结果（最终代码）：

| 文件 | 数量 | 结果 |
| --- | ---: | --- |
| `tests/art.test.cjs` | 6 | 6 通过 |
| `tests/levels.test.cjs` | 8 | 8 通过 |
| `tests/engine.test.cjs` | 17 | 17 通过 |
| 合计 | 31 | **31 通过 / 0 失败** |

测试覆盖要点：

- 素材：每种矿石都有精灵且字符均在调色板内；金块尺寸递增；5×7 字形；云的白/亮/阴影层次；矿工包含头盔/灯/胡须/红衣/牛仔蓝/靴各层。
- 关卡：1–160 关全部合法（整数坐标、边界、不重叠、可达摆角内、唯一 uid、袋奖励整十、目标公式、可复现）；手工关目标递增；同关重复构建不共享可变对象。
- 引擎：完整"摆荡→放钩→命中→回拉→入账"事件链、TNT 扣款与归零保护、钻石比同距离大岩石更快、过关时间奖励、跨关资产继承、失败只返还入场资产、暂停冻结、最后 10 秒 tick、大 dt 不隧穿；机器人抽查 1–20 关。
- 浏览器实测记录（CUA 驱动真实 Chrome 窗口）：标题渲染、Enter 开始、Space 和点击放钩、真实抓取金矿石 +$160 且 HUD 进度条更新、P 暂停/恢复、达标过关弹窗与下一关、倒计时结束失败弹窗、Enter 重试保留入场资产、M 静音图标与存档、刷新后最佳资产保留、音频上下文 `running`、控制台无运行时错误。测试后的 localStorage 记录已清理。

**建议的回归顺序**：改规则 → 直接跑三个测试文件 → `node tools/bot.cjs 1 20` → 浏览器硬刷新 `http://.../index.html`（或 `file://`）实际抓两钩。若改了画面层，至少检查标题页、第 1 关游玩、暂停、过关、失败五种画面。

## 9. 常见改动指南

### 加一种新矿石 / 道具

1. `config.js` 的 `ITEMS` 增加定义（`name/kind/value/weight/radius/sprite`，`value:null` 表示由生成器赋值）。
2. `art.js` 的 `SPRITE_DATA` 加像素图与调色板（key 和 `sprite` 一致）；需要特殊叠加文字时在 `buildSprites()` 里加。
3. `levels.js` 手工布局或生成 `counts/placementOrder` 中引用；确保半径不越界、不重叠。
4. 若新 `kind`：`renderer.js` 的 `PARTICLES_BY_KIND/onCollect` 配色、`audio.js` 的附魔/入账音效、`engine.js` 的 `stats.collected` 分类按需扩展；`tests/levels.test.cjs` 的边界与机器人会自动检查布局，但新 kind 需要补测试。
5. 重跑测试 + 机器人 + 浏览器看实际大小和动画是否清楚。

### 调数值

- 只动 `config.js`（伸/收速度、`pullSpeed` 的 `PULL_BASE/PULL_DAMPING`、时间奖励、TNT 罚金、`ITEMS` 重量/价值）。
- 目标与时间在 `levels.js` 的 `HANDCRAFTED` 和 `generateLevel`。改公式必须同步 `tests/levels.test.cjs` 的目标断言与 `agent.md` 第 7.2 节。
- 改完机器人回归，确认不是只有数学上可完成。

### 加 / 改关卡

- 手工关：在 `HANDCRAFTED` 数组增删 `{name,tip,goal,time,swingSpeed,layout}`；同步 `HANDCRAFTED_COUNT`、`tests/levels.test.cjs` 的预期名称/数量/目标、第 7.1 节表格。默认生成起始索引由 `HANDCRAFTED_COUNT` 自动推导。
- 生成关：改 `generateLevel()` 的 `counts/placementOrder/multiplier/ratio/swingSpeed`，或扩展 `GENERATED_NAMES`。永远保持确定性；不要用未播种的 `Math.random()`。

### 改 UI / 加弹窗

- 在 `index.html` 的 `.game-frame` 内加结构（使用 cqw 尺寸）；`styles.css` 加类与 ≤700/≤520px 紧凑规则。
- 新状态/界面：`main.js` 的 `modalScreens`、`syncPhaseUI()`、对应按钮监听与键盘 switch；确保 `buttons` 为真实 `<button>` 且有中文 `aria-label`，焦点在切回 `playing` 时 blur。
- `aria-live` 文本由 `announce()` 更新，重要结果如过关/失败/收入/TNT 要播报。

### 改渲染 / 像素美术

- 逻辑分辨率固定 480×270；保持整数像素，不要引入平滑缩放、半透明模糊大阴影或外链图片。
- 新背景元素若静态，放进缓存（`_buildSky/_buildMountains/_buildTerrain`）而不是每帧逐像素重画；动态的才进 `render()` 或 `update()`。
- 标题页仍是同一引擎的 `title` 态 + Renderer；不要另做第二套舞台逻辑。
- 云/鸟在 `prefers-reduced-motion` 下会减速；新增大幅动画时一起尊重该设置。

## 10. 约定、坑与已知取舍

- **不要改成 ES Module / 引入打包器**，除非同步更新 `agent.md`、启动方式和全部测试加载；目前核心优势是双击即玩、零依赖。
- **引擎禁止 `Math.random()` / DOM**：随机只允许在关卡生成器（带种子）和 Renderer 纯视觉粒子中出现；否则可复现与测试会失效。
- `item.flip` 只对金块/岩石用于变化朝向；带文字问号的袋和 `TNT` 不翻转，避免文字镜像。
- `art.js` 的精灵是加载时缓存的 HTMLCanvasElement；新加 ASCII 后记得在 `SPRITE_DATA` 注册，否则 `Art.sprites[name]` 为 undefined。
- 直接在浏览器地址栏/控制台里改过的 `localStorage` 只影响当前浏览器 profile，不会进项目文件；交付前如做了加分测试，请清掉 `cloudGold.save.v1`（本项目的浏览器预览已清理）。
- `<pre id="bootDebug">` 已移除；不要再加调试浮层到生产页。临时 profile、截图原图等不要提交。
- 小屏标题和弹窗会按容器查询隐藏次要说明与统计（如描述、玩法列表、部分失败统计），这是为了保持 16:9 舞台内可读与不溢出，不是 bug。
- 移动端优先保证横屏/触屏可点；竖屏手机上舞台会变得很矮，完整体验仍建议桌面或横屏。
- 当前没有背景音乐、没有局内存档、没有排行榜/云存档、没有自定义键位设置；这些是明确的扩展方向而不是遗漏。
- 文档、测试与数值是同一个交付物：改规则/公式请同步本文件对应章节和断言，避免"代码正确但说明过期"。

## 11. 交付验收清单

- [x] 双击 `index.html` 或静态服务器可直接开始，无控制台报错、无外部网络请求/依赖。
- [x] 蓝天、阶梯云层、白云高光/阴影、太阳、雪山、草地、矿工与木制绞盘均清晰可见，像素边缘锐利。
- [x] 摆荡/放钩/碰撞/载物回收/入账/达标过关/时间奖励/失败/重试/暂停/静音/存档全链路可用。
- [x] TNT、神秘袋、钻石、红宝石、岩石、四档金块均在关卡中出现且有独立像素外观与音效反馈。
- [x] 5 个手工关 + 无限生成关；1–160 关布局合法；机器人 1–20 关 20/20 通关。
- [x] 31 个自动化测试全部通过；浏览器实机走查覆盖标题、游玩、暂停、过关、失败。
- [x] `agent.md` 与最终代码一致，含启动、规则、架构、扩展与验证方法。
