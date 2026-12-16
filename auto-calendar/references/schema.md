# 星野日历 · 数据库结构与建库顺序

## 表设计

两表都为 owner-only（每用户只见自己的数据）。`owner_id` 一律 **TEXT**（`auth.uid()` 返回 text，不是 uuid）。

### todos — TODO 条目

| 字段 | 类型 | 说明 |
|---|---|---|
| id | BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY | 主键 |
| owner_id | TEXT NOT NULL DEFAULT auth.uid() | 归属，服务端填充 |
| title | TEXT NOT NULL | TODO 内容 |
| priority | TEXT NOT NULL DEFAULT 'medium' | high / medium / low |
| todo_date | DATE NOT NULL DEFAULT CURRENT_DATE | 归属日期 |
| status | TEXT NOT NULL DEFAULT 'pending' | pending / done |
| reminder_at | TIMESTAMPTZ | 提前提醒时刻（定时助手回写） |
| note | TEXT | 行程安排文本（定时助手回写） |
| created_at / updated_at | TIMESTAMPTZ NOT NULL DEFAULT now() | 时间戳 |

### settings — 用户偏好（每 owner 一行）

| 字段 | 类型 | 说明 |
|---|---|---|
| owner_id | TEXT PRIMARY KEY DEFAULT auth.uid() | 归属，一行一用户 |
| hero_image_url | TEXT | HERO 图：预设键 / 图片 URL / data URL |
| view_mode | TEXT NOT NULL DEFAULT 'month' | year / month / detail |
| pet_enabled | BOOLEAN NOT NULL DEFAULT true | 宠物显隐 |
| show_lunar | BOOLEAN NOT NULL DEFAULT true | 农历显隐（设置开关） |
| updated_at | TIMESTAMPTZ NOT NULL DEFAULT now() | 时间戳 |

## 建库五步（顺序不可换）

每步一条 `workbuddy_cloudservice_db_exec_sql`，一条语句一次调用。SQL 含引号/换行用 `sqlBase64` 传。

**1. 建表**（migrate 模式）：
```sql
CREATE TABLE todos (id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, owner_id TEXT NOT NULL DEFAULT auth.uid(), title TEXT NOT NULL, priority TEXT NOT NULL DEFAULT 'medium', todo_date DATE NOT NULL DEFAULT CURRENT_DATE, status TEXT NOT NULL DEFAULT 'pending', reminder_at TIMESTAMPTZ, note TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now())
```
```sql
CREATE TABLE settings (owner_id TEXT PRIMARY KEY DEFAULT auth.uid(), hero_image_url TEXT, view_mode TEXT NOT NULL DEFAULT 'month', pet_enabled BOOLEAN NOT NULL DEFAULT true, show_lunar BOOLEAN NOT NULL DEFAULT true, updated_at TIMESTAMPTZ NOT NULL DEFAULT now())
```

旧项目升级（已有 settings 表）补字段，幂等：
```sql
ALTER TABLE settings ADD COLUMN IF NOT EXISTS show_lunar BOOLEAN NOT NULL DEFAULT true
```

**2. 索引**（可选但推荐）：
```sql
CREATE INDEX todos_owner_date_idx ON todos (owner_id, todo_date)
```

**3. GRANT**（migrate 模式，两道门之一）：
```sql
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.todos, public.settings TO authenticated, anon
```

**4. 开 RLS**：
```sql
ALTER TABLE todos ENABLE ROW LEVEL SECURITY
```
```sql
ALTER TABLE settings ENABLE ROW LEVEL SECURITY
```

**5. 建 8 条策略**（PostgreSQL 无 `CREATE POLICY IF NOT EXISTS`，先 `DROP POLICY IF EXISTS` 才幂等；本例为新表可直接 CREATE）：

todos：
```sql
CREATE POLICY todos_select_own ON todos FOR SELECT TO authenticated, anon USING (owner_id = auth.uid())
CREATE POLICY todos_insert_own ON todos FOR INSERT TO authenticated, anon WITH CHECK (owner_id = auth.uid())
CREATE POLICY todos_update_own ON todos FOR UPDATE TO authenticated, anon USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid())
CREATE POLICY todos_delete_own ON todos FOR DELETE TO authenticated, anon USING (owner_id = auth.uid())
```
settings：
```sql
CREATE POLICY settings_select_own ON settings FOR SELECT TO authenticated, anon USING (owner_id = auth.uid())
CREATE POLICY settings_insert_own ON settings FOR INSERT TO authenticated, anon WITH CHECK (owner_id = auth.uid())
CREATE POLICY settings_update_own ON settings FOR UPDATE TO authenticated, anon USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid())
CREATE POLICY settings_delete_own ON settings FOR DELETE TO authenticated, anon USING (owner_id = auth.uid())
```

**核验**：`db_list_tables` 看两表 RLSOn=true；`db_list_rls` 看 8 条策略、UPDATE 两条都带 USING+WITH CHECK。

## 往返验证（migrate 模式，哨兵 owner）

⚠️ `migrate` 走管理员角色、`auth.uid()` 为 NULL，所以 INSERT **必须显式带 `owner_id`**，否则无主、应用登录后看不到。

```
INSERT（write）:
INSERT INTO todos (owner_id, title, priority, todo_date, status)
VALUES ('test-owner-smoke','走通验证：晨间晨跑','high',CURRENT_DATE,'pending'),
       ('test-owner-smoke','走通验证：整理周报','medium',CURRENT_DATE,'pending')
→ SELECT（read）读回 2 行，确认 priority/date 正确
→ UPDATE（write）:
  UPDATE todos SET status='done', note='行程助手：已安排 07:00 晨跑'
  WHERE owner_id='test-owner-smoke' AND title LIKE '走通验证：晨间晨跑%'
→ SELECT 读回 status=done、note 有值（验证定时助手回写字段可用）
→ DELETE（write）: DELETE FROM todos WHERE owner_id='test-owner-smoke'
→ SELECT count(*) = 0（必须清零，测试数据不留库）
```

## 前端读写口径（`assets/cloud.js`）

- 初始化用 `createWorkBuddyCloud({ endpoint, oauthRelayBaseUrl, publishableKey })`，单客户端，登录态自动附加。
- 查 TODO：`from('todos').select('*').eq('owner_id', uid).gte('todo_date', from).lte('todo_date', to).order(...).limit(1000)`。
- 插入不传 `owner_id`（DEFAULT 自动填）；更新/删除带 `.eq('id', id).select()`，返回空数组表示 RLS 拦了或不属于当前用户——要分支提示，别当成功。
- 设置用 `upsert({ owner_id: uid, ...patch }).select()`（主键是 owner_id，天然一行一用户）。
- 所有信封 `{ data, error }` 统一 `run()` 拆包，错误只显示业务文案，不透传原始 message 到 UI。

## 报错对照

| 信号 | 含义 | 处理 |
|---|---|---|
| `42P01` | 表不存在 | 回建库步骤 |
| `42501` | 缺 GRANT 或 RLS 拒绝 | 两道门都查：GRANT 是否执行、策略 USING/WITH CHECK |
| `23505` | 唯一约束冲突 | settings upsert 场景一般不会出现；真出现查是否重复插入 |
| HTTP 401（无 PG code） | 网关凭据问题，请求没到数据库 | 不是 SQL 能修的，报 WorkBuddy 团队，别放宽 RLS |
| 写入返回 `[]` 无 error | RLS 过滤掉了（非 owner） | 提示「不属于你」，别当成功 |
