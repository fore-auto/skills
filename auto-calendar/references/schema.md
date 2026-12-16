# 汐玥日历 · 数据库结构与建库顺序

## 表设计

四张表：`todos`、`settings` 为个人数据；`groups`、`group_members` 承载小组共享日历。
所有归属列一律 **TEXT**（`auth.uid()` 返回 text，不是 uuid），默认 `auth.uid()`。

### todos — TODO 条目

| 字段 | 类型 | 说明 |
|---|---|---|
| id | BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY | 主键 |
| owner_id | TEXT NOT NULL DEFAULT auth.uid() | 创建者，服务端填充 |
| group_id | BIGINT REFERENCES groups(id) ON DELETE CASCADE | NULL=个人 TODO；非空=某小组的共享 TODO（删组级联删除） |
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

### groups — 小组

| 字段 | 类型 | 说明 |
|---|---|---|
| id | BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY | 主键 |
| name | TEXT NOT NULL | 小组名称（≤30 字） |
| owner_id | TEXT NOT NULL DEFAULT auth.uid() | 组长 |
| invite_code | TEXT NOT NULL UNIQUE | 6 位大写十六进制邀请码，RPC 内生成并重试避冲突 |
| created_at / updated_at | TIMESTAMPTZ NOT NULL DEFAULT now() | 时间戳 |

### group_members — 小组成员

| 字段 | 类型 | 说明 |
|---|---|---|
| group_id | BIGINT NOT NULL REFERENCES groups(id) ON DELETE CASCADE | 所属小组 |
| user_id | TEXT NOT NULL DEFAULT auth.uid() | 成员 |
| display_name | TEXT | 展示名（创建/加入时取用户昵称） |
| role | TEXT NOT NULL DEFAULT 'member' | owner（组长）/ member |
| joined_at | TIMESTAMPTZ NOT NULL DEFAULT now() | 加入时间 |

主键 `(group_id, user_id)`；同一用户可加入多个小组。

## 建库五步（顺序不可换）

每步一条 `workbuddy_cloudservice_db_exec_sql`（`mode: "migrate"`）；SQL 含引号/换行用 `sqlBase64` 传。

**1. 建表**（先 groups 再 group_members，最后带外键的 todos / settings）：

```sql
CREATE TABLE groups (id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name TEXT NOT NULL, owner_id TEXT NOT NULL DEFAULT auth.uid(), invite_code TEXT NOT NULL UNIQUE, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now())
```
```sql
CREATE TABLE group_members (group_id BIGINT NOT NULL REFERENCES groups(id) ON DELETE CASCADE, user_id TEXT NOT NULL DEFAULT auth.uid(), display_name TEXT, role TEXT NOT NULL DEFAULT 'member', joined_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (group_id, user_id))
```
```sql
CREATE TABLE todos (id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, owner_id TEXT NOT NULL DEFAULT auth.uid(), group_id BIGINT REFERENCES groups(id) ON DELETE CASCADE, title TEXT NOT NULL, priority TEXT NOT NULL DEFAULT 'medium', todo_date DATE NOT NULL DEFAULT CURRENT_DATE, status TEXT NOT NULL DEFAULT 'pending', reminder_at TIMESTAMPTZ, note TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now())
```
```sql
CREATE TABLE settings (owner_id TEXT PRIMARY KEY DEFAULT auth.uid(), hero_image_url TEXT, view_mode TEXT NOT NULL DEFAULT 'month', pet_enabled BOOLEAN NOT NULL DEFAULT true, show_lunar BOOLEAN NOT NULL DEFAULT true, updated_at TIMESTAMPTZ NOT NULL DEFAULT now())
```

旧项目升级（已有 todos/settings）补表补列，幂等：
```sql
CREATE TABLE IF NOT EXISTS groups (id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name TEXT NOT NULL, owner_id TEXT NOT NULL DEFAULT auth.uid(), invite_code TEXT NOT NULL UNIQUE, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now())
```
```sql
CREATE TABLE IF NOT EXISTS group_members (group_id BIGINT NOT NULL REFERENCES groups(id) ON DELETE CASCADE, user_id TEXT NOT NULL DEFAULT auth.uid(), display_name TEXT, role TEXT NOT NULL DEFAULT 'member', joined_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (group_id, user_id))
```
```sql
ALTER TABLE todos ADD COLUMN IF NOT EXISTS group_id BIGINT REFERENCES groups(id) ON DELETE CASCADE
```
```sql
ALTER TABLE settings ADD COLUMN IF NOT EXISTS show_lunar BOOLEAN NOT NULL DEFAULT true
```

**2. 函数（SECURITY DEFINER）**：共享读靠 helper 绕过 RLS 递归；创建/加入走 RPC，客户端不直接 INSERT 这两张表。

```sql
CREATE OR REPLACE FUNCTION public.cal_is_member(gid BIGINT) RETURNS BOOLEAN LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public AS $$ SELECT EXISTS (SELECT 1 FROM group_members gm WHERE gm.group_id = gid AND gm.user_id = auth.uid()) $$
```
```sql
CREATE OR REPLACE FUNCTION public.cal_is_owner(gid BIGINT) RETURNS BOOLEAN LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public AS $$ SELECT EXISTS (SELECT 1 FROM groups g WHERE g.id = gid AND g.owner_id = auth.uid()) $$
```
```sql
CREATE OR REPLACE FUNCTION public.cal_create_group(p_name TEXT, p_display_name TEXT DEFAULT NULL) RETURNS SETOF public.groups LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid TEXT := auth.uid();
  v_name TEXT := btrim(coalesce(p_name, ''));
  v_code TEXT;
  v_row public.groups;
  v_try INT := 0;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION '请先登录'; END IF;
  IF v_name = '' THEN RAISE EXCEPTION '请填写小组名称'; END IF;
  v_name := left(v_name, 30);
  LOOP
    v_try := v_try + 1;
    v_code := upper(substr(md5(random()::text || clock_timestamp()::text || v_try::text), 1, 6));
    BEGIN
      INSERT INTO public.groups (name, owner_id, invite_code) VALUES (v_name, v_uid, v_code) RETURNING * INTO v_row;
      EXIT;
    EXCEPTION WHEN unique_violation THEN
      IF v_try >= 5 THEN RAISE; END IF;
    END;
  END LOOP;
  INSERT INTO public.group_members (group_id, user_id, display_name, role)
  VALUES (v_row.id, v_uid, NULLIF(left(btrim(coalesce(p_display_name, '')), 40), ''), 'owner')
  ON CONFLICT (group_id, user_id) DO UPDATE SET role = 'owner', display_name = COALESCE(EXCLUDED.display_name, public.group_members.display_name);
  RETURN NEXT v_row;
END;
$$
```
```sql
CREATE OR REPLACE FUNCTION public.cal_join_group(p_code TEXT, p_display_name TEXT DEFAULT NULL) RETURNS SETOF public.groups LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid TEXT := auth.uid();
  v_code TEXT := upper(regexp_replace(coalesce(p_code, ''), '\s+', '', 'g'));
  v_row public.groups;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION '请先登录'; END IF;
  IF v_code = '' THEN RAISE EXCEPTION '请输入邀请码'; END IF;
  SELECT * INTO v_row FROM public.groups WHERE invite_code = v_code LIMIT 1;
  IF NOT FOUND THEN RAISE EXCEPTION '邀请码无效'; END IF;
  INSERT INTO public.group_members (group_id, user_id, display_name, role)
  VALUES (v_row.id, v_uid, NULLIF(left(btrim(coalesce(p_display_name, '')), 40), ''), CASE WHEN v_row.owner_id = v_uid THEN 'owner' ELSE 'member' END)
  ON CONFLICT (group_id, user_id) DO UPDATE SET display_name = COALESCE(EXCLUDED.display_name, public.group_members.display_name);
  RETURN NEXT v_row;
END;
$$
```

**3. 索引 + GRANT**（GRANT 是两道门之一，漏了得到形似策略失效的 `42501`）：

```sql
CREATE INDEX todos_owner_date_idx ON todos (owner_id, todo_date)
```
```sql
CREATE INDEX todos_group_date_idx ON todos (group_id, todo_date)
```
```sql
CREATE INDEX group_members_user_idx ON group_members (user_id)
```
```sql
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.todos, public.settings, public.groups, public.group_members TO authenticated, anon
```
```sql
GRANT EXECUTE ON FUNCTION public.cal_is_member(BIGINT), public.cal_is_owner(BIGINT), public.cal_create_group(TEXT, TEXT), public.cal_join_group(TEXT, TEXT) TO authenticated, anon
```

**4. 开 RLS**（四表全开）：

```sql
ALTER TABLE todos ENABLE ROW LEVEL SECURITY
ALTER TABLE settings ENABLE ROW LEVEL SECURITY
ALTER TABLE groups ENABLE ROW LEVEL SECURITY
ALTER TABLE group_members ENABLE ROW LEVEL SECURITY
```

**5. 建策略**（一条一条或合成 `DO $$ ... END $$` 幂等执行；PostgreSQL 无 `CREATE POLICY IF NOT EXISTS`，先 `DROP POLICY IF EXISTS`）：

todos（4 条；SELECT/INSERT 放行小组成员共享读，UPDATE/DELETE 仍只限自己的 TODO）：
```sql
CREATE POLICY todos_select_own ON todos FOR SELECT TO authenticated, anon USING (owner_id = auth.uid() OR (group_id IS NOT NULL AND cal_is_member(group_id)))
CREATE POLICY todos_insert_own ON todos FOR INSERT TO authenticated, anon WITH CHECK (owner_id = auth.uid() AND (group_id IS NULL OR cal_is_member(group_id)))
CREATE POLICY todos_update_own ON todos FOR UPDATE TO authenticated, anon USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid())
CREATE POLICY todos_delete_own ON todos FOR DELETE TO authenticated, anon USING (owner_id = auth.uid())
```
settings（4 条）：
```sql
CREATE POLICY settings_select_own ON settings FOR SELECT TO authenticated, anon USING (owner_id = auth.uid())
CREATE POLICY settings_insert_own ON settings FOR INSERT TO authenticated, anon WITH CHECK (owner_id = auth.uid())
CREATE POLICY settings_update_own ON settings FOR UPDATE TO authenticated, anon USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid())
CREATE POLICY settings_delete_own ON settings FOR DELETE TO authenticated, anon USING (owner_id = auth.uid())
```
groups（3 条；**不建 INSERT 策略**，创建只走 `cal_create_group`）：
```sql
CREATE POLICY groups_select_member ON groups FOR SELECT TO authenticated, anon USING (owner_id = auth.uid() OR cal_is_member(id))
CREATE POLICY groups_update_owner ON groups FOR UPDATE TO authenticated, anon USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid() AND length(btrim(name)) > 0)
CREATE POLICY groups_delete_owner ON groups FOR DELETE TO authenticated, anon USING (owner_id = auth.uid())
```
group_members（2 条；**不建 INSERT/UPDATE 策略**，加入只走 `cal_join_group`，组长不可退出只能删组）：
```sql
CREATE POLICY group_members_select_member ON group_members FOR SELECT TO authenticated, anon USING (user_id = auth.uid() OR cal_is_member(group_id))
CREATE POLICY group_members_delete_self ON group_members FOR DELETE TO authenticated, anon USING (user_id = auth.uid() AND role <> 'owner')
```

**核验**：`db_list_tables` 看四表 RLSOn=true；`db_list_rls` 看 13 条策略、UPDATE 两条都带 USING+WITH CHECK。

## 往返验证（migrate 模式，哨兵 owner）

⚠️ `migrate` 走管理员角色、`auth.uid()` 为 NULL，所以测试写入**必须显式带 `owner_id`**，否则无主、应用登录后看不到。

个人表：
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

小组与共享 RLS（推荐单个 `DO $$` 事务内断言，最后 `RAISE EXCEPTION 'SMOKE_ALL_PASS'` 回滚，库不留数据）：
- `PERFORM set_config('request.jwt.claim.sub', 'smoke-user-a', true); PERFORM set_config('role', 'authenticated', true);` 切换成登录态用户 A（`auth.uid()` 读取 `request.jwt.claim.sub`）。
- A 调 `cal_create_group('验证小组','小王')`：得到 6 位邀请码、自动成为 owner 成员。
- 客户端直接 `INSERT INTO groups/group_members` 必须被 RLS 拒（`insufficient_privilege`）。
- A 写一条小组 TODO（`group_id = g.id`）与一条个人 TODO（`group_id IS NULL`）。
- 切到 B（只改 `request.jwt.claim.sub`）：加入前 `SELECT groups` / `SELECT todos WHERE group_id=...` 都为 0；`cal_join_group('ZZZZZZ')` 报「邀请码无效」；用正确邀请码（小写也接受）加入后能看到小组、2 个成员、A 的小组 TODO，看不到 A 的个人 TODO。
- B 写自己的小组 TODO 后两条都可见；B 对 A 的小组 TODO 做 UPDATE/DELETE 返回 0 行（RLS 过滤），B 改小组名/删小组返回 0 行。
- 切回 A：可重命名、可看到 B 的 TODO、删不掉 B 的 TODO；A 删小组后 `group_members` 与小组 TODO 级联清零，A 的个人 TODO 保留。
- 最后 `RAISE EXCEPTION 'SMOKE_ALL_PASS'`（工具返回 400 且消息含 SMOKE_ALL_PASS 即全过），整单回滚。

## 前端读写口径（`assets/cloud.js`）

- 初始化用 `createWorkBuddyCloud({ endpoint, oauthRelayBaseUrl, publishableKey })`，单客户端，登录态自动附加。
- 查 TODO：`listTodos(uid, from, to, groupId)`
  - 个人模式（`groupId == null`）：`from('todos').select('*').is('group_id', null).eq('owner_id', uid).gte('todo_date', from).lte('todo_date', to).order('todo_date').order('created_at').limit(1000)`；
  - 小组模式：`.eq('group_id', groupId).gte(...).lte(...).order(...).limit(1000)`（RLS 放行全组成员）。
- 插入 TODO 不传 `owner_id`（DEFAULT 自动填），小组模式带 `group_id`；更新/删除带 `.eq('id', id).select()`，返回空数组表示 RLS 拦了或不属于当前用户——要分支提示，别当成功。
- 设置用 `upsert({ owner_id: uid, ...patch }).select()`（主键是 owner_id，天然一行一用户）。
- 小组接口：`listGroups()` 并行查 `groups` + `group_members`（RLS 只返回我所在的小组/我组内成员）并聚合成 `{ groups, members }`；`createGroup(name, displayName)` → `rpc('cal_create_group', { p_name, p_display_name })`；`joinGroup(code, displayName)` → `rpc('cal_join_group', { p_code, p_display_name })`；`renameGroup(id, name)` → `groups.update({ name, updated_at })`；`deleteGroup(id)` → `groups.delete().eq('id', id).select()`；`leaveGroup(id, uid)` → `group_members.delete().eq('group_id', id).eq('user_id', uid).select()`。
- RPC 返回 `SETOF groups`：supabase-js 得到数组，`cloud.js` 里 `firstRow()` 取第一行；空数组抛业务错误。
- 所有信封 `{ data, error }` 统一 `run()` 拆包，错误只显示业务文案，不透传原始 message 到 UI。

## 报错对照

| 信号 | 含义 | 处理 |
|---|---|---|
| `42P01` | 表不存在 | 回建库步骤 |
| `42501` | 缺 GRANT 或 RLS 拒绝 | 两道门都查：GRANT 是否执行、策略 USING/WITH CHECK；直接 INSERT groups/group_members 被拒属正常 |
| 函数调用报 `function ... does not exist` | 函数未建或签名不一致 | 按上面 `CREATE OR REPLACE FUNCTION` 重跑，GRANT EXECUTE |
| `23505` | 唯一约束冲突 | 邀请码由 `cal_create_group` 重试 5 次避冲突；settings upsert 一般不出现 |
| 400 `DATABASE_P0001` 且消息是自定义中文 | `RAISE EXCEPTION`（如「邀请码无效」「请先登录」） | 属于业务提示，按 `error.message` 展示 |
| HTTP 401（无 PG code） | 网关凭据问题，请求没到数据库 | 不是 SQL 能修的，报 WorkBuddy 团队，别放宽 RLS |
| 写入返回 `[]` 无 error | RLS 过滤掉了（非 owner / 非组长） | 提示「不属于你」「只有组长可以…」，别当成功 |
