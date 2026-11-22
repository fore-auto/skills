# CMS 数据模型与权限（schema.md）

CMS 用五张表：`articles`（文章）、`categories`（分类）、`social_accounts`（社媒渠道）、`post_records`（发布记录）、`sites`（网站）。所有用户数据行带 `owner_id`，用 RLS 做身份隔离。

## 零、铁律

1. 每张用户表含 `owner_id TEXT NOT NULL DEFAULT auth.uid()`，前端**不传** `owner_id`（服务端默认值填）。
2. 每张用户表开 RLS；读策略 `USING (owner_id = auth.uid())`，写策略 `WITH CHECK (owner_id = auth.uid())`，不用 `USING (true)`。
3. 授权给 `authenticated`；`GRANT USAGE, SELECT ON SEQUENCE <表>_id_seq TO authenticated`（用 IDENTITY 主键时对应序列）。
4. `exec_sql` 一次只执行一条语句：建表、开 RLS、授权、建策略逐条跑，不合并。
5. 建表前对照 `references/workflow.md` 阶段 P0 的探测结果，已存在且语义正确的表不重建、不清库、不改列含义。
6. 前端只拿 `endpoint / oauthRelayBaseUrl / publishableKey`；`applicationId / resourceId` 不进前端代码。
7. 删除是破坏性操作：删分类先看关联文章、删社媒先看发布记录、删站点先看归属，列影响面并确认后再删。

## 一、建表顺序与语句

按依赖顺序建，先字典表后业务表。以下每条单独执行一次。

### 1. categories（分类）

```sql
CREATE TABLE categories (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id TEXT NOT NULL DEFAULT auth.uid(),
  name TEXT NOT NULL,
  slug TEXT,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.categories TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.categories_id_seq TO authenticated;
CREATE POLICY categories_rw ON categories FOR ALL TO authenticated
  USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
```

### 2. social_accounts（社媒渠道）

```sql
CREATE TABLE social_accounts (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id TEXT NOT NULL DEFAULT auth.uid(),
  platform TEXT NOT NULL,          -- 公众号 / 小红书 / 微博 / X 等
  account_name TEXT NOT NULL,
  account_id TEXT,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE social_accounts ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.social_accounts TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.social_accounts_id_seq TO authenticated;
CREATE POLICY social_accounts_rw ON social_accounts FOR ALL TO authenticated
  USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
```

### 3. articles（文章）

```sql
CREATE TABLE articles (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id TEXT NOT NULL DEFAULT auth.uid(),
  title TEXT NOT NULL,
  markdown TEXT NOT NULL DEFAULT '',       -- Markdown 源，一键复制就是这个字段
  summary TEXT,
  cover_url TEXT,                          -- storage 签名链接或可访问 URL
  category_id BIGINT REFERENCES categories(id),
  status TEXT NOT NULL DEFAULT 'draft',    -- draft / published
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE articles ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.articles TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.articles_id_seq TO authenticated;
CREATE POLICY articles_rw ON articles FOR ALL TO authenticated
  USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
```

### 4. post_records（社媒发布记录）

一条记录 = 一篇文章发布到一个社媒渠道。文章列表右侧菜单切换发布状态时读写这张表。

```sql
CREATE TABLE post_records (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id TEXT NOT NULL DEFAULT auth.uid(),
  article_id BIGINT NOT NULL REFERENCES articles(id),
  social_id BIGINT NOT NULL REFERENCES social_accounts(id),
  status TEXT NOT NULL DEFAULT 'posted',   -- posted / pending / failed
  posted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  note TEXT,
  UNIQUE (article_id, social_id)
);
ALTER TABLE post_records ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.post_records TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.post_records_id_seq TO authenticated;
CREATE POLICY post_records_rw ON post_records FOR ALL TO authenticated
  USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
```

「是否已发布社媒」判定：`articles.status = 'published'` 且存在对应 `post_records.status = 'posted'` 的渠道记录。列表右侧菜单可一次切换多个渠道，也可针对单一渠道切换。

### 5. sites（网站）

```sql
CREATE TABLE sites (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id TEXT NOT NULL DEFAULT auth.uid(),
  name TEXT NOT NULL,
  domain TEXT,
  url TEXT,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'active',   -- active / archived
  seo_snapshot JSONB,                      -- 最近一次 SEO 探测结果快照
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE sites ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.sites TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.sites_id_seq TO authenticated;
CREATE POLICY sites_rw ON sites FOR ALL TO authenticated
  USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
```

## 二、状态字段取值

| 表.字段 | 取值 | 说明 |
|---|---|---|
| `articles.status` | `draft` / `published` | 文章本身是否在站内发布，与社媒发布状态分开 |
| `post_records.status` | `posted` / `pending` / `failed` | 发布到某社媒渠道的结果 |
| `sites.status` | `active` / `archived` | 网站是否归档 |

不新增状态值；需要新状态时先改本表并同步 UI 文案，避免前后端口径漂移。

## 三、前端接线规范

初始化一次，全模块复用同一个 `cloud` 实例：

```js
const cloud = WorkBuddyCloud.createWorkBuddyCloud({
  endpoint: CFG.endpoint,
  oauthRelayBaseUrl: CFG.oauthRelayBaseUrl,
  publishableKey: CFG.publishableKey
})
```

- 读文章：`cloud.database.from('articles').select('*').eq(...).order('created_at', {ascending:false})`，具体方法签名以 WorkBuddy 平台内置 cloud service 能力的 Database 模块文档为准（在对话中加载该内置能力获取权威接口），不凭记忆写。
- 写文章 / 改状态：`.insert(...)` / `.update({...}).eq('id', id)`；**不传 `owner_id`**，由服务端默认值 + RLS 保证归属。
- 图片：`cloud.storage.userPath(uid, 'articles/<uuid>.png')` + `cloud.storage.upload(...)`，展示用 `createSignedUrl(path, 600)`，见 `references/media.md`。
- 所有读写前先过鉴权闸门：`cloud.auth.getSession()` 无 session 就跳登录，见 `references/auth.md`。

## 四、查询口径

```sql
-- 各分类的文章数
SELECT c.id, c.name, count(a.id) AS articles
FROM categories c LEFT JOIN articles a ON a.category_id = c.id
GROUP BY c.id, c.name ORDER BY c.sort_order, c.id;

-- 文章列表带社媒发布状态（前端可用一次查询渲染右侧菜单）
SELECT a.*,
  count(pr.id) FILTER (WHERE pr.status = 'posted') AS posted_channels
FROM articles a LEFT JOIN post_records pr ON pr.article_id = a.id
GROUP BY a.id ORDER BY a.updated_at DESC;
```

RLS 下每个用户只看到自己的行，聚合天然按用户隔离，不需额外传 `owner_id` 过滤条件。

## 五、失败路径

| 现象 | 处理 |
|---|---|
| 建表报 `42501` | 漏了 GRANT，回去补授权语句 |
| 插入报 RLS 违反 | 检查是否手传了 `owner_id`、是否未登录 |
| 唯一键冲突 | `post_records` 已存在该文章+渠道记录，改走 update 而非 insert |
| 读不到数据但无报错 | 先用 `getSession()` 确认登录，再看 RLS 策略是否漏开 |
| 任何情况下 | 不把「本地写入成功」说成「已存云端」 |
