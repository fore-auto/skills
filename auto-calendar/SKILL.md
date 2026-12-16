---
name: auto-calendar
slug: calendar
displayName: 日历应用
display_name: 日历应用
display_name_en: Calendar App
description: "日历应用 · 全栈日历应用创建器（fore.vip）。从零搭一个带 TODO 的专属个人日历：年/月简/月详细三种视图、点日期弹 TODO（内容+优先级）、暖白磨砂玻璃编辑风 HERO（内置 SVG 场景 / 渐变预设 / 图片可替换）、节假日与二十四节气、小组共享日历（创建小组 / 邀请码加入 / 查看所有成员 TODO）、可拖拽桌面小宠物与宠物音乐盒（点击宠物打开、可加载本地音乐文件夹）、点击时间开启滚轮选时长的屏锁倒计时（结束自动弹出音乐盒）；再挂一个每天定时检查当天 TODO 的行程助手，重要事项自主创建一次性提前提醒并回写状态。数据库/登录托管在 WorkBuddy Cloud，定时任务用平台 automation。当用户说「做个日历应用 / 日历 TODO / 日程管理应用 / 带提醒的日历 / 小组共享日历 / 桌面宠物日历」时使用。"
description_zh: "带TODO的专属个人日历创建器：三视图 + 点日期 TODO + 节假日节气 + 小组共享日历（邀请码加入、成员共享查看 TODO）+ 暖白磨砂玻璃界面；再配每天定时行程助手，重要事项自主提前提醒。沉淀自一次真实全栈跑通：云服务激活、建表 RLS、小组 RPC、发布、automation 全链路。"
description_en: "Xiyue Calendar · full-stack calendar app builder (fore.vip). Build a TODO calendar on WorkBuddy Cloud with year/month/detailed views, day-click TODO popups (content + priority), holiday & solar-term markers, shared group calendars (create a group, join by invite code, view every member's TODOs), a warm frosted-glass editorial hero, and a draggable desktop pet that opens a local-folder music player, then attach a daily automation that reviews the day's TODOs and self-creates one-off reminders for high-priority items. Use when the user asks for a calendar app, calendar TODOs, a schedule manager, a shared team calendar, or a pet calendar."
category: web
version: 1.0.0
author: fore.vip
owner: team
agent_created: true
triggers:
  - "日历应用"
  - "日历 TODO"
  - "日程管理应用"
  - "带提醒的日历"
  - "桌面宠物日历"
  - "专注倒计时"
  - "小组共享日历"
  - "小组日历"
  - "做个日历"
  - "每日行程助手"
negative_triggers:
  - "只要静态月历、不存数据（走 auto-site-builder 或纯前端）"
  - "只要电子宠物本身（走 auto-pet）"
  - "要后台文章/分类管理（走 auto-cms-creator）"
  - "要独立后端或自建数据库（本技能绑定 WorkBuddy Cloud）"
compatibility:
  - WorkBuddy
---

# 日历应用 · 全栈日历应用创建器

一句话链路：**问两件事 → 开云服务建库 → 铺应用（HERO 背景可选生成）→ 本地验证发布 → 挂定时行程助手。**

**本文件只做路由。** 细节按下面两张表进对应文件，不在这里展开。

## 基本规则

1. **开工先问两件事**（任务设定强制）：HERO 背景方案（默认内置 SVG 纸感插画即可；若用户想自定义主题才用 ImageGen 出图或选渐变预设）、定时行程任务每天几点启动。一次问完，不分轮。实时生成图片前先告知 ImageGen 成本。
2. **云服务激活必填 `domainPrefix`**：`applicationMode: create` 时缺它会直接报错；该前缀在激活时保留、创建后不可改，取应用名的英文 slug。intent 只用用户原话、不写「数据库/云服务」等技术词。
3. **建库五步顺序不可换**：建表 → 索引 → `GRANT` → 开 RLS → 建策略。`GRANT` 与 `POLICY` 是两道独立的门，漏 GRANT 得到形似策略失效的 `42501`。
4. **`owner_id` 是 TEXT 不是 uuid**：`auth.uid()` 返回 text，声明成 uuid 会在建表时类型不匹配失败。四表都走 `DEFAULT auth.uid()` + RLS；UPDATE 策略 `USING` 与 `WITH CHECK` 都要写。**小组共享靠 SECURITY DEFINER 函数**（`cal_is_member` / `cal_is_owner` / `cal_create_group` / `cal_join_group`）：成员表策略若直接查 `group_members` 会无限递归；创建/加入也不给客户端 INSERT 策略，避免绕过邀请码或伪造 owner 成员。
5. **数据库 MCP 工具要显式传 `applicationId`**（本环境实测）：取自 `workbuddy_cloud_service` 的 activate 返回值（或工作区 applications.yaml）；`migrate` 走管理员角色、RLS 绕过、其 `auth.uid()` 为 NULL，故**测试写入必须显式带 `owner_id`**，否则数据无主、用户登录后看不到。
6. **SDK 只用本地已验证的 IIFE 全局包**：从 `auto-pet`/`auto-product-app` 同仓的 `template/workbuddy-cloud-sdk.js` 复用，不走 CDN、不手写 fetch。初始化四个值（`endpoint`/`oauthRelayBaseUrl`/`publishableKey`/`resourceId`）全部取自 activate 返回值，不臆造字段。
7. **发布要复用同一个 `applicationId`**：换 id 会换域名、破坏云登录的 Origin 精确匹配。`domainPrefix` 与激活时保持一致。发布是覆盖操作，只在用户本轮明确要上线时做。
8. **`.genie` 标记必须写 `entryHtml`**：值的相对路径以 `.html` 结尾；漏写则应用卡片打不开本地预览。交付时 `present_files` 只传这一个标记文件。
9. **定时任务 prompt 必须自包含**：写死 applicationId、表结构、查询 SQL、创建 once 提醒的调用方式与 cwds——未来运行看不到当前对话。提醒只对 high+pending 事项建、每条最多一次；读不到数据库就如实说、不编造 TODO。
10. **文案合规**：避开「最 / 第一 / 保证 / 独家」；背景图是 AI 生成如实标注；图片改动先告知成本、经确认再生成。

## 默认设定（收敛版 · 除非用户明确要求，一律按此交付）

| 维度 | 默认设定 | 落地位置 |
|---|---|---|
| 视觉基调 | 暖白纸感 + 磨砂玻璃 + 朱砂红 `#e53e3e` 点缀，编辑式留白；不用深色星空、不用金色霓虹 | `assets/styles.css` `:root` |
| 磨砂三件套 | 半透明白底 `rgba(255,253,250,.5~.68)` + `backdrop-filter: blur(16~28px) saturate(160%)` + 1px 白高光边 + `inset 0 1px 0` 顶部高光；`body::after` SVG `feTurbulence` 细颗粒（opacity .06 / multiply / `pointer-events:none`）；42 个日期格**不**逐格 blur | 同上 |
| 字重 | 正文基线 500、标签/按钮 700、标题/日期/徽章 800；`input/select/button` 继承字重；数字开 `tnum` | 同上 |
| 圆角/阴影 | 卡片 20px、弹窗 22–24px、日期格 12px、按钮 10px、胶囊 999px；阴影克制 + 内高光 | 同上 |
| 语义色 | 主色朱砂 `#e53e3e`、节气青 `#2f8f79`、中等优先级琥珀 `#d9942a`、次要/完成绿 `#3a9a72` | 同上 |
| HERO | **默认内置 SVG 日出远山场景，不生成图片**；三档渐变预设 晨光/青岚/暮云；URL/上传图经 canvas 压 1600px jpeg .78 存 data URL，叠浅色遮罩保可读；大标题只放年月日，**星期独立成行**（`.hero-week`），旁置磨砂胶囊实时时钟 `HH:mm` + 朱砂秒（整秒对齐跳秒、回前台校准、跨天同步） | `index.html` `.hero-art` / `.hero-when`、`app.js` `HERO_PRESETS` / `startHeroClock` |
| 节假日/节气/农历 | 内置 2025–2027 国务院放假（休/班）+ 24 节气（`almanac.js`）+ 1900–2050 农历（`lunar.js`，逐月大小月事实表）；月/详格：日期号下小字农历（初一显示月名如「冬月」，其余如「初八」）+ 右上角标 + 节日/节气标签；年视图 mini 色点/色字；HERO 胶囊显示今日或下一节气；TODO 弹窗加「农历X月X日」chip；**设置齿轮可关「农历」显示**（`settings.show_lunar`，关后日期格与弹窗都隐藏） | `assets/almanac.js`、`assets/lunar.js`、`app.js` `lunarEnabled()` |
| TODO 弹窗 | `.day-card`：墨色→朱砂渐变大日期 + 进度条；任务卡按优先级左边框着色、自定义勾选框；输入聚焦**只提亮 + 柔和暖边，绝不出现整圈描边/ring**（全局 `:focus-visible` 排除 `input`） | `assets/styles.css` 弹窗节 |
| 桌面宠物 | 奶白小猫 SVG（墨色描边 + 腮红 + 朱砂项圈 + 金铃铛），互动四元组：定时眨眼 / 点击跳一下并打开「宠物音乐盒」/ 拖拽换位；`reduced-motion` 静态；`settings.pet_enabled` 控制显隐 | `index.html` `#pet`、`app.js`、`styles.css` |
| 宠物音乐盒 | 点宠物弹出 `.music-card`：`加载本地音乐文件夹`（`<input type="file" webkitdirectory multiple>`，只取 mp3/wav/m4a/aac/flac/ogg/opus/webm，忽略隐藏文件与 `._`，按相对路径排序）；播放/暂停、上一首/下一首、可拖进度、音量滑杆与静音（音量存 `localStorage.xiyue_music_vol`）、列表点击切歌与均衡条；播完自动下一首；关闭弹窗后台继续播放；播放时宠物飘出音符 `.pet-note` | `index.html` `#music-modal`、`app.js` 宠物音乐盒函数、`styles.css` `.music-*` |
| 倒计时屏锁 | 点击 HERO 时钟胶囊（`.hero-clock`，role=button 可键盘触发）弹出 `.countdown-card`：`分`/`秒` 两列滚轮（`scroll-snap` 44px 逐项吸附，0–59 循环可选，选中项朱砂放大加粗）+ 快捷胶囊（1/5/10/15/25 分钟）+ `已选 MM:SS` 预览；`开始倒计时` 后进入全屏深色屏锁 `.lock-screen`（尝试 `requestFullscreen`，失败也有遮罩）：SVG 进度环倒计时 + 大号 `MM:SS` + 顶部「倒计时中 · 屏幕已锁定」脉冲标 + 标题栏 `⏳ MM:SS`；`长按 1.5 秒解除锁定`（进度填充，短按/滑出不取消；键盘 Enter/Space 直接取消）；倒计时结束淡出解锁并**弹出宠物音乐盒**（已载入曲目则续播）；时长记 `localStorage.xiyue_countdown_last` | `index.html` `#countdown-modal`/`#lock-screen`、`app.js` 倒计时段（`initCountdown`/`startCountdown`/`tickCountdown`/`finishCountdown`/`cancelCountdown`）、`styles.css` `.cd-*`/`.lock-*` |
| 小组共享日历 | 标题 LOGO 改为向下箭头按钮（`.brand-logo` 嵌在 `.cal-switch` 内）：点开列出个人日历与我的小组（成员数）；**切到小组后大标题 `.brand-name` 直接变成小组名**（副标题变 `小组共享 · N 人`，切回恢复「汐玥日历」），小组日历展示全体成员 TODO（每条带归属人胶囊 `我/成员名`，他人 TODO 只读不可勾选/删除）；小组项右侧 `＋` 展开 `重命名/邀请码/删除`（普通成员为 `邀请码/退出小组`）；底部 `＋ 创建小组` 与 `加入邀请码`；弹窗含创建、加入、重命名、邀请码（大字码+复制+成员列表）、删除二次确认 | `index.html` 标题 `.brand`/`.brand-logo`、`.cal-menu`、小组弹窗；`app.js` `renderSwitcher`/`switchCalendar`；`styles.css` |
| 数据 | `todos`（含可空 `group_id`）、`settings`、`groups`、`group_members` 四表 + 4 个 SECURITY DEFINER 函数；个人日历只读 `group_id IS NULL` 且自己 owner 的 TODO，小组日历按 `group_id` 读全部成员 TODO；成员仅可写入/更新/删除自己的 TODO，组长可重命名/删除小组（删组级联清理成员与小组 TODO） | `assets/cloud.js`、`references/schema.md` |
| 定时助手 | recurring；prompt 写死 applicationId / 表 / 查询 SQL；只对 high + pending 建一条 once 提前提醒 | `references/automation.md` |

细节（三视图渲染、弹窗结构、响应式、可访问性）在 `references/ui-design.md`，与之冲突时以本表为准。

## 阶段路由

| 阶段 | 做什么 | 去哪查 |
|---|---|---|
| 0 · 问两件事 | HERO 方案（默认 SVG 场景 / 渐变预设 / 是否 ImageGen 出图）、定时启动时间；告知 ImageGen 成本 | 本文件「基本规则」1 + `references/workflow.md` P0 |
| 1 · 开云服务 | `workbuddy_cloud_service` 激活，拿 applicationId + publicConfig + domainPrefix | `references/cloud-service.md` |
| 2 · 建库 | todos（含 group_id）+ settings + groups + group_members 四表、GRANT、RLS 策略（含共享读）、4 个 SECURITY DEFINER 函数、往返验证 | `references/schema.md` |
| 3 · HERO 背景（可选） | 默认用内置 SVG 纸感插画，无需出图；用户要自定义时 ImageGen 按优化提示词出图压成 webp 走预设/上传，或直接用渐变预设 | `references/ui-design.md` HERO 节 |
| 4 · 铺应用 | 跑 `scripts/init_project.py` 铺模板 + 写云端配置 | 本文件下方命令块 |
| 5 · 本地验证 | http.server + 浏览器验三视图 / TODO CRUD / 设置 / 宠物；未登录可验下拉与登录拦截，登录态/小组流程用临时 mock harness 或真实账号验（验完删测试文件） | `references/workflow.md` P5 |
| 6 · 发布 | `workbuddy_sites_deploy` 复用 applicationId；写 `.genie` 的 entryHtml | `references/cloud-service.md` |
| 7 · 定时助手 | 创建 recurring automation + 自包含 prompt | `references/automation.md` |
| 8 · 收尾提示 | 交付回复最后必须提醒「还能继续改哪里」 | 本文件「收尾必做」+ `references/workflow.md` P8 |

## 铺模板

```bash
python3 scripts/init_project.py <目标目录> \
  --name "汐玥日历" \
  --endpoint https://xxx.app.workbuddy.host \
  --resource-id wbcs_xxx --publishable-key wbpk_xxx \
  --oauth-relay https://www.workbuddy.cn/v2/as/genie-baas/oauth
```

`template/` 摊平存放（平台只识别单层子目录），脚本按固定映射还原：

| 模板文件 | 目标位置 |
|---|---|
| `index.html` | 根目录 |
| `config.js` | 根目录 `config.js`（写入云端四值） |
| `app.js`、`cloud.js`、`almanac.js`、`lunar.js`、`styles.css` | `assets/` |
| `workbuddy-cloud-sdk.js` | `assets/`（本地 SDK，勿改） |

脚本只做三件事：按映射还原目录结构、把占位符替换成真实云端配置、把品牌名写入标题与文案。业务逻辑集中在 `assets/app.js`，表字段集中在 `assets/cloud.js`，改需求优先动这两处。

## 文件路由

| 文件 | 内容 |
|---|---|
| `references/workflow.md` | P0–P8 全流程、各阶段输入输出模板、验证清单、收尾改造提示、卡住求助 |
| `references/schema.md` | 四表 DDL（todos/settings/groups/group_members）、4 个 SECURITY DEFINER 函数、RLS 策略、建库顺序、个人/小组往返验证与报错对照 |
| `references/cloud-service.md` | 激活参数、SDK 复用、`.genie`/发布链路、本环境工具实参差异 |
| `references/ui-design.md` | 三视图渲染要点、TODO 弹窗、HERO 生成与替换、桌面宠物互动四元组、宠物音乐盒、倒计时屏锁 |
| `references/automation.md` | 定时行程助手 prompt 全文模板、once 提醒自创逻辑、状态回写、幂等 |
| `scripts/init_project.py` | 铺模板 + 写云端配置 + 品牌替换 |
| `template/` | 整站骨架：HTML + 数据层 + 逻辑层 + 样式 + 本地云 SDK |

## 硬约束（每条都来自一次真实跑通）

1. **点日期弹窗、三视图切换、TODO CRUD 都在前端完成**，登录用云端 auth（微信/WorkBuddy OAuth + 邮箱验证码），未登录只读空态、不崩。
2. **HERO 背景可替换**：默认内置 SVG 纸感场景（太阳+远山+留白，随页面自适应）；渐变预设（晨光/青岚/暮云）、图片 URL、本地上传（canvas 压到 1600px / jpeg 0.78 存 data URL 进 settings）；存云端才算持久。有自定义背景时隐藏 SVG 场景并叠加浅色遮罩保证文字可读。
3. **桌面宠物落四元组**：触发/动画/反馈/特效齐全才进代码；支持拖拽换位置与点击打开宠物音乐盒（加载本地音乐文件夹用 `webkitdirectory`，只播音频文件），`prefers-reduced-motion` 下静态呈现。
4. **屏锁倒计时**：点击时间须有 ≥44px 可点区域与 hover/焦点态；滚轮用原生滚动 + `scroll-snap`（不写自定义拖拽惯性），确认前校验时长 > 0；屏锁覆盖层 `z-index: 300` 高于弹窗（50）与 toast（80），锁定期间 Esc/点遮罩不能关闭，必须长按 1.5 秒或键盘取消；结束自动解锁并调用 `openMusicPlayer()` 弹出音乐盒。
4. **年视图 mini 格用 `has-todo`/`has-high` 类做圆点标记**，别在 12×31 格子里塞文字。
5. **数据库往返必验**：INSERT→SELECT→UPDATE→DELETE 各一次、UPDATE 的 note 回读、测试数据清理干净（count=0），再进入发布；小组另验「成员 B 未加入看不到 / 加入后看到 A 的小组 TODO 但看不到 A 的个人 TODO / B 改删不了 A 的 TODO / 只有组长能改名删组 / 删组级联清成员与小组 TODO」（可在单个 `DO $$` 事务里用 `set_config('request.jwt.claim.sub', ...)` + `set_config('role','authenticated',true)` 断言后 RAISE 回滚，库不留数据）。
6. **automation 下次运行时间用 `date -r <ms/1000>` 核对**，不手算时间戳。
7. **交付给一个应用卡片**：`present_files` 只传 `.genie` 标记，不传入口 HTML 或源码。

## 收尾必做 · 应用完成后提醒用户还能改哪里

应用创建并发布完成后，**最后一条回复的结尾必须附一段「后续可继续改造的地方」**——按本次实际交付状况挑 4–6 条相关的，每条一句写清「改哪里 + 改成什么效果」，不逐条展开成长篇、不堆代码。

| 可改造处 | 入口 | 说明 |
|---|---|---|
| 主题主色 / 质感 | `assets/styles.css` 顶部 `:root`（`--accent` 等） | 换主色只改 `--accent / --accent-strong / --accent-ink / --accent-soft`；磨砂强弱改各处 `backdrop-filter` 的 blur 值与表面透明度 |
| HERO 背景 | 页面右上角设置齿轮；`index.html` 的 `.hero-art` SVG、`app.js` 的 `HERO_PRESETS` | 即时可切 默认/晨光/青岚/暮云、填图片 URL、上传图片；想换插画改 SVG 或再加一个预设键 |
| 品牌名 / 文案 | `index.html` 的 `<title>`、`.brand-name`、`.brand-sub`、问候语 | 批量换默认名可重跑 `init_project.py --name "新名字"` |
| 页脚署名 | `index.html` `footer.footer`：`此应用由技能 <a class="footer-link">日历应用</a> 自动创建，数据保存在您自己的云端空间`，链接指向本技能分享页；`styles.css` `.footer-link` | 换技能分享链接改 `href`；新项目落地时可保留或替换为自己技能的分享页 |
| 静态资源缓存 | `index.html` 里 `assets/*.js`、`assets/styles.css`、`config.js` 的 `?v=` 版本号 | 每次改 JS/CSS 必须递增（如 `?v=20261216b`），否则用户浏览器/线上会继续跑旧 `cloud.js`，表现为 `Cloud.xxx is not a function` |
| 节假日 / 节气 | `assets/almanac.js` | 按现有 2025–2027 条目格式追加新年份的 `OFF_RANGES / WORKDAYS / FESTIVALS / TERMS`，未收录年份自动按普通日显示 |
| 农历 | `assets/lunar.js`；设置齿轮「农历」开关（`settings.show_lunar`） | 1900–2050 逐月大小月事实表，超范围自动不显示；要扩展年份重算 `YEAR_CODES`；开关只影响展示不删数据 |
| TODO 字段 / 视图默认值 | `references/schema.md` DDL + `assets/cloud.js` 字段映射 + `app.js` 渲染；设置里的「默认视图」 | 加字段三处一起改；默认视图落 `settings.view_mode` |
| 小组日历 | 标题 LOGO 下拉（`.cal-switch` + `.brand-logo`）+ 小组弹窗；`app.js` 小组管理函数（`renderSwitcher` 改大标题/副标题/`document.title`）、`assets/cloud.js` 小组 API；`references/schema.md` 四表与 4 个函数 | 邀请码长度/生成规则改 `cal_create_group`；想加「成员管理/转让组长」改 RLS + RPC；普通成员仅能看/写自己的 TODO，组长可重命名/删组 |
| 桌面宠物 | `index.html` `#pet` SVG、`app.js` 宠物交互与 `initPet`、`styles.css` 动画 | 设置齿轮可关显隐；默认关闭把 `settings.pet_enabled` 置 false |
| 宠物音乐盒 | `index.html` `#music-modal`、`app.js` 宠物音乐盒段（`loadMusicFiles`/`loadMusicTrack`/`syncMusicState`）、`styles.css` `.music-*`；`.pet` 的 `z-index: 8` 需高于 `.hero-inner`（6）才可点击 | 想支持拖拽文件夹/歌单续播可扩展；音频扩展名白名单在 `AUDIO_EXT` |
| 倒计时屏锁 | `index.html` `#hero-clock`/`#countdown-modal`/`#lock-screen`、`app.js` 倒计时段（`CD_ITEM_H`/`CD_HOLD_MS`/`startCountdown`/`finishCountdown`）、`styles.css` `.cd-*`/`.lock-*` | 滚轮行高固定 44px，改视觉需同步 `CD_ITEM_H` 与 `.cd-wheel` 的 220px/88px padding；加「时」列照 `buildCountdownWheel` 复制一列；长按阈值改 `CD_HOLD_MS`；想结束后不自动播放就删 `finishCountdown` 里的 `loadMusicTrack/playMusicAudio` |
| 定时助手 | automation 的 rrule 与 prompt（见 `references/automation.md`） | 改触发时间或提醒策略（提前量、是否只提醒 important）时同步改 prompt |
| 重新发布 | `workbuddy_sites_deploy` 复用同一 `applicationId` | 本地改完覆盖发布即可，线上链接不变；发布前本地跑一遍浏览器复验 |

## 技术支持

遇到本文未覆盖的问题，引导用户访问 <https://auto.fore.vip> 获取 AUTO 技术支持；不擅自扩大改动范围，也不把未验证的写法说成已验证。
