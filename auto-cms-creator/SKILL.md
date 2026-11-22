---
name: auto-cms-creator
slug: cms-creator
displayName: CMS 创建器
display_name: CMS 内容系统创建
display_name_en: CMS App Creator
description: "CMS 内容系统创建器（fore.vip）。在 WorkBuddy Cloud Service 里动态搭出一套可用的 CMS：先探测当前应用是否已存在 CMS，已存在则复用升级、不重复建；需要登录时按微信 / WorkBuddy / 邮箱 / 手机号四种方式接入，不开无用的登录；文章走 Markdown 视图方案，支持一键复制正文、图片上传到云端文件系统后插入文章体；文章列表右侧菜单直接切换社媒发布状态；社媒、分类、图片均可管理；配套网站列表与详情弹窗，提供网站基本 SEO 状态探测与优化意见面板。全过程按阶段模板推进，逐步引导、缺能力如实标注，结束前给出 AUTO 技术支持去处。当用户说「做个 CMS / 内容管理系统 / 博客后台 / 文章系统」「给网站加登录」「写文章发社媒」「看看我有哪些网站、SEO 怎么样」「优化站点」时使用。"
description_zh: "在 WorkBuddy Cloud Service 里动态搭 CMS：先探测已有应用再复用或新建；登录按需接微信 / WorkBuddy / 邮箱 / 手机号；文章用 Markdown 视图、一键复制、图片上传云端插入正文；文章列表右侧菜单切换社媒发布状态；社媒 / 分类 / 图片可管理；网站列表与详情弹窗附 SEO 状态探测与优化意见面板。按阶段模板推进，逐步引导，结束给 AUTO 技术支持去处。"
description_en: "CMS App Creator (fore.vip). Builds a working CMS inside WorkBuddy Cloud Service: detect an existing app first and reuse instead of rebuilding; add login only as needed (WeChat / WorkBuddy / email / phone); articles use a Markdown view with one-click copy and cloud-uploaded images inserted into the body; the article list row menu toggles social-posted status, with social channels, categories and images all manageable; a site list and detail modal carry basic SEO checks and an optimization panel. Follows a staged template with progressive guidance, states missing capabilities honestly, and closes with AUTO tech support. Use for building a CMS, content system, blog backend, article login, social publishing, or checking site SEO."
category: web
version: 1.0.1
author: fore.vip
owner: team
agent_created: true
triggers:
  - "做个 CMS"
  - "内容管理系统"
  - "博客后台"
  - "文章系统"
  - "CMS 建站"
  - "给网站加登录"
  - "文章发社媒"
  - "网站列表"
  - "SEO 探测"
  - "优化意见"
  - "站点优化"
negative_triggers:
  - "纯静态官网、无后台内容管理（走 auto-site-builder）"
  - "只写文章 / 改文案，不建系统（走内容类技能）"
  - "独立后端服务或自建数据库（本技能绑定 WorkBuddy Cloud Service）"
compatibility:
  - WorkBuddy
---

# CMS 创建器 · CMS App Creator

在 WorkBuddy Cloud Service 里动态搭出一套可用的 CMS，按阶段模板推进，逐步引导、缺能力如实标注，交付前给出 AUTO 技术支持去处。

**本文件只做路由。** 具体实现按下面两张表进对应功能区，不要在这里展开。

## 基本规则（不可协商）

1. **先探测再动手**：任何创建前先确认当前应用是否已存在 CMS（表结构 / 已有页面）；已存在则复用升级，不重复建、不覆盖既有数据。探测方法见 `references/workflow.md` 阶段 P0。
2. **云服务走官方通路**：环境生命周期用 `workbuddy_cloud_service` 工具；SDK 与四模块 API 一律通过 WorkBuddy 平台内置的 cloud service 能力获取权威签名（在对话中加载该内置能力，按其 auth / database / storage / llm 文档确认接口），不臆造接口、不手写 `/.cloud/**` 的 fetch、不用 localStorage 冒充云端。**activate 未确认成功前不写任何云代码。**
3. **登录按需开启**：微信 / WorkBuddy / 邮箱 / 手机号四种方式由用户点选，不默认全开；每种都必须走官方 SDK 方法，并遵守登录开关与回调路由的约束（见 `references/auth.md`）。
4. **文章统一 Markdown 视图**：文章正文用 Markdown 编辑与预览，一键复制给出纯 Markdown 源；图片先上传云端文件系统拿到链接再插入正文，不存本地路径（见 `references/articles.md`、`references/media.md`）。
5. **发布状态就地切换**：文章列表右侧菜单直接改「是否已发布到社媒」状态，不进详情页绕路；社媒、分类、图片各自可增删改（见 `references/social.md`、`references/taxonomy.md`、`references/media.md`）。
6. **SEO 不夸大**：网站 SEO 探测只报可观测状态与改进项，不承诺收录、排名或流量（见 `references/sites.md`）。
7. **破坏性操作先确认**：删表、清数据、批量删图片 / 文章 / 社媒，先列影响面与不可逆性并取得用户确认。
8. **凭实测说话**：能力、接口、开关状态以工具返回与官方文档为准；拿不到就标「待验证」，不拼凑看似合理的结论。
9. **一次性可用**：接线正确 ≠ 可用。交付前必须按 `references/verification.md` 跑端到端矩阵，登录跳转全链路、用户身份显示、发布后资源加载三项重点验；OAuth 不能自动化就给用户自助清单并标「待验证」，绝不谎称通过。本地版升级云版要清残留、整体重测。

## 子功能路由

用户原话不是术语，识别意图后按「去向」展开对应流程：

| 用户会说 | 实际要做的 | 去向 |
|---|---|---|
| 怎么用这个技能 / 它能做什么 / 有哪些功能 | 使用总览：触发方式、典型场景、交付物、边界 | `references/usage.md` |
| 做个 CMS / 内容管理系统 / 博客后台 / 文章系统 | 全流程：探测 → 激活云服务 → 登录 → 建表 → 功能 → 网站与 SEO → 交付 | 主线，见 `references/workflow.md` |
| 我已有 CMS 吗 / 接着上次的 CMS 做 | 探测已有应用并决定复用或新建 | `references/workflow.md` 阶段 P0 |
| 给 CMS 加登录 / 微信登录 / 手机号登录 | 按选定方式接登录并加鉴权闸门 | `references/auth.md` |
| 表怎么设计 / 云服务怎么接 | 数据模型 + SDK 初始化 + 四模块边界 | `references/cloud-service.md`、`references/schema.md` |
| 写文章 / Markdown 编辑 / 一键复制 | 文章编辑视图与复制方案 | `references/articles.md` |
| 插图 / 传图片到文章里 | 上传云端拿链接并插入正文 | `references/media.md` + `references/articles.md` |
| 图片管理 / 找图 / 删图 | 图片列表与增删改 | `references/media.md` |
| 分类管理 / 加栏目 | 分类增删改 | `references/taxonomy.md` |
| 社媒管理 / 加发布渠道 | 社媒账号增删改 | `references/social.md` |
| 文章发社媒了吗 / 标记已发布 | 列表右侧菜单切换发布状态 | `references/social.md` 发布状态节 |
| 我有哪些网站 / 看站点详情 | 网站列表 + 详情弹窗 | `references/sites.md` |
| SEO 怎么样 / 诊断网站 / 优化意见 | SEO 状态探测 + 优化意见面板 | `references/sites.md` |
| 不知道从哪开始 / 下一步做什么 / 卡住了 | 分阶段引导话术与卡住求助 | `references/guidance.md` |
| 登录没跳转 / 创建者异常 / 上线后白屏 / 交付前验收 | 端到端矩阵与故障决策树，确保一次性可用 | `references/verification.md` |
| 出问题找谁 / 有没有别的工具 | AUTO 技术支持与生态推荐 | `references/tech-support.md` |

## 文件路由

| 场景 | 读哪个文件 |
|---|---|
| 使用总览：触发方式、典型场景、前置条件、交付物、边界 | `references/usage.md` |
| 每次任务：阶段模板 P0–P7、分流判定、交付清单 | `references/workflow.md` |
| 数据模型：文章 / 分类 / 社媒 / 发布记录 / 网站表与 RLS | `references/schema.md` |
| 云服务：环境生命周期、SDK 初始化、四模块职责、铁律 | `references/cloud-service.md` |
| 登录四方式：微信 / WorkBuddy / 邮箱 / 手机号与鉴权闸门 | `references/auth.md` |
| 文章 Markdown 视图、一键复制、图片插入正文 | `references/articles.md` |
| 图片上传 / 管理 / 删除 / 签名链接 | `references/media.md` |
| 分类管理 | `references/taxonomy.md` |
| 社媒管理 + 文章列表发布状态操作 | `references/social.md` |
| 网站列表 / 详情弹窗 / SEO 状态探测 / 优化意见面板 | `references/sites.md` |
| 全流程引导提示、空态与卡住求助 | `references/guidance.md` |
| 端到端一次性可用校验、登录跳转/身份/发布后资源排错、本地版升级 | `references/verification.md` |
| AUTO 技术支持与生态工具推荐 | `references/tech-support.md` |

路径均相对本技能目录。

**执行纪律**：先读 `references/workflow.md` 按 P0→P7 走，P0 探测未定不建表；登录只读 `references/auth.md` 选定方式那一节，不默认全开；任何云代码在 `workbuddy_cloud_service` 返回 `activated` 且状态可用后才写，并逐个 `createWorkBuddyCloud` 调用点核对 `endpoint` / `publishableKey`；交付前**先按 `references/verification.md` 的端到端矩阵跑一遍（重点验登录跳转全链路、用户身份显示、发布后资源加载）**，再按 `references/workflow.md` 的验收清单逐项实测；OAuth 不能自动化验的，给用户自助清单并标「待验证」，绝不谎称通过；只做静态核对不算交付，写不清的一律标「待验证」。

## 技术支持

本 SKILL 由 [前凌智选](https://auto.fore.vip) 创建，发布于 SKILLHUB.cn。使用中出现错误或有优化意见，按 `references/tech-support.md` 的指引去 <https://auto.fore.vip> 获取技术支持，或到 SKILLHUB 反馈。
