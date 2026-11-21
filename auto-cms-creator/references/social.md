# 社媒管理与发布状态（social.md）

两块能力：**社媒渠道管理**（增删改发布渠道）与**文章列表右侧菜单的社媒发布状态操作**。数据落在 `social_accounts` 与 `post_records` 两张表，见 `references/schema.md`。

## 零、铁律

1. 都是用户数据：操作前过 `getSession()` 闸门；`owner_id` 服务端默认值填，前端不传。
2. 发布状态在**文章列表右侧菜单**直接切换，不进详情页绕路；切换后立即回读确认，UI 与库一致。
3. 「站内发布状态」(`articles.status`) 与「社媒发布状态」(`post_records`) 是两件事，互不替代（见 `references/articles.md` 第五节）。
4. 删除社媒渠道是破坏性操作：先看发布记录数，取确认，先清记录再删渠道。
5. `post_records` 用 `(article_id, social_id)` 唯一约束，同一文章 + 同一渠道只有一条记录；写前先查存在，存在走 update，不存在走 insert。

## 一、社媒渠道管理

字段：

| 字段 | 必填 | 说明 |
|---|---|---|
| `platform` | 是 | 平台名：公众号 / 小红书 / 微博 / X / 知乎 等 |
| `account_name` | 是 | 展示用账号名 |
| `account_id` | 否 | 平台侧账号标识（用户自填，不写入长时密钥） |
| `note` | 否 | 备注 |

操作：

- 列表：`.select('*').order('created_at',{ascending:false})`，展示平台 / 账号名 / 已发布文章数。
- 新建：`.insert({ platform, account_name, account_id, note })`。
- 编辑：`.update({...}).eq('id', id)`。
- 删除：先查 `post_records` 中 `social_id` = 当前渠道的记录数 → 列影响面取确认 → 先 `.delete().eq('social_id', id)` → 再删渠道本体。

**凭证边界**：这里只存账号标识与备注，**不存 AppSecret / Token / 密码**等长时密钥。若用户期望「自动发布到平台」，如实说明本技能只记录发布状态、不做平台侧自动发帖（平台授权发布属另一能力，不在此实现），不假装已接入。

## 二、发布状态判定

一篇文章的社媒发布状态由 `post_records` 决定：

- 无记录：未发布到任何渠道。
- 有 `posted` 记录：已发布到对应渠道（可能多个）。
- 有 `pending` / `failed`：待发 / 发布失败，需在 UI 区分显示。

列表查询用聚合一次取回（口径见 `references/schema.md`）：

```sql
SELECT a.*,
  count(pr.id) FILTER (WHERE pr.status = 'posted') AS posted_channels
FROM articles a LEFT JOIN post_records pr ON pr.article_id = a.id
GROUP BY a.id ORDER BY a.updated_at DESC;
```

前端渲染时把 `posted_channels` 映射为状态标签：`0` = 未发布、`>0` = 已发布 N 个渠道（点开菜单看具体渠道）。

## 三、文章列表右侧菜单（核心交互）

每行右侧一个「社媒发布」菜单，展开列出全部社媒渠道，每渠道一个开关 / 勾选：

```
文章《标题》  [站内: 已发布]  [社媒: 已发 2]  ⋯ 社媒发布 ▾
                                  ├─ ☑ 公众号      ✓ 已发布
                                  ├─ ☐ 小红书      未发布
                                  └─ ☑ 微博        ✓ 已发布
```

交互规则：

1. 点开菜单，按 `post_records` 预填每个渠道的当前状态（勾选 = 已 `posted`）。
2. 切换某渠道：
   - 由未发布 → 已发布：先查 `(article_id, social_id)` 是否有记录；无则 `.insert({ article_id, social_id, status:'posted', posted_at: now })`，有则 `.update({ status:'posted', posted_at: now })`。
   - 由已发布 → 未发布：`.update({ status:'pending' })` 或 `.delete()`，二选一（推荐保留记录改 `pending`，便于追溯），全项目口径统一。
3. 写后**回读该行状态**并与 UI 对齐；失败则回滚勾选、给可读提示「发布状态保存失败，请重试」，不静默改 UI 制造已保存假象。
4. 批量切换：支持「一键发布到全部渠道」，逐条写并汇总成功 / 失败数，部分失败明确告知哪些渠道没成功。
5. 不跳详情页、不整页刷新；只更新当前行的状态标签与菜单勾选。

## 四、发布记录字段口径

| `status` | 含义 | UI 显示 |
|---|---|---|
| `posted` | 已发布 | 绿标「已发布」+ 时间 |
| `pending` | 待发布 / 已取消发布 | 灰标「待发布」 |
| `failed` | 发布失败 | 红标「失败」+ note 原因 |

`posted_at` 在切到 `posted` 时刷新为当前时间；`note` 记失败原因或人工备注，不写长时密钥。

## 五、与文章删除 / 分类删除的联动

- 删文章：先列 `post_records` 影响面并确认 → 删记录 → 删文章（`references/articles.md`）。
- 删社媒渠道：先删该渠道的 `post_records` → 再删渠道（第一节）。
- 删分类：不直接动 `post_records`（它按文章关联，文章还在记录就还在）。

## 六、验收清单

- [ ] 社媒渠道增删改可用，列表显示已发布文章数，删除前清记录并确认。
- [ ] 文章列表右侧菜单直接切换发布状态，无需进详情页。
- [ ] 菜单打开时按库内记录预填勾选；切换后回读一致，失败回滚并提示。
- [ ] `(article_id, social_id)` 冲突时走 update 而非 insert，无重复记录。
- [ ] 「一键发布全部渠道」汇总成功 / 失败数，部分失败明确告知。
- [ ] 未存任何平台长时密钥；不做「已自动发帖」的虚假承诺。
- [ ] 未登录时全部操作被拦；RLS 下看不到别人的渠道与发布记录。
