# 日历应用 · 界面设计要点

> 总纲设定（配色、磨砂、字重、圆角、各模块默认形态）见 `SKILL.md`「默认设定」表；本文是落地细节与约束，冲突以总纲为准。

## 视觉基调

暖白磨砂玻璃（背景暖白渐变 + 三处低饱和光晕 `#f4f0e9` 基底、卡片半透明白 `rgba(255,253,250,.5~.68)`）+ 墨色文字（`#1f1d1a` / `#6b665f` / `#a19b92`）+ 朱砂红主色（`#e53e3e`，呼应小红书式中文审美「重要/今日=红」）+ 细颗粒噪点（`body::after` 的 SVG `feTurbulence`，opacity 0.06、multiply）。辅助语义色：节气青 `#2f8f79`、中等优先级琥珀 `#d9942a`、次要/完成绿 `#3a9a72`。

- 磨砂三件套：半透明白底 + `backdrop-filter: blur(16~28px) saturate(160%)` + 1px 白色高光边（`--glass-line: rgba(255,255,255,.72)`）与 `inset 0 1px 0` 顶部高光；卡片、日历格、弹窗、按钮、胶囊统一使用，保留纸感温度而不是冷色玻璃。
- 圆角统一：卡片 20px、弹窗 22–24px、日历格 12px、按钮 10px、胶囊 999px。
- 阴影克制：`0 1px 2px rgba(31,29,26,.03), 0 18px 48px rgba(31,29,26,.07)`，配合内高光形成「玻璃片浮起」层次。
- 字体：系统无衬线（PingFang SC / HarmonyOS Sans SC / MiSans / Microsoft YaHei），字重整体偏粗（正文基线 500、标签 700、标题 800），数字开 `font-feature-settings: "tnum"`。
- 参考坐标：Apple Calendar 的克制留白、Things 3 的纸面质感、日式历书的节气印章。

## HERO 区

- 结构：`.hero`（暖色渐变底 + 径向淡红光晕）→ `.hero-bg`（自定义背景层）→ `.hero-veil`（图片遮罩）→ `.hero-art`（内置 SVG 场景）→ `.hero-inner`（品牌栏 `.hero-top`、日期、问候、almanac 胶囊）。
- 内置 SVG 场景：右侧日出圆盘（`#f9cfa8 → #e9705a`）+ 同心细线 + 两层低饱和远山 + 三只飞鸟 + 左上细横线留白；`preserveAspectRatio="xMaxYMax meet"`，纯装饰 `aria-hidden`。
- 日期大标题 `clamp(30px, 4.4vw, 46px)`（只放「YYYY 年 M 月 D 日」）、问候语按当前小时变化（凌晨/早上/中午/下午/晚上）。
- 日期下方 `.hero-when` 行：`.hero-week` 星期**独立成行**（不进大标题、不用 `·` 拼接），后接 `.hero-clock` 磨砂胶囊实时时钟——`#hero-clock-hm` 显示 `HH:mm`、`#hero-clock-sec` 显示 `:SS`（朱砂色强调），`tnum` 等宽防抖。
  - 时钟逻辑：`startHeroClock()` 递归 `setTimeout(1000 - Date.now() % 1000)` 对齐整秒边界、避免漂移；仅值变化时写 DOM；`visibilitychange` 回前台立即校准；跨天以 `state.heroDay` 检测并重跑 `refreshHeroDate()` 同步日期/问候/节气。
- **背景四态**：
  - `default`：空字符串 → 清除 `.hero-bg`，显示 SVG 场景（推荐默认）。
  - 渐变预设：`dawn`（晨光 `#fdf0e4→#f0b08a`）、`mist`（青岚 `#eef3ec→#bcd4c7`）、`dusk`（暮云 `#f5e9ec→#cbb3c8`）→ 写 `background-image: linear-gradient(...)`，`.hero` 加 `has-bg` 隐藏 SVG 场景。
  - 图片 URL / 上传：`has-bg has-image`，`.hero-veil` 打开浅色遮罩 `rgba(251,249,244,.62) → 背景色`，保证文字对比度。
- 上传链路：FileReader → Image → canvas 压到 1600px 宽、jpeg 0.78 → data URL → 即时预览 `applyHeroBackground()` → 写进 settings 的 `hero_image_url`。
- 如确需 ImageGen 出图：提示词按「主体氛围 + 配色 + 构图留白（中左留白）+ `no text, no words, no letters`」优化；生成后压成 16:9 webp（≤200KB）存 `assets/hero.webp`，再让用户把该路径/预设写进背景设置；成本先告知。

## 节假日与二十四节气（`assets/almanac.js`）

- 数据来源：国务院办公厅各年度放假安排通知（休/调休班）+ 公开节气时间表，内置 2025–2027；按年度追加 `OFF_RANGES` / `WORKDAYS` / `FESTIVALS` / `TERMS`，未收录年份自动按普通日期显示。
- 对外 API：`Almanac.forDate('YYYY-MM-DD') → { festival, term, off, work }`、`Almanac.upcoming(dateStr)` 找最近一个节气/节日。
- 月/详视图格：右上角 `休`（红底红字）/`班`（灰底灰字）角标；号码下方一行 `cell-almanac`，节日红、节气青（同名去重，如清明）；假期格淡朱砂底 `#fcf4f1`。
- 年视图 mini 格：假期 `is-off` 淡红底、节日 `is-festival` 红字加粗、调休 `is-work` 变灰；`title` 提示日期 + 节日/节气 + 假期属性。
- HERO 日期下 `hero-almanac` 胶囊：今天有节日/节气显示「今日 · 冬至」，否则显示「下一节气 · 冬至 · 12 月 22 日 · 还有 7 天」。

## 农历（`assets/lunar.js`）

- 数据：1900–2050 各农历年闰月与逐月大小月（29/30 天）事实表，`YEAR_CODES` 按年编码（低 4 位闰月、bit4 闰月是否 30 天、bit 5–16 正月–腊月是否 30 天）；基准 1900 正月初一 = 公历 1900-01-31；超出范围返回 `null`，按普通日期展示。
- API：`Lunar.forDate('YYYY-MM-DD') → { year, month, day, leap, monthName, dayName, short, full } | null`；`short` 用于日期格（初一显示「冬月」等月名，其余「初八」），`full` 用于弹窗（「农历冬月初八」）。
- 展示：月简/详格在 `.cell-top` 下加 `.cell-lunar`（10.5px / 600 / `--ink-3`，今日格 `--accent-ink`，移动端 8.5px），与节日/节气标签并存；日期 TODO 弹窗在 `.day-almanac` 末尾追加 `.al-chip--lunar`（中性玻璃胶囊）。
- 开关：设置弹窗「农历」switch（`#setting-lunar`，默认开）→ `settings.show_lunar` 存云端；`applySettings()` 同步 `body.hide-lunar`，`lunarEnabled()` 控制渲染输出（双保险：关后日期格与弹窗均不显示）；`saveSettings()` 将 `show_lunar` 写入 upsert。

## 三视图

| 视图 | 关键实现 |
|---|---|
| 月简（默认） | 7 列 grid（gap 6px），起始补上月、末尾补下月至整周；每格半透明暖白玻璃 `rgba(250,248,243,.46)` + 白色细边、min-height 86px；日期号 + 小字农历 + 休/班角标 + 节日/节气标签 + 底部圆点（high 红 / medium 琥珀 / low 绿）；今日近白玻璃底 + 1.5px 朱砂内描边 + 淡红投影 |
| 月详细 | 同月网格但格子 min-height 126px；有 TODO 显示前 2 条白底小条目（左边框按优先级着色、done 加删除线），超出显示 `+N 项` |
| 年 | 12 个 mini-month（4 列，白底 1px 描边卡），每卡 7 列 mini 格；今日朱砂实心圆、假期淡红底、节日红字、调休灰字；有 TODO 底部琥珀圆点、有 high 变红点、今日上白点 |

切换只改 `state.view` → 重新查区间数据（年查整年、月查当月）→ 重渲染。同步更新设置弹窗的默认视图下拉值。

## 日期 TODO 弹窗

结构（`.day-card`，独立于普通 `.modal-card`）：

- 头部 `.day-head`：左侧大号渐变日期数字 `.day-num`（墨色到朱砂渐变，54px）+ 标题「YYYY 年 M 月 · 周X · 今天」+ 节日/节气/假期/农历 chips；右侧进度区（`N 项 · 完成 M` + 朱砂百分比 + 细进度条 `#eee8dd` 底、`#f07c5c→#e53e3e` 填充）。
- 列表 `.todo-list`（max-height 40vh 可滚动）：每条白底暖灰卡片 `#faf8f3` + 1px `#f0ebe1` 描边 + 3px 左边框按优先级着色（红/琥珀/绿）；自定义勾选框（原生 input 透明覆盖 + `.todo-box` 勾选态朱砂底白勾）；优先级徽章同色系浅底深字 pill；删除按钮 hover 全亮、hover 淡红底。
- 排序：未完成在前、已完成在后，组内按 high→medium→low；已完成行左边框转灰、文字删除线变浅。
- 空态：浅红圆角图标 + 文案；未登录态给出「去登录」按钮直接切登录弹窗。
- 底部表单 `.todo-form`：半透明磨砂容器 `rgba(255,255,255,.42)` + 白色细边 + 内高光，聚焦只做「提亮 + 柔和暖边」：`background → rgba(255,255,255,.72)`、`border-color → rgba(229,62,62,.26)`、淡红扩散阴影 `0 10px 26px rgba(229,62,62,.08)`，**不要整圈描边 / 3px ring**；`.todo-input` 必须 `outline: none` 且全局 `:focus-visible` 规则排除 `input`，否则会出现重影边框。上行输入框（`caret-color: var(--accent)`），下行左侧 `prio-picker` 分段按钮（半透明底、选中态用对应语义浅底深字）、右侧朱砂「+ 添加」按钮；回车提交。
- 移动端 ≤720px 改为底部抽屉（`.modal--sheet` 的 `place-items: end` + 顶部大圆角 + safe-area padding）。

## 设置弹窗

右上角圆形齿轮（hover 旋转 60°）。内容：HERO 按钮组「默认 / 晨光 / 青岚 / 暮云」+ URL 输入 + 上传 + 默认视图下拉 + 桌面宠物开关 + **农历开关** + 保存/退出登录。保存到 settings 表（upsert，含 `show_lunar`），未登录只改本地不写云端；预设切换即时预览。

## 小组共享日历

- 品牌栏 `.brand`（`#brand`）：LOGO 位改为下拉按钮 `.brand-logo`（36px 朱砂圆角方块 + 白色向下箭头，展开时箭头旋转 180° 并加朱砂光圈），外裹 `.cal-switch` 作为 `.cal-menu` 的定位锚点。大标题 `.brand-name` 直接随日历切换：个人态显示「汐玥日历」、副标题「XIYUE · 每日行程」；切到小组后**大标题直接变为小组名**（朱砂红、22px/800、超长省略）、副标题「小组共享 · N 人」，`document.title` 同步为 `小组名 · 汐玥日历`。
- 工具栏 `.toolbar-left` 只保留视图切换 `.view-switch`（原日历范围按钮已并入标题 LOGO）。
- HERO 用 `overflow: visible`、`.hero-inner` 提到 `z-index: 6`（高于 `.wrap` 的 5），下拉面板才能盖在工具栏/日历之上且不被 HERO 裁切。
- 下拉面板 `.cal-menu`（磨砂白卡片，`top: calc(100% + 10px)`、`left: 0`、宽 284、圆角 16、`blur(26px)`）：
  - 顶部 `个人日历 · 仅自己` 项；
  - 分隔标题「我的小组」（空态显示「还没有小组」）；
  - 每个小组一行：`小组图标 + 名称 + N 人` 点击切换；右侧 26px `＋` 按钮（`.cal-plus`）展开 `.cal-group-actions`：组长显示 `重命名 / 邀请码 / 删除`，普通成员显示 `邀请码 / 退出小组`；展开时 `＋` 旋转 45° 变朱砂底白字；
  - 底部 `.cal-menu-foot`：`＋ 创建小组`（朱砂主按钮）与 `加入邀请码`。
  - 交互：点外部或 Esc 收起；切换小组先 `renderSwitcher()` 再 `loadTodos()` + `render()`，并 toast；未登录点创建/加入先弹登录提示并打开登录弹窗。
- 小组弹窗（`.modal-card--sm` 400px）：
  - 创建 / 加入 / 重命名：`.group-form` + `.group-input`（聚焦柔边朱砂淡光晕，无整圈描边）；加入码输入 `.group-input--code`（大写居中、字距 .32em、20px/800），输入时自动去空格转大写；
  - 邀请码：`.invite-box` 磨砂容器 + 28px 小组名 + 32px/800 字距 .22em 朱砂邀请码 + 复制按钮（`navigator.clipboard` 失败回退 execCommand）+ 底部成员胶囊 `.group-member-chip`（组长带 `组长` 小标）；
  - 删除：`.group-warn` 红色加粗小组名 + 说明级联删除成员与日程 + 取消/朱砂删除按钮；删除后若当前正在该小组则自动回个人日历。
- 小组日历内 TODO 展示：
  - 日期弹窗头部 `.day-almanac` 前置 `小组 · 小组名` 胶囊（`.al-chip--group`）；
  - 每条 TODO 末尾加归属胶囊 `.todo-owner`（自己 `我` 用浅朱砂底，他人用暖灰底）；他人的 TODO 不显示删除按钮、勾选框 `disabled`、卡片加 `.is-other`（勾选框半透明）；更新/删除仍由 RLS 兜底只允许本人；
  - 详视图 `.detail-item` 标题前加 8.5px 归属小字 `.detail-owner`；
  - 列表/格子点与年视图标记沿用统一 `state.todos`，切回个人日历只查 `group_id IS NULL` 的本人 TODO，天然隔离。

## 桌面宠物（复用 auto-pet 的 L2 轻量路线）

- 内联 SVG：奶白小猫（圆脸 + 双耳 + 腮红 + 朱砂项圈 + 金色铃铛），墨色描边 `#2a2622`，地面柔和投影，不用发光滤镜——与纸感编辑风一致。
- **互动四元组**（缺一不进代码）：
  - 触发：定时（4.2s）眨眼；点击跳一下并打开「宠物音乐盒」弹窗（Enter/Space 同样触发）；pointer 拖拽换位置。
  - 动画：`petFloat` 漂浮、`petHop` 跳跃、`pet--blink` 眨眼。
  - 反馈：点击立刻弹出音乐盒；播放音乐时宠物右上角飘出朱砂音符 `.pet-note`（`pet--playing`）。
  - 联合特效：SVG 投影 + CSS drop-shadow 同步。
- 拖拽仅在 HERO 区内、坐标 clamp 到边界；`pointerdown/move/up` + `setPointerCapture`；拖拽后抑制一次 click。
- `.pet` 的 `z-index: 8` 必须高于 `.hero-inner`（`z-index: 6`），否则整块 hero 内容会挡住宠物点击。
- `prefers-reduced-motion: reduce` 下动画时长归零、静态呈现（英雄区宠物仍显示）。
- 宠物显隐由 settings.pet_enabled 控制。

## 宠物音乐盒

- 弹窗：`#music-modal`（通用 `.modal` 遮罩）+ `.modal-card.music-card`（max-width 460）。头部「宠物音乐盒」+ 曲目数胶囊 `.music-count`。
- 当前曲目区 `.music-stage`：`music-cover` 朱砂渐变圆盘（含音符 SVG，播放时 `.is-spinning` 8s 旋转）+ `.music-track-name`（超长省略）+ `.music-track-meta`（所在子目录或文件夹名，空态给引导文案）。
- 进度行 `.music-progress`：`#music-cur` / `#music-seek`（range 0–1000，按比例换算时间）/ `#music-dur`；拖动时 `seeking` 标记暂停 `timeupdate` 回写。
- 控制行 `.music-controls`：上一首 `#music-prev`、48px 朱砂圆钮播放/暂停 `#music-play`（切换 `ICON_PLAY/ICON_PAUSE`）、下一首 `#music-next`；右侧 `.music-volume` 静音按钮 `#music-mute`（切换 `ICON_VOLUME/ICON_MUTE`）+ 音量滑杆 `#music-vol`（存 `localStorage.xiyue_music_vol`）。
- 加载行 `.music-load-row`：`<label class="btn btn--primary btn--sm music-load-btn">加载本地音乐文件夹<input type="file" id="music-folder" webkitdirectory multiple hidden></label>` + `#music-folder-name`（显示所选文件夹名，未选时「未选择文件夹」）。点击选择文件夹用系统目录选择器；未载入曲目时点播放键也会唤起选择器。
- 列表 `.music-playlist`：`max-height: 236px` 滚动；空态 `.music-empty`（虚线框 + 提示支持格式）；曲目按钮 `.music-item`（当前项 `.is-active` 浅朱砂底 + `aria-current`，序号位播放中显示 `♪`，右侧三条均衡动画 `.music-item-eq`；嵌套子目录显示 `.music-item-sub`）。
- 播放逻辑（`app.js` 宠物音乐盒段）：
  - `<audio id="music-audio" preload="metadata">` + `URL.createObjectURL(file)`；换文件夹前 `revokeObjectURL` 旧列表。
  - 只保留 `AUDIO_EXT = /\.(mp3|wav|m4a|aac|flac|ogg|oga|opus|webm)$/i` 且忽略 `.` / `._` 开头文件；按相对路径 `localeCompare(..., 'zh-Hans', { numeric: true })` 排序；文件夹为空 toast「这个文件夹里没有可播放的音乐文件」。
  - 选完文件夹自动播放第一首（失败则保持暂停）；`ended` 时多于一首自动下一首，单首回到开头；播放错误 toast「无法播放：曲名」；`NotAllowedError` toast 提示点播放键。
  - 关闭弹窗只隐藏 `.modal`，不暂停 `<audio>`；再次点宠物打开显示当前曲目与暂停/播放实态。
  - `syncMusicState()` 同时更新播放图标、封面旋转、宠物 `.pet--playing`、静音图标、列表高亮与均衡条。
- 响应式 ≤720px：`.music-playlist { max-height: 32vh; }`、`.music-volume { flex-basis: 104px; }`；弹窗本体居中不抽屉化。

## 倒计时屏锁（点击 HERO 时钟开启）

- 入口：HERO 时钟胶囊 `.hero-clock`（`#hero-clock`，`role="button" tabindex="0"`，hover 提亮上浮、`:focus-visible` 朱砂描边）；点击或 Enter/Space 调 `openCountdownModal()`。
- 设置弹窗 `#countdown-modal` → `.modal-card.countdown-card`（max-width 400）：头部标题「倒计时」+ 右侧实时预览 `.cd-picked`（`MM:SS` 朱砂字，`padding-right: 34px` 避开关闭按钮）；提示文案；`.cd-picker` 内 `分`/`秒` 两列滚轮 + 中央冒号。
- 滚轮 `.cd-wheel`：原生纵向滚动 + `scroll-snap-type: y mandatory`，每项 `.cd-wheel-item` 高 44px（常量 `CD_ITEM_H`），容器高 220px、上下 padding 88px 使首尾也能居中；`scroll-snap-align: center`；隐藏滚动条，上下边缘用 `mask-image` 渐隐；选中项 `.is-active` 朱砂色 `24px/800`，其余墨灰 `17px/600`；背后 `.cd-wheel-wrap::before` 画 44px 磨砂选中带。值 0–59 两位数补零，滚动事件同步 `syncWheel()` 更新取值与预览；点击某项 `scrollTo({ behavior: 'smooth' })`；聚焦后支持 ↑↓（±1）、PageUp/PageDown（±5）、Home/End。
- 快捷胶囊 `.cd-preset`：1 / 5 / 10 / 15 / 25 分钟，一键设值并平滑滚轮定位；当前时长命中的胶囊 `.is-active` 朱砂底。
- 操作：`取消` 走通用 `[data-close]`；`#countdown-start` 调 `startCountdown()`——以 `syncWheel` 读取滚轮实际停留值，总时长 ≤ 0 时 toast「请先滚动选择大于 0 的倒计时时长」并保持弹窗；开始时把 `分:秒` 存入 `localStorage.xiyue_countdown_last`（下次打开恢复）。
- 屏锁 `.lock-screen`（`position: fixed; inset: 0; z-index: 300`，高于 `.modal` 50 与 `.toast` 80；`body.is-locked { overflow: hidden }`、遮罩 `touch-action: none`）：深色径向朱砂光晕 + 缓慢呼吸光斑 `.lock-screen::before`；内容 `.lock-inner` 居中：脉冲红点徽标「倒计时中 · 屏幕已锁定」→ `.lock-dial`（`min(76vw, 286px)` 正方形，SVG 环 `r=108` 双圆：轨道 `rgba(255,255,255,.1)` + 朱砂进度条 `stroke-dashoffset` 随经过时间从 0 走到整圈 `2πr`，带红色 drop-shadow）内嵌大号 `.lock-time`（`clamp(48px, 15vw, 74px)`、`tabular-nums`）→ 副提示「保持专注，结束后将自动弹出宠物音乐盒」→ `#lock-hold` `.lock-hold` 胶囊按钮（内层 `.lock-hold-fill` 从左到右按长按进度填充朱砂渐变，文字 `长按 1.5 秒解除锁定`）。
- 状态机（`app.js` 倒计时段）：`countdown = { minutes, seconds, total, endAt, timer, active, holding, ... }`；`startCountdown()` 记录 `endAt = Date.now() + total*1000`、锁定 body、显示遮罩、尽量 `document.documentElement.requestFullscreen()`（被拒/不支持忽略，成功后退出时负责退出全屏）；`tickCountdown()` 200ms 间隔按 `endAt - Date.now()` 重算剩余（后台节流回来仍准确）更新时间/环/`document.title = '⏳ MM:SS · 汐玥日历'`；`remainMs <= 0` → `finishCountdown()`：停表、`releaseLock()`（恢复标题、退出全屏、`.is-out` 淡出 340ms 后 `hidden`、解锁 body）→ `openMusicPlayer()` 弹出音乐盒，已载入曲目则自动续播/首播 → toast「倒计时结束 · 已弹出宠物音乐盒」。
- 解除锁定：长按 `#lock-hold` 1.5 秒（`CD_HOLD_MS`，`pointerdown` 起 30ms 间隔按 `performance.now()` 更新填充；达到阈值或在 `pointerup` 时已满 1.5 秒即 `cancelCountdown()`；提前松手归零不取消；键盘 Enter/Space 直接取消）；取消后淡出遮罩、恢复标题与滚动、toast「已解除锁定，倒计时已取消」。锁定期间 Esc 不关闭屏锁（`.lock-screen` 不用 `.modal` 类），也不响应遮罩点击。
- 响应式 ≤720px：`.cd-wheel-wrap` 宽 86px、`.cd-picker` gap 8px；`.lock-dial` `min(78vw, 262px)`、`.lock-time` `clamp(46px, 17vw, 68px)`。
- 动效可降级：`prefers-reduced-motion` 下滚动定位改即时 `scrollTop`（`setWheelValue` 检测 matchMedia），呼吸/淡入淡出由全局规则压到极短。

## 响应式与可访问性

- ≤900px：品牌副标题与工具栏提示隐藏。
- ≤720px：HERO 内边距收窄、标题间距压缩、SVG 场景降透明；视图切换与导航压缩；日历格 gap 4px、min-height 64px；年视图改 2 列；宠物缩小到 66px；弹窗底部抽屉化。
- 关键控件带 `aria-label`/`role`（时钟 `role="button"`、滚轮 `role="listbox"` + 选项 `role="option"`/`aria-selected`、屏锁 `role="dialog" aria-modal="true"`），弹窗 `role="dialog" aria-modal="true"`，Esc 关闭，点遮罩关闭；按钮/下拉用 `:focus-visible` 朱砂描边，文本输入框不加外描边（由容器聚焦态承担，避免重影）。
- 移动端 `backdrop-filter` 较重，注意只给面板级元素（卡片/弹窗/胶囊）加，不要给 42 个日期格逐个加。
- 文案禁「最/第一/保证/独家」；宠物与背景是装饰，不承载关键信息。
