# 星野日历 · 界面设计要点

## 视觉基调

深蓝星空（`#0a1030` → `#26356e`）+ 金色点缀（`#ffd97d`）+ 玻璃拟态（`rgba(255,255,255,.06)` + `backdrop-filter: blur`）。字号克制、留白充足、圆角统一（18px）。红色主色仅用于优先级 high 标记与周日列，符合中文用户对「重要/警示=红」的直觉。

## HERO 区

- 结构：`.hero-bg`（背景图/渐变）+ `.hero-veil`（上下渐变遮罩，顶部透明到底部融进主体背景）+ `.hero-inner`（品牌栏、日期、问候、右上操作）。
- 日期大标题（`clamp(30px,5vw,52px)`）+ 问候语按当前小时变（凌晨/早上/中午/下午/晚上）。
- **三态背景**：
  - 默认/预设：`default`=生成图 `url('hero.webp')`；`dawn`/`aurora`=CSS 渐变。
  - 图片 URL：用户输入地址，`backgroundImage = url(...)`。
  - 本地上传：FileReader → Image → canvas 压到 1600px 宽、jpeg 0.78 → data URL → 写进 settings 的 `hero_image_url`。
- 提示词优化（ImageGen）：主体氛围 + 配色 + 构图留白（中左留白供标题）+ `no text, no words, no letters`；生成后压缩成 16:9 webp（≤200KB）。原图保留、不删生成资产。
- AI 生成图在交付说明里如实标注；成本先告知。

## 节假日与二十四节气（`assets/almanac.js`）

- 数据来源：国务院办公厅各年度放假安排通知（休/调休班）+ 公开节气时间表，内置 2025–2027；按年度追加 `OFF_RANGES` / `WORKDAYS` / `FESTIVALS` / `TERMS`，未收录年份自动按普通日期显示。
- 对外 API：`Almanac.forDate('YYYY-MM-DD') → { festival, term, off, work }`、`Almanac.upcoming(dateStr)` 找最近一个节气/节日。
- 月/详视图格：右上角 `休`（红）/`班`（灰）角标；号码下方一行 `cell-almanac`，节日红色、节气青色（同名去重，如清明）；假期格淡红底。
- 年视图 mini 格：假期 `is-off` 淡红底、节日日 `is-festival` 加红加粗、调休 `is-work` 变灰；`title` 提示日期 + 节日/节气 + 假期属性。
- HERO 日期下 `hero-almanac` 胶囊：今天有节日/节气则显示「今日 · 冬至」，否则显示「下一节气 · 冬至 · 12 月 22 日 · 还有 7 天」。

## 三视图

| 视图 | 关键实现 |
|---|---|
| 月简（默认） | 7 列 grid，起始补上月、末尾补下月至整周；每格日期号 + 休/班角标 + 节日/节气标签 + 小圆点（按 priority 着色 high红/medium金/low绿），今日金色边框，min-height 76px |
| 月详细 | 同月网格但格子 min-height 加高到 118px；有 TODO 显示前 2 条（左边框按 priority 着色、done 加删除线），超出显示 `+N 项` |
| 年 | 12 个 mini-month（4 列）、每个 7 列 mini 格；假期/节日/调休着色与 tooltip 提示；有 TODO 加 `has-todo` 圆点、有 high 加 `has-high` 红点、今日高亮 |

切换只改 `state.view` → 重新查区间数据（年查整年、月查当月）→ 重渲染。同步更新设置弹窗的默认视图下拉值。

## 日期 TODO 弹窗

结构（`.day-card`，独立于普通 `.modal-card`）：

- 头部 `.day-head`：左侧大号渐变日期数字 `.day-num` + 标题「YYYY 年 M 月 · 周X · 今天」+ 节日/节气/假期 chips；右侧进度区（`N 项 · 完成 M` + 百分比 + 金色进度条）。
- 列表 `.todo-list`（max-height 40vh 可滚动）：每条 14px 圆角卡片，左边框按优先级着色（红/金/绿）；自定义勾选框（原生 input 透明覆盖 + `.todo-box` 勾选态金色渐变）；优先级徽章同色系 pill；删除按钮 hover 才全亮、hover 变红。
- 排序：未完成在前、已完成在后，组内按 high→medium→low；已完成行降透明、文字删除线。
- 空态：图标 + 文案；未登录态给出「去登录」按钮直接切登录弹窗。
- 底部表单 `.todo-form`：聚焦时金色描边；上行输入框，下行左侧 `prio-picker` 分段按钮（重要/一般/次要，选中态用对应语义色）、右侧金色「+ 添加」按钮；回车提交。
- 移动端 ≤720px 改为底部抽屉（`.modal--sheet` 的 `place-items: end` + 顶部大圆角 + safe-area padding）。

## 设置弹窗

右上角齿轮（hover 旋转 45° 微动效）。内容：HERO 预设三按钮 + URL 输入 + 上传 + 默认视图下拉 + 宠物开关 + 保存/退出登录。保存到 settings 表（upsert），未登录只改本地不写云端。

## 桌面宠物（复用 auto-pet 的 L2 轻量路线）

- 内联 SVG：发光渐变猫形（圆脸 + 双耳 + 眼睛 + 腮红），`feGaussianBlur` 柔光滤镜 + 地面投影。
- **互动四元组**（缺一不进代码）：
  - 触发：定时（4.2s）眨眼；点击跳一下 + 气泡随机语句；pointer 拖拽换位置。
  - 动画：`petFloat` 漂浮、`petHop` 跳跃、`pet--blink` 眨眼、气泡 `bubbleIn`。
  - 反馈：气泡文案（元气/喝水/重要的事/陪伴/点日历）随机。
  - 联合特效：发光滤镜 + 投影同步。
- 拖拽仅在 HERO 区内、坐标 clamp 到边界；`pointerdown/move/up` + `setPointerCapture`；拖拽后抑制一次 click 气泡。
- `prefers-reduced-motion: reduce` 下动画时长归零、静态呈现（英雄区宠物仍显示）。
- 宠物显隐由 settings.pet_enabled 控制。

## 响应式与可访问性

- ≤720px：HERO 内边距收窄、品牌副标题隐藏、视图切换与导航压缩、年视图改 2 列、宠物缩小到 72px。
- 关键控件带 `aria-label`/`role`，弹窗 `role="dialog" aria-modal="true"`，Esc 关闭，点遮罩关闭。
- 文案禁「最/第一/保证/独家」；宠物与背景是装饰，不承载关键信息。
