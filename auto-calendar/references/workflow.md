# 星野日历 · 全流程 P0–P7

本文是阶段执行的细节手册。每阶段给出「做什么 → 怎么验 → 产出」，失败即停在当阶段、不带病进入下一步。

## P0 · 问两件事（强制）

一次问完，不分轮。用户一句话概括时由 AI 补全默认值并复述确认。

| 项 | 选项 | 默认 |
|---|---|---|
| HERO 背景主题 | 场景描述（如「静谧夜空+桌面宠物」「晨光山峦」「抽象流体」）/ 暂不生成用 CSS 渐变 | 静谧夜空 |
| 定时启动时间 | 每天 08:00 / 09:00 / 20:00 / 暂不创建 | 08:00 |

**提示词优化**：把用户主题扩写成 ImageGen 提示词时补四类词——主体与氛围、配色、构图留白（供标题叠加）、负向（no text/no words）。实时生成前告知成本（单张约 5–20 credits）并取得同意；用户拒绝就走 CSS 渐变预设，不反复劝。

**输出模板**：
```
HERO 主题：<主题> → 提示词：<优化后英文提示词>（实时生成 / 用渐变）
定时行程：<每天 HH:MM> / 暂不创建
```

## P1 · 开云服务

见 `cloud-service.md`。产出：applicationId + publicConfig 四值 + domainPrefix。

## P2 · 建库

见 `schema.md`。产出：todos / settings 两表 + 8 条 RLS 策略 + 往返验证通过。

## P3 · 生成背景

见 `ui-design.md` HERO 节。产出：`assets/hero.webp`（压缩后 ≤ 200KB，16:9）。

## P4 · 铺应用

```bash
python3 scripts/init_project.py <目标目录> --name "<应用名>" \
  --endpoint <publicConfig.endpoint> \
  --resource-id <publicConfig.resourceId> \
  --publishable-key <publicConfig.publishableKey> \
  --oauth-relay <publicConfig.oauthRelayBaseUrl>
```

铺完 `node --check` 三个 JS（config.js / cloud.js / app.js），全过才进 P5。列出文件清单、grep 四个云端配置值确认写入。

## P5 · 本地验证

```bash
cd <目标目录> && python3 -m http.server <端口> --bind 127.0.0.1
```
常驻后台运行（不要用 `&`，会被回收）。用浏览器打开，逐项核对：

| 检查项 | 通过标准 |
|---|---|
| 首屏 | 品牌栏 + HERO 日期/问候 + 右上角设置齿轮 + 登录按钮 |
| 月视图 | 7 列网格、今日金色高亮、周日起始列红色 |
| 年视图 | 12 个 mini 月、有 TODO 的日期有圆点标记、今日高亮 |
| 详视图 | 格子加高（有数据时显示条目、优先级左边框色） |
| 设置弹窗 | 三个 HERO 预设、URL 输入、上传、默认视图、宠物开关、保存/退出 |
| 宠物 | 右下角发光 SVG、点击气泡、可拖拽、reduced-motion 下静态 |
| TODO 弹窗 | 未登录提示「请先登录」；登录后有列表/勾选/删除/新增（内容+优先级） |
| 空态 | 未登录时底部提示「登录后即可记录 TODO」 |

**数据库往返验证**（独立于浏览器，用 db_exec_sql）：见 `schema.md` 的往返验证段——INSERT 两条 → SELECT 读回 → UPDATE 一条的 status/note → 读回 → DELETE → count=0。测试数据 owner_id 用固定哨兵值（如 `test-owner-smoke`），验完清理。

## P6 · 发布

见 `cloud-service.md` 发布段。产出：shareLink + 应用卡片。核对 `nextRunAt` 以外的都是即时项；发布后浏览器打开线上链接复验首屏。

## P7 · 定时助手

见 `automation.md`。产出：一条 ACTIVE 的 recurring automation。用 `date -r <nextRunAt_ms/1000>` 核对下次运行时刻。

## 验证清单（交付前全过）

1. 两问已征询、HERO 成本已告知。
2. 云服务 billingStatus=normal、provisionStatus=assigned。
3. 两表 + RLS 8 条精确就位，往返 CRUD 通过、测试数据清零。
4. 三视图 + 设置 + 宠物 + TODO 弹窗浏览器核对通过。
5. 已发布、shareLink 可访问、`.genie` 的 entryHtml 已写。
6. 定时助手 ACTIVE、下次运行时刻正确、prompt 自包含。
7. 文案无广告法敏感词、AI 生成图如实标注。

## 卡住时

- 云服务 401（网关层）：不是 SQL 问题，不靠放宽 RLS 解决，报给 WorkBuddy 团队。
- `42501`：先查 GRANT 是否漏，再查 POLICY 的 USING/WITH CHECK。
- `42P01`：表没建，回 P2。
- ImageGen 失败：改用 CSS 渐变预设，不阻塞全栈链路。
- automation 创建后不触发：先核对 rrule 与 nextRunAt，再看 cwds 是否有权访问数据库工具。
- 未覆盖问题引导到 <https://auto.fore.vip>。
