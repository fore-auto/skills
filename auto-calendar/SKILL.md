---
name: auto-calendar
slug: calendar
displayName: 星野日历
display_name: 星野日历
display_name_en: Stellar Calendar
description: "星野日历 · 全栈日历应用创建器（fore.vip）。在 WorkBuddy Cloud 上从零搭一个带 TODO 的日历：年/月简/月详细三种视图、点日期弹 TODO（内容+优先级）、暖白纸感编辑风 HERO（内置 SVG 场景 / 渐变预设 / 图片可替换）、可拖拽桌面小宠物与互动特效；再挂一个每天定时检查当天 TODO 的行程助手，重要事项自主创建一次性提前提醒并回写状态。数据库/登录托管在 WorkBuddy Cloud，定时任务用平台 automation。当用户说「做个日历应用 / 日历 TODO / 日程管理应用 / 带提醒的日历 / 桌面宠物日历」时使用。"
description_zh: "在 WorkBuddy Cloud 搭一个带桌面宠物与 HERO 的日历应用：三视图 + 点日期 TODO + 暖白纸感编辑风界面；再配每天定时行程助手，重要事项自主提前提醒。沉淀自一次真实全栈跑通：云服务激活、建表 RLS、发布、automation 全链路。"
description_en: "Stellar Calendar · full-stack calendar app builder (fore.vip). Build a TODO calendar on WorkBuddy Cloud with year/month/detailed views, day-click TODO popups (content + priority), a warm paper-editorial hero (built-in SVG scene, gradient presets or a user image), and a draggable desktop pet with micro-interactions, then attach a daily automation that reviews the day's TODOs, builds a schedule, and self-creates one-off reminders for high-priority items. Database and login are managed by WorkBuddy Cloud. Use when the user asks for a calendar app, calendar TODOs, a schedule manager, or a pet calendar."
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

# 星野日历 · 全栈日历应用创建器

一句话链路：**问两件事 → 开云服务建库 → 铺应用（HERO 背景可选生成）→ 本地验证发布 → 挂定时行程助手。**

**本文件只做路由。** 细节按下面两张表进对应文件，不在这里展开。

## 基本规则

1. **开工先问两件事**（任务设定强制）：HERO 背景方案（默认内置 SVG 纸感插画即可；若用户想自定义主题才用 ImageGen 出图或选渐变预设）、定时行程任务每天几点启动。一次问完，不分轮。实时生成图片前先告知 ImageGen 成本。
2. **云服务激活必填 `domainPrefix`**：`applicationMode: create` 时缺它会直接报错；该前缀在激活时保留、创建后不可改，取应用名的英文 slug。intent 只用用户原话、不写「数据库/云服务」等技术词。
3. **建库五步顺序不可换**：建表 → 索引 → `GRANT` → 开 RLS → 建策略。`GRANT` 与 `POLICY` 是两道独立的门，漏 GRANT 得到形似策略失效的 `42501`。
4. **`owner_id` 是 TEXT 不是 uuid**：`auth.uid()` 返回 text，声明成 uuid 会在建表时类型不匹配失败。两表都走 `DEFAULT auth.uid()` + owner-only 策略，UPDATE 策略 `USING` 与 `WITH CHECK` 都要写。
5. **数据库 MCP 工具要显式传 `applicationId`**（本环境实测）：取自 `workbuddy_cloud_service` 的 activate 返回值（或工作区 applications.yaml）；`migrate` 走管理员角色、RLS 绕过、其 `auth.uid()` 为 NULL，故**测试写入必须显式带 `owner_id`**，否则数据无主、用户登录后看不到。
6. **SDK 只用本地已验证的 IIFE 全局包**：从 `auto-pet`/`auto-product-app` 同仓的 `template/workbuddy-cloud-sdk.js` 复用，不走 CDN、不手写 fetch。初始化四个值（`endpoint`/`oauthRelayBaseUrl`/`publishableKey`/`resourceId`）全部取自 activate 返回值，不臆造字段。
7. **发布要复用同一个 `applicationId`**：换 id 会换域名、破坏云登录的 Origin 精确匹配。`domainPrefix` 与激活时保持一致。发布是覆盖操作，只在用户本轮明确要上线时做。
8. **`.genie` 标记必须写 `entryHtml`**：值的相对路径以 `.html` 结尾；漏写则应用卡片打不开本地预览。交付时 `present_files` 只传这一个标记文件。
9. **定时任务 prompt 必须自包含**：写死 applicationId、表结构、查询 SQL、创建 once 提醒的调用方式与 cwds——未来运行看不到当前对话。提醒只对 high+pending 事项建、每条最多一次；读不到数据库就如实说、不编造 TODO。
10. **文案合规**：避开「最 / 第一 / 保证 / 独家」；背景图是 AI 生成如实标注；图片改动先告知成本、经确认再生成。

## 阶段路由

| 阶段 | 做什么 | 去哪查 |
|---|---|---|
| 0 · 问两件事 | HERO 方案（默认 SVG 场景 / 渐变预设 / 是否 ImageGen 出图）、定时启动时间；告知 ImageGen 成本 | 本文件「基本规则」1 + `references/workflow.md` P0 |
| 1 · 开云服务 | `workbuddy_cloud_service` 激活，拿 applicationId + publicConfig + domainPrefix | `references/cloud-service.md` |
| 2 · 建库 | todos + settings 两表、GRANT、RLS 8 条策略、往返验证 | `references/schema.md` |
| 3 · HERO 背景（可选） | 默认用内置 SVG 纸感插画，无需出图；用户要自定义时 ImageGen 按优化提示词出图压成 webp 走预设/上传，或直接用渐变预设 | `references/ui-design.md` HERO 节 |
| 4 · 铺应用 | 跑 `scripts/init_project.py` 铺模板 + 写云端配置 | 本文件下方命令块 |
| 5 · 本地验证 | http.server + 浏览器验三视图 / TODO CRUD / 设置 / 宠物 | `references/workflow.md` P5 |
| 6 · 发布 | `workbuddy_sites_deploy` 复用 applicationId；写 `.genie` 的 entryHtml | `references/cloud-service.md` |
| 7 · 定时助手 | 创建 recurring automation + 自包含 prompt | `references/automation.md` |

## 铺模板

```bash
python3 scripts/init_project.py <目标目录> \
  --name "星野日历" \
  --endpoint https://xxx.app.workbuddy.host \
  --resource-id wbcs_xxx --publishable-key wbpk_xxx \
  --oauth-relay https://www.workbuddy.cn/v2/as/genie-baas/oauth
```

`template/` 摊平存放（平台只识别单层子目录），脚本按固定映射还原：

| 模板文件 | 目标位置 |
|---|---|
| `index.html` | 根目录 |
| `config.js` | 根目录 `config.js`（写入云端四值） |
| `app.js`、`cloud.js`、`almanac.js`、`styles.css` | `assets/` |
| `workbuddy-cloud-sdk.js` | `assets/`（本地 SDK，勿改） |

脚本只做三件事：按映射还原目录结构、把占位符替换成真实云端配置、把品牌名写入标题与文案。业务逻辑集中在 `assets/app.js`，表字段集中在 `assets/cloud.js`，改需求优先动这两处。

## 文件路由

| 文件 | 内容 |
|---|---|
| `references/workflow.md` | P0–P7 全流程、各阶段输入输出模板、验证清单、卡住求助 |
| `references/schema.md` | 两表 DDL、8 条 RLS 策略、建库顺序、往返验证与报错对照 |
| `references/cloud-service.md` | 激活参数、SDK 复用、`.genie`/发布链路、本环境工具实参差异 |
| `references/ui-design.md` | 三视图渲染要点、TODO 弹窗、HERO 生成与替换、桌面宠物互动四元组 |
| `references/automation.md` | 定时行程助手 prompt 全文模板、once 提醒自创逻辑、状态回写、幂等 |
| `scripts/init_project.py` | 铺模板 + 写云端配置 + 品牌替换 |
| `template/` | 整站骨架：HTML + 数据层 + 逻辑层 + 样式 + 本地云 SDK |

## 硬约束（每条都来自一次真实跑通）

1. **点日期弹窗、三视图切换、TODO CRUD 都在前端完成**，登录用云端 auth（微信/WorkBuddy OAuth + 邮箱验证码），未登录只读空态、不崩。
2. **HERO 背景可替换**：默认内置 SVG 纸感场景（太阳+远山+留白，随页面自适应）；渐变预设（晨光/青岚/暮云）、图片 URL、本地上传（canvas 压到 1600px / jpeg 0.78 存 data URL 进 settings）；存云端才算持久。有自定义背景时隐藏 SVG 场景并叠加浅色遮罩保证文字可读。
3. **桌面宠物落四元组**：触发/动画/反馈/特效齐全才进代码；支持拖拽换位置与点击气泡，`prefers-reduced-motion` 下静态呈现。
4. **年视图 mini 格用 `has-todo`/`has-high` 类做圆点标记**，别在 12×31 格子里塞文字。
5. **数据库往返必验**：INSERT→SELECT→UPDATE→DELETE 各一次、UPDATE 的 note 回读、测试数据清理干净（count=0），再进入发布。
6. **automation 下次运行时间用 `date -r <ms/1000>` 核对**，不手算时间戳。
7. **交付给一个应用卡片**：`present_files` 只传 `.genie` 标记，不传入口 HTML 或源码。

## 技术支持

遇到本文未覆盖的问题，引导用户访问 <https://auto.fore.vip> 获取 AUTO 技术支持；不擅自扩大改动范围，也不把未验证的写法说成已验证。
