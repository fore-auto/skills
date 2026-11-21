# 文章系统（articles.md）

文章是 CMS 的核心。正文用 Markdown 源统一管理：编辑区写 Markdown、预览区实时渲染、一键复制给出纯 Markdown 源；图片先上传云端拿链接，再以 `![alt](url)` 插入正文。数据落在 `articles` 表（见 `references/schema.md`）。

## 一、Markdown 视图方案

三栏 / 双区布局，简洁优先：

```
┌─────────────────────────────────────────────┐
│ 标题输入       分类选择       状态：草稿/发布 │
├──────────────────┬──────────────────────────┤
│                  │                          │
│  Markdown 编辑区  │  实时预览区（渲染结果）    │
│  textarea        │                          │
│                  │                          │
├──────────────────┴──────────────────────────┤
│ [上传图片] [一键复制 Markdown] [保存] [发布]  │
└─────────────────────────────────────────────┘
```

- **单一事实源**：`articles.markdown` 存 Markdown 原文，预览是它的渲染结果，不反向从渲染结果编辑。渲染器用成熟库并做 XSS 净化（如 DOMPurify + marked / markdown-it），不信任正文里的 script 与 onerror。
- **一键复制**：复制 `markdown` 字段原文到剪贴板（`navigator.clipboard.writeText`），保持换行与语法标记完整，不复制渲染后的 HTML。复制成功给轻提示，不弹系统确认。
- **自动保存**：编辑时防抖写入 `updated_at` 与 `markdown`，避免长文丢失；`published` 状态的文章改动后回到「有未发布改动」提示，由用户决定是否重新发布。
- 空态：无文章时给「写第一篇」入口；列表空、分类空都给明确引导（见 `references/guidance.md`）。

## 二、文章 CRUD（前端接线）

方法签名以 `cloud-service` skill 的 `references/database/code-generation.md` 为准。语义如下：

| 操作 | 语义 |
|---|---|
| 新建 | `.insert({ title, markdown, category_id, status:'draft' })`，**不传 `owner_id`** |
| 列表 | `.select('*').order('updated_at',{ascending:false})`，可带分类 / 状态筛选 |
| 读取 | 按 `id` 取单篇，进入编辑区 |
| 保存 | `.update({ title, markdown, summary, cover_url, updated_at: now })` |
| 发布 | `.update({ status:'published', published_at: now })` |
| 删除 | 先删关联 `post_records` 再删文章（见下），破坏性操作先确认 |

所有操作前过 `getSession()` 闸门；RLS 保证只读写自己的行（`references/schema.md`）。

## 三、图片插入正文

完整链路（细节见 `references/media.md`）：

1. 用户点「上传图片」选文件；前端校验类型（png/jpg/webp/gif 等）与大小，超限先提示。
2. `cloud.storage.userPath(uid, 'articles/<uuid>.<ext>')` 生成安全路径；文件名用 uuid，不用用户给的原名。
3. `cloud.storage.upload(path, file, { contentType: file.type, upsert: false })`。
4. `cloud.storage.createSignedUrl(path, 600)` 拿短时签名链接。
5. 在 Markdown 编辑区光标处插入 `![图片说明](<签名链接>)`。

**重要口径**：签名链接短时效（默认 600 秒），插入正文的图片若要在发布后长期可见，应使用可长期访问的图片 URL，或接受「文章图片链接会过期、需刷新重签」并在 UI 说明。不要把短时效签名链接当成永久图床；更稳妥的做法是渲染时对正文中的存储路径动态重签（读取markdown里的相对路径 → 渲染前换成新签名链接），此时正文存 `![alt](storage:<path>)` 自定义标记而非裸链接。

两种策略择一，按用户场景定并在 UI 说明：

| 策略 | 正文存什么 | 优点 | 代价 |
|---|---|---|---|
| A · 裸链接 | 签名 URL 全文 | 实现简单、复制即用 | 链接过期后图裂 |
| B · 动态重签 | `storage:<path>` 标记 | 图片长期可见 | 渲染前需重签处理 |

默认推荐 B（CMS 文章通常长期可读）；用户要「复制到外部平台也能显示图片」时选 A 并明确告知过期风险。

## 四、一键复制的语义边界

- 复制的是 Markdown 源（含 `![...](...)`），便于粘贴到支持 Markdown 的平台。
- 选策略 B 时，复制前把 `storage:<path>` 标记替换为当前有效签名链接，再写入剪贴板，保证粘出去的图能显示。
- 复制失败（无剪贴板权限 / 非安全上下文）给降级提示：展示一个可选中的文本框让用户手动复制，不静默失败。

## 五、发布与社媒状态的分工

- `articles.status` = 文章在**站内**是否发布（`draft` / `published`），由「发布」按钮切换。
- 「是否已发布到社媒」是**另一件事**，存在 `post_records` 表，由文章列表右侧菜单操作（见 `references/social.md`）。
- 两者互不替代：站内草稿也可以标记已发社媒；发布站内文章不自动标记社媒已发。

## 六、删除文章的安全顺序

1. 查询该文章的 `post_records`，列出将一并删除的发布记录数，向用户确认影响面。
2. 逐条删 `post_records`（`.delete().eq('article_id', id)`）。
3. 再删文章本身。
4. 文章配图属 storage 对象，是否删除单独询问（图可能被其它文章引用）；不静默删图。

## 七、验收清单

- [ ] 编辑区写 Markdown、预览区渲染正确，正文含脚本时被净化。
- [ ] 一键复制得到纯 Markdown 源（非 HTML），换行与语法标记完整；选 B 时复制前已重签。
- [ ] 图片上传 → 拿链接 → 以 Markdown 图片语法插入正文，链路可走通。
- [ ] 长编辑防抖保存，刷新后内容不丢。
- [ ] 发布只改 `articles.status`，不动社媒状态；列表右侧菜单改社媒状态（见 social.md）。
- [ ] 删除先列发布记录影响面并确认，再按序删；配图删除单独询问。
- [ ] 未登录时编辑 / 保存 / 上传全部被鉴权闸门拦下并跳登录。
