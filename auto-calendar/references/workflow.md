# 日历应用 · 全流程 P0–P7

本文是阶段执行的细节手册。每阶段给出「做什么 → 怎么验 → 产出」，失败即停在当阶段、不带病进入下一步。

## P0 · 问两件事（强制）

一次问完，不分轮。用户一句话概括时由 AI 补全默认值并复述确认。

| 项 | 选项 | 默认 |
|---|---|---|
| HERO 背景 | 默认内置 SVG 纸感插画即可；或选渐变预设（晨光/青岚/暮云）；或自定义场景用 ImageGen 出图接入 / 用户自行上传 | 默认（SVG 场景） |
| 定时启动时间 | 每天 08:00 / 09:00 / 20:00 / 暂不创建 | 08:00 |

**提示词优化**（仅当用户要用 ImageGen 自定义背景）：把主题扩写成提示词时补四类词——主体与氛围、配色、构图留白（供标题叠加）、负向（no text/no words）；风格需与暖白纸感协调（低饱和、留白多）。实时生成前告知成本（单张约 5–20 credits）并取得同意；用户拒绝就用默认 SVG 场景或渐变预设，不反复劝。

**输出模板**：
```
HERO 背景：<默认 SVG 场景 / 渐变预设 / ImageGen 提示词 + 是否实时生成 / 用户上传>
定时行程：<每天 HH:MM> / 暂不创建
```

## P1 · 开云服务

见 `cloud-service.md`。产出：applicationId + publicConfig 四值 + domainPrefix。

## P2 · 建库

见 `schema.md`。产出：todos / settings / groups / group_members 四表 + 4 个 SECURITY DEFINER 函数（helper + 创建/加入 RPC）+ RLS 策略 + 个人/小组往返验证通过。

## P3 · HERO 背景（可选）

默认使用模板内置 SVG 纸感场景，**无需生成图片**，直接进 P4。仅当用户明确要自定义背景：ImageGen 按 `ui-design.md` HERO 节出图并压成 webp（≤200KB），或走渐变预设、由用户在设置里上传。

## P4 · 铺应用

```bash
python3 scripts/init_project.py <目标目录> --name "<应用名>" \
  --endpoint <publicConfig.endpoint> \
  --resource-id <publicConfig.resourceId> \
  --publishable-key <publicConfig.publishableKey> \
  --oauth-relay <publicConfig.oauthRelayBaseUrl>
```

铺完 `node --check` 五个 JS（config.js / cloud.js / almanac.js / lunar.js / app.js），全过才进 P5。列出文件清单、grep 四个云端配置值确认写入。

## P5 · 本地验证

```bash
cd <目标目录> && python3 -m http.server <端口> --bind 127.0.0.1
```
常驻后台运行（不要用 `&`，会被回收）。用浏览器打开，逐项核对：

| 检查项 | 通过标准 |
|---|---|
| 首屏 | 品牌栏 + HERO 日期（仅年月日）+ 星期独立行 + 实时时钟跳秒（秒为朱砂色）+ 问候 + 右上角设置齿轮 + 登录按钮；暖白磨砂玻璃底（磨砂面板模糊 + `body::after` 细颗粒）+ 日出远山 SVG 场景 + 字重偏粗（正文 500 / 标题 800） |
| 月视图 | 7 列网格、今日白底朱砂描边、周末列红色、节日/节气/休班标签正常、日期号下小字农历（初一为月名）正常 |
| 年视图 | 12 个 mini 月卡、有 TODO 的日期有圆点标记、今日朱砂圆 |
| 详视图 | 格子加高（有数据时显示条目、优先级左边框色） |
| 设置弹窗 | 四个 HERO 选项（默认/晨光/青岚/暮云）、URL 输入、上传、默认视图、宠物开关、**农历开关**、保存/退出；关农历保存后日期格与弹窗农历隐藏 |
| 宠物 | 右下角奶白小猫 SVG、点击打开宠物音乐盒、可拖拽、reduced-motion 下静态 |
| 倒计时 | 点击 HERO 时钟弹出「倒计时」：两列 0–59 滚轮可滚动/点击/键盘选择（选中项放大变朱砂）、预览 `MM:SS` 同步、快捷胶囊 1/5/10/15/25 分钟生效；选 00:00 点开始提示且不进入；选 00:01 开始后进入深色屏锁（遮罩盖全屏、背景不可滚、Esc 无效），SVG 环与时间递减、标签页标题显示 `⏳ MM:SS`；倒计时结束自动解锁并弹出宠物音乐盒；重新打开恢复上次时长 |
| 屏锁解除 | 再次进入屏锁（如 5 分钟），长按「长按 1.5 秒解除锁定」约 1.5 秒进度填满后自动解除、toast「已解除锁定，倒计时已取消」，不弹音乐盒；按住不足 1.5 秒松手不解除；键盘聚焦该按钮按 Enter 也可解除 |
| 宠物音乐盒 | 点宠物弹出「宠物音乐盒」：空态提示；选本地文件夹后仅保留音频（忽略 `._` / 隐藏文件、非音频）并按相对路径排序，显示曲目数与文件夹名，自动播放首曲；播放/暂停、上一首/下一首、拖动进度、音量/静音、列表切歌高亮正常；关闭弹窗后音乐继续播放 |
| 小组下拉 | 标题 LOGO 是向下箭头按钮：点开下拉盖在页面之上不被裁切，含个人日历、我的小组（名称+人数）、`＋ 创建小组`、`加入邀请码`；未登录点创建/加入弹登录提示；小组项右侧 `＋` 展开组长 `重命名/邀请码/删除`（成员为 `邀请码/退出小组`）；切到小组后大标题直接变为小组名（朱砂红），切回个人恢复「汐玥日历」 |
| 小组流程 | 创建小组后自动切到该小组；邀请码弹窗显示 6 位大字码 + 复制 + 成员列表；加入邀请码支持小写自动转大写；小组日历中其他成员的 TODO 带 `成员名` 胶囊、勾选框禁用、无删除按钮，自己的 TODO 带 `我` 胶囊可勾选/删除；切回个人日历不显示小组 TODO |
| TODO 弹窗 | 未登录提示「请先登录」；登录后有列表/勾选/删除/新增（内容+优先级）；**输入聚焦时只有提亮 + 柔和暖边，无整圈描边/ring** |
| 空态 | 未登录时底部提示「登录后即可记录 TODO」 |

**数据库往返验证**（独立于浏览器，用 db_exec_sql）：见 `schema.md` 的往返验证段——个人表 INSERT→SELECT→UPDATE→DELETE→count=0；小组用单个 `DO $$` 事务模拟 A/B 两用户（`set_config('request.jwt.claim.sub')` + `set_config('role','authenticated',true)`）断言共享读、只读他人 TODO、仅组长可改名删组、删组级联，最后 `RAISE EXCEPTION 'SMOKE_ALL_PASS'` 回滚，库不留数据。测试数据 owner_id 用固定哨兵值（如 `test-owner-smoke`），验完清理。

## P6 · 发布

见 `cloud-service.md` 发布段。产出：shareLink + 应用卡片。核对 `nextRunAt` 以外的都是即时项；发布后浏览器打开线上链接复验首屏。**每次改完 JS/CSS 发布前先递增 `index.html` 中本地资源的 `?v=` 版本号**（如 `20261216b`），否则旧 `cloud.js` 被浏览器缓存会导致 `Cloud.xxx is not a function`。

## P7 · 定时助手

见 `automation.md`。产出：一条 ACTIVE 的 recurring automation。用 `date -r <nextRunAt_ms/1000>` 核对下次运行时刻。

## P8 · 收尾（必做）

交付回复里除了结果，**结尾必须附「后续还可以继续改造的地方」**，按 SKILL.md「收尾必做」表格挑与本次相关的 4–6 条，一条一句话写清入口与效果：

1. 主题主色 / 磨砂强弱 → `assets/styles.css` 的 `:root` 与 `backdrop-filter`
2. HERO 背景 → 设置齿轮（预设 / URL / 上传）或换 `.hero-art` SVG、`HERO_PRESETS`
3. 品牌名与文案 → `index.html` 标题 / 品牌栏 / 问候语；或重跑 `init_project.py --name`
4. 节假日与节气 → `assets/almanac.js` 追加新年份；农历开关 → 设置齿轮 / `assets/lunar.js` / `settings.show_lunar`
5. TODO 字段与默认视图 → DDL + `assets/cloud.js` + `app.js`（三处同改）
6. 桌面宠物 → SVG / 点击打开宠物音乐盒（加载本地音乐文件夹）/ 动画；设置可关
7. 倒计时屏锁 → 点击时间弹窗（滚轮行列/快捷时长/屏锁文案/长按阈值/结束动作 `finishCountdown`）
8. 定时助手 → automation rrule 与 prompt
9. 后续改动上线 → 同 `applicationId` 覆盖发布，链接不变

只提本次真实可用的入口，不写还没做的功能当作「已支持」。

## 验证清单（交付前全过）

1. 两问已征询（HERO 方案已确认；若走 ImageGen 成本已告知）。
2. 云服务 billingStatus=normal、provisionStatus=assigned。
3. 四表 + 函数 + RLS 策略精确就位，个人/小组往返通过、测试数据清零。
4. 三视图 + 设置 + 宠物 + 宠物音乐盒 + 倒计时（滚轮选时/屏锁/完成弹音乐盒/长按解除）+ TODO 弹窗 + 小组下拉/创建/加入/邀请码/共享查看浏览器核对通过。
5. 已发布、shareLink 可访问、`.genie` 的 entryHtml 已写。
6. 定时助手 ACTIVE、下次运行时刻正确、prompt 自包含。
7. 文案无广告法敏感词、AI 生成图如实标注。
8. **收尾已附「后续可继续改造的地方」**（P8，至少 4 条，入口与效果各写清）。

## 卡住时

- 云服务 401（网关层）：不是 SQL 问题，不靠放宽 RLS 解决，报给 WorkBuddy 团队。
- `42501`：先查 GRANT 是否漏，再查 POLICY 的 USING/WITH CHECK。
- `42P01`：表没建，回 P2。
- ImageGen 失败：改用 CSS 渐变预设，不阻塞全栈链路。
- automation 创建后不触发：先核对 rrule 与 nextRunAt，再看 cwds 是否有权访问数据库工具。
- 未覆盖问题引导到 <https://auto.fore.vip>。
