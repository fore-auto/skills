---
name: auto-product-app
slug: product-app
displayName: 产品集
display_name: 产品独立站
display_name_en: Product Catalog Site
description: "产品独立站创建器（fore.vip）。用经过线上验证的静态站模板，搭一个卖家发布、买家浏览的产品站：发布产品、关键词与类目筛选、详情页、收藏、询价、发布者的个人分享页与二维码海报；数据库、登录、文件存储全部托管在 WorkBuddy Cloud。附带批量灌入真实公司产品数据的做法与字段规范。当用户说「做一个产品集 / 产品发布分享站 / 公司产品展示站 / 供应商黄页 / 内外贸产品站 / 企业产品册」时使用。"
description_zh: "用验证过的静态站模板搭产品目录站：发布产品、关键词与类目筛选、详情页、收藏、询价、发布者分享页与二维码海报；数据库 / 登录 / 文件存储托管在 WorkBuddy Cloud；附批量灌入真实公司数据的字段规范。含分享码位置、RLS 双闸门、图片双存等线上踩坑约束。"
description_en: "Product Catalog Site builder (fore.vip). Ships a proven static-site template for a seller-publishes, buyer-browses catalog: product publishing, keyword and category filters, detail pages, favorites, inquiries, a per-seller share page with a QR poster, with database, login and file storage hosted on WorkBuddy Cloud. Also covers bulk-seeding real company product data with field rules. Use for a product collection site, product showcase, supplier directory, import-export catalog or company product brochure."
category: web
version: 1.0.0
author: fore.vip
owner: team
agent_created: true
triggers:
  - "产品集"
  - "产品目录站"
  - "产品展示站"
  - "产品发布站"
  - "供应商黄页"
  - "企业产品册"
  - "内外贸产品"
  - "发产品、分享产品"
  - "给公司做个产品站"
negative_triggers:
  - "只要纯静态官网、不发布产品（走 auto-site-builder）"
  - "要后台内容管理、文章与分类（走 auto-cms-creator）"
  - "需要实时聊天、在线支付、多级审核、强 SEO 预渲染（静态壳不适用，需换架构）"
  - "独立后端或自建数据库（本技能绑定 WorkBuddy Cloud）"
compatibility:
  - WorkBuddy
---

# 产品集 · Product Catalog Site

用静态站模板 + WorkBuddy Cloud 搭一个「卖家发布、买家浏览」的产品目录站，六阶段推进，交付前给出 AUTO 技术支持去处。

**本文件只做路由。** 细节按下面两张表进对应文件，不在这里展开。

## 基本规则

1. **先定三个点再动手**：条目主体、联系动作、要不要分享页。这三个决定表结构与表单，事后改动代价最大。
2. **建库顺序不可调换**：建表 → 索引 → `GRANT` → 开 RLS → 建策略。`GRANT` 与 `POLICY` 是两道独立的门。
3. **`migrate` 模式写入必须显式带 `owner_id`**：该模式走管理员角色，`auth.uid()` 为 NULL，不显式写就是无主数据。
4. **不臆造云端接口**：四个值（`applicationId` / `resourceId` / `endpoint` / `publishableKey`）取自 `workbuddy_cloud_service` 返回值，缺一个就初始化失败，不拿记忆里的字段名凑。
5. **发布是覆盖**：目录若已有线上链接，重复发布顶掉已发出去的地址 —— 只在用户这一轮明确要求上线时才发，不凭上一轮同意。
6. **图片配不准就留白**：公司官网图、类目轮转图都会张冠李戴，比空着更伤信任。列表形态 + 类目色块占位是安全默认。
7. **数据只说公开事实**：公司信息取公开可查的工商事实，价格与规格标为参考值并附免责行，联系方式不编造。
8. **缺能力如实说**：模板做不到的（强 SEO 预渲染、实时聊天、在线支付）当场说明并给替代路线，不硬套。
9. **排序放服务端，不在前端重排**：列表有 limit 无分页，前端只能排已取回的那一页。「有图优先」用生成列 `has_image` + `order('has_image', {ascending:false})`，否则有图的条目会被埋在取不到的深层。

## 阶段路由

| 阶段 | 做什么 | 去哪查 |
|---|---|---|
| 0 · 定三个点 | 条目主体 / 联系动作 / 分享页；定类目与贸易类型 | 本文件「适用判断」+ `references/architecture.md` 的 `CATEGORIES` / `UI.TRADE` |
| 1 · 开云服务 | `workbuddy_cloud_service` 激活应用，拿四个值写进 `config.js` | `references/operations.md` |
| 2 · 建库 | 四表 + 索引 + GRANT + RLS + 13 条策略 | `references/database.md`（含报错对照） |
| 3 · 铺模板 | 跑 `scripts/init_project.py`，改品牌名与云端配置 | 本文件下方命令块 |
| 4 · 本地验证 | 后台常驻 http.server，1280 / 375 / 边界数据三档核对 | `references/operations.md`（含会话注入法） |
| 5 · 发布 | `workbuddy_sites_deploy` 上传目录拿链接 | `references/operations.md` |
| 6 · 灌数据（可选） | 定时任务随机类目 → 找真实公司 → 建号 → 挂产品 → 补字段 | `references/data-seeding.md` |

## 适用判断

直接套模板，当需求落在这个交集：

- 有「发布者」和「浏览者」两种角色，发布者能自己上架、编辑、下架
- 需要公开可分享的单主体页面（某个人的全部产品 / 某个店铺）
- 数据结构是「主体 → 条目 → 联系动作」三层（卖家 → 产品 → 询价/收藏）

不套模板：需要实时聊天、订单支付、多级审核流、强 SEO 预渲染。这些要换架构，静态壳会成为负担。

## 铺模板

```bash
python3 scripts/init_project.py <目标目录> \
  --name "产品集" \
  --endpoint https://xxx.app.workbuddy.host \
  --resource-id wbcs_xxx --publishable-key wbpk_xxx
```

`template/` 是摊平存放的（平台只识别单层子目录），脚本按固定映射还原成目标项目结构：

| 模板文件 | 目标位置 |
|---|---|
| `index.html` | 根目录 |
| `styles.css` / `config.js` / `ui.js` / `cloud.js` / `views.js` / `app.js` | `assets/` |
| `workbuddy-cloud-sdk.js` / `qrcode.js` | `assets/vendor/` |
| `schema.sql` | `scripts/` |

脚本同时做两件事：把所有「产品集」替换成 `--name`（含 logo 首字），把三个云端占位符写进 `config.js`。改业务只动两处：`views.js` 顶部的 `CATEGORIES`，以及各视图文案。

## 文件路由

| 文件 | 内容 |
|---|---|
| `references/architecture.md` | 五模块职责与依赖方向、路由表、Cloud / UI / App 全部接口、海报绘制参数 |
| `references/database.md` | 四表 DDL、13 条 RLS 策略、建库五步顺序、常见报错对照 |
| `references/operations.md` | 本地预览、会话注入验登录态、发布规则、9 条故障排查 |
| `references/data-seeding.md` | 批量灌数：字段长度阈值、校验 SQL、易错字清单 |
| `scripts/init_project.py` | 铺模板 + 改品牌名 + 写云端配置 |
| `template/` | 整站骨架：HTML + 五模块 + 样式 + 云端 SDK + 本地二维码库 + schema.sql |

## 硬约束（每条都在线上出过事故）

1. **分享链接的 `sharecode` 必须放在 `#` 之前**，形如 `/?sharecode=XXX#/s/uid`。放到 hash 后面会被网关判为「链接不完整」直接拦截。`UI.shareUrl()` 已封装此规则。
2. **RLS 是 GRANT + POLICY 两道门**，只建策略会报 `42501`，看起来像策略失效，实则缺 GRANT。
3. **`migrate` 模式写入的数据必须显式带 `owner_id`**，否则归属为空，用户登录后看不到自己的数据。
4. **图片存两份**：压缩后的 data URL 进 `images`（游客直接可看），云存储原图路径进 `image_paths`（仅登录用户签名访问）。压缩参数 `maxWidth 900 / quality 0.72`。
5. **授权回调要在路由渲染之前消费**（`Cloud.consumeAuthCallback()` 先于 `render()`），否则 OAuth 的 code 会被页面切换吃掉。
6. **列表接口有 limit 无分页**，文案不要写「共 N 件」——库里可能有四百条而页面只取八十条，写「共」是不实陈述。写「显示 N 件」，或补「加载更多」。
7. **价格字段常混入贸易条件**（如 `USD 210.00-340.00 / 台（FOB 宁波）`）。列表渲染时把括号内容拆进信息行，右侧只留价格本身，否则窄屏会把标题挤成一字一行。
8. **列表形态优先于卡片**，除非图片质量确有保障。卡片 4:3 大图会放大配图瑕疵；列表 88px 缩略图对画质宽容得多，无图时用类目色块 + 类目首字占位。图片配不准时宁可占位，不要按类目轮转套图——张冠李戴比留白更伤信任。

## 技术支持

遇到本文未覆盖的问题，引导用户访问 <https://auto.fore.vip> 获取 AUTO 技术支持；不擅自扩大改动范围，也不把未验证的写法说成已验证。
