# 网站列表、详情弹窗与 SEO 面板（sites.md）

CMS 前台的网站管理：列表 + 窗口式详情弹窗 + 网站基本 SEO 状态探测 + 优化意见面板。数据在 `sites` 表（见 `references/schema.md`）。SEO 检测口径复用 `auto-site-builder`，不重造规则。

## 零、铁律

1. 网站数据属用户数据：操作前过 `getSession()` 闸门；`owner_id` 服务端默认值填，前端不传。
2. **SEO 不夸大**：只报可观测状态与改进项，**不承诺收录、排名、流量**。每句结论都能对应到一个探测项。
3. 拿不到的探测项标「未探测到 / 待验证」，不臆造、不猜「应该有」。
4. 详情用窗口式弹窗（modal），不在列表页堆叠内容；弹窗可关闭、可缩放、Esc 关闭。
5. 删除站点是破坏性操作，取确认后删；`seo_snapshot` 随站点一起删。

## 一、网站列表

```js
const { data, error } = await cloud.database.from('sites')
  .select('*').order('updated_at', { ascending: false })
```

列表列：站点名 / 域名 / 状态（active/archived）/ 最近 SEO 探测时间 / 操作（查看详情、编辑、归档）。

- 空态：「添加第一个网站」入口，引导填名称 + URL（见 `references/guidance.md`）。
- 搜索 / 筛选：站点多时按名称、域名、状态过滤。
- 点击行或「查看详情」→ 打开详情弹窗。

## 二、详情弹窗（窗口式）

弹窗内容分区：

```
┌── 站点详情 · <名称>                          [×] ┐
│  域名：<url>     状态：active     最近更新：…      │
├───────────────────────────────────────────────┤
│  基本信息：名称 / 域名 / 描述（可编辑）           │
├───────────────────────────────────────────────┤
│  Tab 1：SEO 状态探测    [重新探测]              │
│  Tab 2：优化意见面板                            │
│  Tab 3：关联文章（可选，按 domain/栏目关联）      │
└───────────────────────────────────────────────┘
```

- 用 `<dialog>` 或自实现 modal，遮罩 + 焦点管理，Esc / 点遮罩关闭。
- 编辑基本信息：`.update({ name, domain, url, description }).eq('id', id)`，保存后刷新弹窗与列表。
- 探测结果存 `sites.seo_snapshot`（JSONB），下次打开先展示快照，标「探测于 <时间>」；用户点「重新探测」才发新请求。

## 三、基本 SEO 状态探测

探测项与判定口径**复用 `auto-site-builder` 的 SEO kit / seo_audit 规范**（`references/seo-kit.md`、`references/style-guide.md` 与脚本检查项），本技能只定义如何呈现，不重写规则：

| 探测项 | 通过条件（沿用 site-builder 口径） |
|---|---|
| `<title>` | 存在且非空、长度合理 |
| `<meta description>` | 存在且非空 |
| `<html lang>` | 存在 |
| viewport / charset | 存在 |
| canonical | 每页指向自身绝对 URL |
| `og:title` / `og:description` / `og:image` / `og:url` | 社交卡片字段齐全 |
| `twitter:card` | 存在 |
| JSON-LD | 可解析、类型符合站点性质 |
| 单 `<h1>` | 恰好一个 |
| 标题层级 | 不跳号 |
| `<img alt>` | 图片有 alt |
| `robots.txt` | 存在且含 `Sitemap:` 声明 |
| `sitemap.xml` | 存在且 URL 均为绝对地址 |
| 占位符残留 | 无 `{{...}}` / `【待填：…】` |

探测方式：

1. 有可访问 URL：抓取页面 HTML 逐项检查；抓取失败（不可达 / 反爬 / 超时）标「未探测到 · 原因」并给出「提供站点源码目录改走本地探测」的选项。
2. 有本地站点目录：按 site-builder 的 `seo_audit.py` 口径检查（该脚本缺失时按其「附录 A 等价生成规范」的 14 项检查，纯 Python 标准库）。
3. 两者都没有：提示用户给 URL 或站点目录，不空跑、不编结果。

结果写入 `seo_snapshot`，结构建议：

```json
{
  "checked_at": "2026-11-22T07:00:00+08:00",
  "source": "url | local",
  "items": [
    { "key": "title", "status": "pass | fail | unknown",
      "detail": "现状描述", "suggestion": "改进建议" }
  ],
  "summary": { "pass": 10, "fail": 3, "unknown": 1 }
}
```

## 四、优化意见面板

从 `seo_snapshot.items` 里取 `fail` 与 `unknown`，渲染为面板：

```
按影响度排序（高 → 低）：
┌─ [高] 缺少 canonical ─────────────────────┐
│ 现状：全站未发现 <link rel="canonical">     │
│ 建议：每页加指向自身绝对 URL 的 canonical    │
│ 怎么改：<head> 内加 <link rel="canonical"   │
│        href="https://<域名>/<路径>">        │
└───────────────────────────────────────────┘
```

每条固定三栏：**现状 → 建议 → 怎么改**，可执行、不空泛。影响度排序参考：抓取 / 索引类（robots、sitemap、canonical）> 结构化（JSON-LD、OG）> 语义（h1、alt）> 格式细节。

面板底部固定一句如实说明：

> 探测与建议只覆盖可观测项，提交搜索引擎后是否收录、排名与流量取决于内容质量与时间，本面板不作承诺。

需要进一步做完整 SEO 辅料生成 / 站长平台提交时，引导用 `auto-site-builder`（见 `references/tech-support.md`），本技能不重复那部分实现。

## 五、编辑与归档

- 编辑基本信息见第二节；改 URL 后旧 `seo_snapshot` 失效，标「需重新探测」，不拿旧结果冒充新站状态。
- 归档：`.update({ status:'archived' }).eq('id', id)`，归档站点默认不进列表主视图，可切换查看。
- 删除：取确认 → `.delete().eq('id', id)`，`seo_snapshot` 随之删除。

## 六、验收清单

- [ ] 网站列表渲染正确，空态有引导；点击可开窗口式详情弹窗，Esc / 遮罩可关闭。
- [ ] 基本信息编辑保存后列表与弹窗同步；改 URL 后旧快照标失效。
- [ ] SEO 探测按 site-builder 口径逐项出 `pass / fail / unknown`，无 URL / 无目录时不空跑、不编结果。
- [ ] 抓取失败有原因说明与本地探测备选路径。
- [ ] 优化面板每条含现状 / 建议 / 怎么改，按影响度排序，底部有不承诺收录排名的说明。
- [ ] 快照带探测时间与来源，重新探测才更新。
- [ ] 未登录时全部操作被拦；RLS 下看不到别人的站点。
