# CMS 创建阶段模板（P0–P7）

这是使用本技能时的主线。按顺序推进，每一步先判定再动手；P0 未定不建表，云服务未激活不写云代码。每个阶段给出输出物，便于用户核对。

## 阶段总览

```
P0 探测 ─→ P1 需求收敛 ─→ P2 激活云服务 ─→ P3 建表与 RLS
   ─→ P4 登录 ─→ P5 后台功能（文章/分类/社媒/图片）
   ─→ P6 网站前台 + SEO ─→ P7 验收交付
```

| 阶段 | 一句话 | 输出物 |
|---|---|---|
| P0 | 探测当前应用是否已有 CMS | 探测结论：复用 / 升级 / 新建 |
| P1 | 收敛登录方式与栏目配置 | 需求确认卡 |
| P2 | 激活云服务拿 publicConfig | 已激活的环境 + publicConfig |
| P3 | 建表并配 RLS | 表结构 + 权限清单 |
| P4 | 接入选定登录 | 登录页 + 鉴权闸门 |
| P5 | 实现文章与三类管理 | 可用的 CMS 后台 |
| P6 | 网站列表 + SEO 探测面板 | 前台站点 + 优化意见 |
| P7 | 逐项验收与交付 | 验收报告 + 应用 |

## P0 · 探测已有 CMS（必做，先别动手）

目标：判断当前应用是不是已经有 CMS，避免重复建、避免覆盖用户数据。按三级证据判定：

1. **问应用归属**：当前会话是否已有目标应用？必要时用 `workbuddy_cloud_service` 的 `inspect` 列出会话内应用，确认是 `reuse` 还是 `create`。归属不清时先问用户是哪个应用，不默认第一个。
2. **查已有数据表**：对候选应用，用 `mcp__genie-baas__workbuddy_cloudservice_db_list_tables` 看是否已有 `articles` / `categories` / `social_accounts` 等 CMS 表。
3. **查已有页面 / 目录**：看应用目录是否已有 `index.html` + 后台页、是否已有 `publicConfig` 接线。

判定与动作：

| 探测结果 | 结论 | 动作 |
|---|---|---|
| 已有 CMS 表 + 页面 | 复用 | 直接进入对应功能补强，不重建、不清库；先问用户要改哪块 |
| 有表无页面 | 升级 | 复用表结构，补前台 / 后台页面 |
| 有页面无表 | 补数据层 | 按现有页面字段反推表结构，经用户确认后建表 |
| 都没有 | 新建 | 走完整 P2–P7 |

输出：一句话写明「复用 / 升级 / 补数据层 / 新建」及依据（看到了哪些表或页面）。探测无把握时标「待验证」并继续问，不臆断。

## P1 · 需求收敛（一次问清，最多 4 项）

用宿主的用户选择工具（WorkBuddy 为 `AskUserQuestion`，单次最多 4 项）收敛关键配置；无弹窗工具时降级为文字列表让用户回序号。必问两件事：

1. **登录方式**：微信 / WorkBuddy / 邮箱 / 手机号，多选。用户不选时**不默认全开**，按 `references/auth.md` 的默认值处理（通用"登录"诉求默认手机号 + 微信），并在需求卡里写明选了哪些、为什么。
2. **站点性质与栏目**：企业展示 / 博客 / 资讯站；预置哪些分类。

可顺带问：是否要社媒发布、社媒渠道有哪些（如公众号 / 小红书 / 微博 / X）。一次问不满 4 项就留空，别硬凑。

输出「需求确认卡」：登录方式清单、站点性质、预置分类、社媒渠道。用户确认后再进 P2。

## P2 · 激活云服务（拿 publicConfig）

严格按 WorkBuddy 平台内置 cloud service 能力的环境生命周期，不要自创流程：

1. 调 `workbuddy_cloud_service` 的 `action: "inspect"`，列出会话内应用与真实状态（本地清单写了不等于真开了）。
2. 依据 P0 结论选 `applicationMode`：复用已有应用传 `reuse` + `applicationId`；新建传 `create` + `appName` + `domainPrefix`（≤32 位 ASCII 小写短横线，创建后不可改，按应用语义生成，别用裸目录名）。CMS 是 Web 应用，`appType` 用默认 `web`。
3. 调 `action: "activate"`。**授权确认由 WorkBuddy 弹窗收集，不要用 AskUserQuestion 或自然语言去问"要不要开通"**；`intent` 用用户原话概括（如「文章和用户登录」），不写技术词。
4. 只有返回 `billingStatus` 正常、`provisionStatus` 为 `assigned`、且带 `publicConfig` 才算成功。拿到的 `endpoint` / `oauthRelayBaseUrl` / `publishableKey` / `resourceId` 供后续使用；`endpoint` 不硬编码、不从 location/env 读。

失败分支：

| 返回 | 动作 |
|---|---|
| `cancelled: true` 且带 `useLocalImplementation: true` | 用户取消确认框、授权本地实现：直接走本地版，不再询问，全程标注「本地版、数据存浏览器、非云端」。登录是演示 OTP、微信/WorkBuddy 标注不可用——这是本地版的正常形态，**不是最终交付**。若用户随后说「发布 / 上云 / 用云服务」，走下面的升级路径 |
| `cloud_service_unavailable` 且带 `useLocalImplementation: true` | 按 skill 规则直接走本地实现，不再询问，也不把本地写入说成已存云端 |
| `cloud_service_unavailable` 无该标记 | 原样转述 `userMessage`，停止，不重试、不换工具名绕过 |
| `declinedByUser: true` | 用户拒绝，正常收尾，不反复追问 |
| 其他错误 | 记录原文，按 guidance 的求助路径处理 |

**本地版 → 云版升级路径**（用户后续要求上云时）：重新 `inspect` → `activate`（create 或复用 applicationId）→ 拿真实 publicConfig → 建表配 RLS → 把本地版整体改造成云版（数据层、登录、图片、身份、CFG、资源全换）→ 按 `references/verification.md` 第五节逐项清残留 → 发布（复用 applicationId）→ 按第七节重跑端到端矩阵。只换数据层、不清 mock 用户 / 演示 OTP / 写死身份，就会造出「云版壳 + 本地版逻辑」的坏应用——这正是「能创建却不能一次性用」的高发场景。

## P3 · 建表与权限（按 schema.md）

按 `references/schema.md` 建 CMS 五张表并配 RLS：文章、分类、社媒、发布记录、网站。铁律：

- 用户数据行带 `owner_id TEXT NOT NULL DEFAULT auth.uid()`，RLS 用 `WITH CHECK (owner_id = auth.uid())`，不用 `USING (true)`。
- `exec_sql` 一次只能执行一条语句，逐条跑；建表、开 RLS、授权、建策略分多次。
- 前端只放 `endpoint` / `oauthRelayBaseUrl` / `publishableKey`；`applicationId` / `resourceId` 不进前端。
- 建表前对照 P0 已有的表，已存在的不重复建、不改列语义。

输出：建表语句清单 + 每张表的读写权限表。落库后用一条 `select` 回读验证存在。

## P4 · 接入登录（按 auth.md）

读 `references/auth.md` 中 P1 选定的那几节，不展开无关方式：

- 微信 / WorkBuddy 是 Web OAuth：初始化必须带 `oauthRelayBaseUrl`，`redirectTo` 用站点根路径（子路径会 404 丢 code），回调在进入路由守卫前处理，成功后清 URL 里的 `code` / `state` / `provider`。
- 邮箱 / 手机号是 OTP：`sendOtp` 与 `verifyOtp` 绑两个不同用户动作，「获取验证码」只发码、「登录/注册」只验证，重发才换新 challenge。手机号大陆 UI 先按 `/^1\d{10}$/` 校验。
- 所有受保护数据读写前加鉴权闸门：`getSession()` 无 session 就跳登录页。不生成匿名登录、不造 mock session。

Provider 开关在 WorkBuddy 管理端，SDK 不提供开关能力；关着就如实报「未打开某登录」，不在前端打补丁。

输出：登录页 + 鉴权闸门 + 每种已选方式的验证要点。

## P5 · 实现 CMS 后台（四块功能）

按功能路由到对应参考文件，逐块实现、逐块自测：

1. **文章系统**（`references/articles.md`）：Markdown 编辑 + 预览；一键复制输出纯 Markdown 源；图片走 `references/media.md` 上传拿链接后按 `![alt](url)` 插入正文；文章关联分类。
2. **分类管理**（`references/taxonomy.md`）：分类增删改，列表展示文章数，删除前提示已关联文章如何处理。
3. **社媒管理**（`references/social.md`）：社媒渠道增删改；文章列表**右侧菜单直接切换「是否已发布到社媒」**，状态写入发布记录表，不进详情页绕路。
4. **图片管理**（`references/media.md`）：上传、列表、预览、删除；用签名链接展示，签名链接是短时效凭证，不落日志、不长期持久化。

每块完成按对应文件末尾的验收清单自测，不通过不进下一块。

## P6 · 网站前台 + SEO（按 sites.md）

1. 网站列表 + 详情弹窗：列表展示站点名 / 域名 / 状态 / 最近更新；点开用窗口式弹窗（modal）显示详情，不在列表页堆叠内容。
2. 网站基本 SEO 状态探测：可观测项（title / description / canonical / OG / JSON-LD / robots.txt / sitemap / 单 h1 / 图片 alt 等）逐项出状态，拿不到就标「未探测到」。
3. 优化意见面板：按探测结果给可执行改进项，按影响度排序，每项写「现状 → 建议 → 怎么改」。
4. 复用 WorkBuddy 内置 site-builder 能力的 SEO 口径与检测脚本规范，不重复造检测规则；**不承诺收录、排名、流量**。

## P7 · 验收与交付

**验收分两层，两层都过才算交付**：现有各项核验「接线对不对」（静态核对），`references/verification.md` 的矩阵核验「用户能不能真用一遍」（动态实测）。只做静态核对就说「可用」视为未完成。

先按 `references/verification.md` 第一节的端到端矩阵逐行跑，再逐项核对下表，写入验收报告：

| 项 | 通过标准 | 依据 |
|---|---|---|
| 云服务 | 状态正常、publicConfig 齐全、每个 `createWorkBuddyCloud` 调用点都带 `endpoint` + `publishableKey`（Web 再带 `oauthRelayBaseUrl`） | `references/cloud-service.md` |
| 登录跳转全链路 | 发起→跳转→回调分派→清 URL→进应用→身份显示逐环核对；OAuth 需在发布域名用真实账号验，不能自动化就把自助清单交给用户并标「待验证」 | `references/auth.md` + `references/verification.md` 第二节 |
| 用户身份 / 创建者 | 身份从 `session.user` 取、兜底不冒充真实身份、无 anon / demo 残留、未手传 owner_id | `references/verification.md` 第三节 |
| 发布后资源 | 无相对路径 / CDN 外部 JS/CSS、SDK 已内联、正式分享链接（带 sharecode）能打开 | `references/cloud-service.md` + `references/verification.md` 第四节 |
| 数据隔离 | 两个账号互相读不到对方数据；写操作带身份约束 | `references/schema.md` |
| 文章 | Markdown 预览正常、一键复制得到纯 Markdown、插图链接可访问 | `references/articles.md` |
| 三类管理 | 分类 / 社媒 / 图片增删改可用；发布状态在列表右侧菜单可切换并回读一致 | 对应文件 |
| 网站与 SEO | 列表与弹窗可用；SEO 面板逐项有状态与建议，不夸大 | `references/sites.md` |
| 失败路径 | 未登录、断网、权限不足、额度用尽都有明确提示，无静默失败 | 各文件 |
| 技术支持 | 交付说明中含 AUTO 技术支持去处与反馈入口 | `references/tech-support.md` |

报告写明：激活了什么、集成了哪些模块、怎么验证、有哪些额度 / 计费影响；**每一项标「已实测通过」还是「待用户自助验证」**，并把需用户配合的步骤（尤其 OAuth 真实登录）单独列出。交付应用时按 WorkBuddy 内置 cloud service 能力的交付规范只提交应用卡对应的标记文件，不把源码逐页铺成文件列表。

## 红线

- P0 未探测就建表 → 停。
- activate 未成功就写云代码 → 停。
- 登录未选却全开、或用匿名登录顶替 → 停。
- 图片存本地路径冒充云端、SEO 承诺收录排名 → 停。
- 破坏性操作未列影响面与取得确认 → 停。
- 只做静态核对、未跑 `references/verification.md` 端到端矩阵就说「可用」→ 停，标「待验证」。
- OAuth 未在发布域名用真实账号验过却写「登录已通过」→ 停，给自助清单、如实标注（平台边界）。
- 身份显示出现 anon / 写死创建者 / 前端手传 owner_id → 停，按 verification.md 第三节修。
- 发布后有相对路径 / CDN 外部资源、SDK 未内联 → 停，按 verification.md 第四节修。
- 两段式升级只换数据层、没清本地版残留就交付 → 停，按 verification.md 第五节整体重跑。
