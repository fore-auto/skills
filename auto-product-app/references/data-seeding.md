# 批量灌数据

站里没货就没有浏览价值。这里记录已验证的做法：定时任务每轮补一个类目，每类 5 家公司 / 20 条产品。

## 任务设计

用 `automation_update` 挂循环任务（`FREQ=HOURLY` 或更疏），提示词内置四段：

1. **先声明工具依赖**：新会话可能没有云端数据库工具，要求先 `ToolSearch` 加载 `workbuddy_cloudservice_db_exec_sql`，否则如实报告阻塞
2. **选题**：查各类目条数，从最少的那类里随机取一个（并列时 `ORDER BY random() LIMIT 1`）
3. **取材**：检索公开网络，选 5 家真实公司，必须是公开可查的工商实体
4. **写库**：建 `profiles` 账号 → 产品全挂到该账号 → 补全字段 → 回读校验

无人值守：提示词明确「不要弹窗提问、不中断，按最优策略直接执行」。这类任务里停下来问问题等于白跑一轮。

## 公司选取

- `owner_id` 用 `seed-<品牌 slug>`，短、可读、唯一（如 `seed-changzhouxingyu`）
- 名称以现工商登记名为准；改制过的公司在简介里注明沿革，不混用旧名
- `trade_type` 有依据才写：官网自述出口或经营范围含进出口 → `both` / `export` 并用 USD 报价；纯内销 → `domestic` 用 ¥
- **联系方式不编造**。没有公开电话就留空，页面上不显示比填假号好

## 字段规范

| 字段 | 要求 |
|---|---|
| title | ≤ 24 字，含型号或规格关键词 |
| summary | 30–40 字，一句话说清规格 + 用途 |
| description | 80–150 字，段落式，不堆参数 |
| specs | 多行文本，每行「项：值」，**末行放免责声明**（如「以上参数为常规配置，具体以合同为准」） |
| price | 带单位与贸易条件，如 `USD 28000-35000 / 台（FOB 宁波）`、`¥18.50 / 袋` |
| moq | 带单位，如 `起订 10 台` |
| hs_code | 按品类查真实编码，不确定就留空，不要瞎填 |
| tags | 3–5 个，短词 |
| category | 必须在 `CATEGORIES` 取值内，否则前端筛不到 |

面料类价格用「/ 米」「/ 千克」，生鲜用「/ 千克」，成衣与整机才用「/ 件」「/ 台」。

## 写入

```sql
-- profiles 可一次多行
INSERT INTO profiles (owner_id, owner_name, company, intro, contact) VALUES
  ('seed-a', '张', '甲公司', '...', ''),
  ('seed-b', '李', '乙公司', '...', '');

-- products 一条语句写 4 行多值；owner_id 必须显式
INSERT INTO products (owner_id, owner_name, company, title, category, trade_type, summary, description, specs, price, moq, origin, brand, hs_code, tags)
VALUES (...), (...), (...), (...);
```

`specs` 里的换行用**单个 `\n`**。写成 `\\n` 会落库成字面量反斜杠加 n，前端显示成一行乱码。写完用 `position(chr(10) in specs) > 0` 复核。

`sqlBase64` 传长文本会被截断（`illegal base64 data`），直接走 `sql` 参数传多行文本反而稳。

## 校验

每轮写完，一次查询核对全部软指标：

```sql
SELECT count(*) AS total,
  count(*) FILTER (WHERE coalesce(hs_code,'')='')      AS no_hs,
  count(*) FILTER (WHERE length(summary) < 30)         AS short_summary,
  count(*) FILTER (WHERE length(description) < 80)     AS short_desc,
  count(*) FILTER (WHERE position(chr(10) in specs)=0) AS no_multiline,
  count(*) FILTER (WHERE coalesce(array_length(tags,1),0) < 3) AS few_tags
FROM products WHERE owner_id LIKE 'seed-%' AND created_at > now() - interval '30 minutes';
```

不达标的用一条批量 UPDATE 补齐，比逐条改省调用：

```sql
UPDATE products p SET summary = v.s
FROM (VALUES (101, '新的三十二字摘要……'), (102, '……')) AS v(id, s)
WHERE p.id = v.id;
```

## 错字是最大杀手

中文长文本一次写几十条，必然出现形近 / 同音错字，且**长度校验查不出来**。已发生过：素绉缎→素绾缎、桁架→栩架、免熏蒸→免熔蒸、气刹→气刷、抗→拗、裹→衷。

两条铁律：

1. **SQL 里直接写中文字符，禁用 `\uXXXX` 转义**。手写转义几乎必错，且错误形态是「字变成另一个合法汉字」，肉眼扫过去也不明显。
2. **每轮写完必须 SELECT 回读 `summary` / `description` / `specs` 三个字段，逐字过一遍**。不做这一步，错字会长期留在线上。

## 图片

种子数据统一不放图，前端走类目色块占位。原因：手上那批通用配图与具体产品内容对不上，按类目轮转套图会造成「刹车片显示注塑机」这类硬错，比留白更伤信任。

要真图只有两条路：逐条从原厂页抓取，或按产品描述生成。两条都贵，且必须逐张质检。宁缺勿滥。
