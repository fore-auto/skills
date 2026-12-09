# 数据库层

## 建库顺序

`workbuddy_cloudservice_db_exec_sql` **单次只执行一条语句**，语义靠 `mode` 决定。按下列顺序分次调用，顺序不可调换。

| 步 | mode | 内容 |
|---|---|---|
| 1 | migrate | 建 4 张表（`profiles` / `products` / `inquiries` / `favorites`） |
| 2 | migrate | 建 6 个索引 |
| 3 | migrate | 每张表 `GRANT SELECT, INSERT, UPDATE, DELETE ... TO authenticated, anon` |
| 4 | migrate | 每张表 `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` |
| 5 | migrate | 逐条 `CREATE POLICY`（共 13 条） |

DDL 全文见 `template/schema.sql`（铺模板后位于项目的 `scripts/schema.sql`），可直接复制其中单条语句执行。

第 3 步与第 5 步是两道独立的门：缺 GRANT 时策略写了也不生效，报 `42501 permission denied`，容易被误判成「策略写错」。第 4 步漏了则策略完全不拦截，等于全公开。

## 表结构

### profiles — 发布者档案

| 字段 | 类型 | 说明 |
|---|---|---|
| owner_id | TEXT UNIQUE | 登录用户 id，`DEFAULT auth.uid()` |
| owner_name / company / contact / avatar / intro | TEXT | 展示信息，`company` 是列表里的公司名 |

一人一行，用 `saveProfile` 做 upsert。

### products — 条目主表

| 字段 | 类型 | 说明 |
|---|---|---|
| owner_id | TEXT | 归属，**种子数据必须显式写** |
| title / title_en | TEXT | `title` 必填；双语站用 `title_en` |
| category | TEXT | 与前端 `CATEGORIES` 取值一致，`DEFAULT '其他'` |
| trade_type | TEXT | `export` / `domestic` / `both` |
| summary / description / specs | TEXT | 摘要 30–40 字；`specs` 多行文本，末行放免责声明 |
| price / moq / origin / brand / hs_code | TEXT | 全部自由文本，价格含单位与贸易条件 |
| tags | TEXT[] | 3–5 个关键词 |
| images | TEXT[] | 压缩后 data URL，**游客可见** |
| image_paths | TEXT[] | 云存储原图路径，仅登录用户可签名访问 |
| has_image | BOOLEAN | **生成列**（`coalesce(array_length(images,1),0) > 0`），写入不维护，供列表排序 |
| status | TEXT | `published` / `draft` / `off` |

`images` 与 `image_paths` 分开存是有意的：data URL 直接进 `<img src>`，免签名即可展示；原图走存储桶，控权限。

`has_image` 是生成列，专为「有图优先」排序存在：列表接口带 limit 无分页，前端只能在取回的那一页里重排，而库里常有几百条只有少部分有图 —— 客户端排会把有图的条目埋在深层取不到。排序放服务端，`ORDER BY has_image DESC, created_at DESC`，配套部分索引 `WHERE status = 'published'`。生成列不需要写入路径维护，`images` 一变它自己跟着变。

### inquiries — 询价

`product_id` 外键指向 `products`，`ON DELETE CASCADE`。`status`：`new` → `handled`。

### favorites — 收藏

`UNIQUE (owner_id, product_id)`，重复收藏在库层被挡掉。

## RLS 策略意图

| 表 | SELECT | INSERT / UPDATE / DELETE |
|---|---|---|
| profiles | 所有人可读（分享页要展示公司信息） | 仅本人 |
| products | `status='published'` 或本人（草稿只有自己看得见） | 仅本人 |
| inquiries | 买家看自己发的，卖家看自己产品下的 | 买家建，卖家改状态 |
| favorites | 仅本人 | 仅本人 |

卖家判定用子查询：`EXISTS (SELECT 1 FROM products p WHERE p.id = product_id AND p.owner_id = auth.uid())`。

## 写入种子数据

`mode: "migrate"` 绕过 RLS，但**不会自动填 `owner_id`**——管理员角色下 `auth.uid()` 为 NULL。所以：

```sql
-- 正确：owner_id 显式给
INSERT INTO products (owner_id, company, title, category, trade_type, price, moq, specs, tags, images)
VALUES ('seed-acme', '示例机械有限公司', '注塑机', '机械设备', 'both', 'USD 28000 / 台', '1 台', '...', ARRAY['注塑','液压'], ARRAY['assets/img/catalog/mac.jpg']);

-- 错误：省略 owner_id，落库成 NULL，任何用户都看不到
```

配套的 `profiles` 也要用同一个 `owner_id` 建，否则分享页 `#/s/seed-acme` 只有产品没有主体信息。

## 常用校验查询

```sql
-- 各类目条数分布（决定下一轮灌哪个类目）
SELECT category, count(*) AS total,
       count(*) FILTER (WHERE coalesce(array_length(images,1),0) = 0) AS no_img
FROM products WHERE status='published' GROUP BY category ORDER BY total DESC;

-- 空字段排查
SELECT count(*) FILTER (WHERE hs_code IS NULL OR hs_code='') AS no_hs,
       count(*) FILTER (WHERE coalesce(array_length(tags,1),0)=0) AS no_tags
FROM products WHERE owner_id LIKE 'seed-%';

-- 多行判断：specs 里的真实换行（LIKE 写 \n 不生效）
SELECT count(*) FROM products WHERE position(chr(10) in specs) = 0;
```

## 常见报错

| 现象 | 原因 | 处理 |
|---|---|---|
| `42501 permission denied` | 缺 GRANT，或策略未覆盖当前角色 | 补 `GRANT ... TO authenticated, anon` |
| 写入成功但前端读不到 | `owner_id` 为 NULL，或 `status` 不是 `published` | 补 `owner_id`，改状态 |
| `column "seed-x" does not exist` | 字符串外漏写引号，被当成标识符 | 写成 `'seed-x'` |
| 草稿在广场露出 | RLS 未启用，或策略条件写错 | 检查 `ENABLE ROW LEVEL SECURITY` 与 `status='published'` |
