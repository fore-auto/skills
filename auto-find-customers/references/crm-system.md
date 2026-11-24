# 云端 CRM 系统 · 建库设定

供 SKILL.md 的 **F4A（CRM 落地）** 使用：采集完成、临时暂存之后，用 WorkBuddy 云服务给用户**建一套自己的长期客户库**。

**与临时暂存的分工**

| | 临时暂存（`mcp.fore.vip/crm`） | 本 CRM（云服务） |
|---|---|---|
| 定位 | 换会话能接着看的暂存位 | 用户自己的长期客户资产 |
| 归属 | 平台 open_key 下 | 用户自己的应用环境，数据独立 |
| 能力 | 单一企业表，无登录、无协作 | 登录、成员、角色、跟进记录、筛选看板 |
| 建议 | 每次采集默认写 | 需要多人跟进 / 长期复访时建 |

**不双写**：建库当刻把本次线索迁入，此后本会话的写入与状态回写一律以 CRM 为主库，临时库不再写，避免两套数据分叉。用户明确要双轨时才双写，并在回报里说明。

---

## 一、建库流程（一次跑完，按序）

| 步 | 动作 | 判定/产出 |
|---|---|---|
| 1 | 询问是否建（AskUserQuestion，二选一） | 用户选「建」才继续；选「先不建」即收尾并提示随时可回来 |
| 2 | 开通云服务：`workbuddy_cloud_service` `inspect` → `activate` | 绑定结果由界面弹窗确认；`billingStatus=normal`、`provisionStatus=assigned` 为可用 |
| 3 | 建表与权限：MCP 数据库工具 `exec_sql`（`mode:"migrate"`） | 3 张表 + 4 个函数 + RLS 全开 |
| 4 | 写应用：登录 + 7 个页面（见第四节），**必须含「新增线索」表单与线索池管理操作**（见第五、六节） | 首登者自动成为管理员 |
| 5 | 迁入本次线索：`upsert`（`onConflict: company`） | 回报新增 / 合并条数 |
| 6 | 交付：一个应用卡 + 访问方式 | 一句话说明「谁负责哪条、下次从哪进」 |

**询问口径**（问产品形态，不问「要不要开通云服务」）

> 本次线索已暂存到临时库。要不要在云服务上给你建一套带登录和权限的 CRM，把这些线索搬进去长期跟进？
> - **建 CRM**：多人可分头跟进、状态和跟进记录长期留存、可按行业/阶段筛
> - **先不建**：线索留在临时暂存，随时可以再建

选「建」后**直接调 `activate`**，云服务开通的确认由界面弹窗收集。**不得**用 AskUserQuestion 或对话追问「要不要开通云服务 / 要不要开数据库」代替该弹窗，也不得传任何 `confirmed` 类参数。

---

## 二、数据模型（3 张表）

字段设计原则：**旧字段同名同义保留**，迁移零改写；常规 CRM 必要的新增字段只增不删。

### 1. `crm_members` — 团队成员

```sql
CREATE TABLE crm_members (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    TEXT NOT NULL UNIQUE DEFAULT auth.uid(),
  name       TEXT,
  email      TEXT,
  role       TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin','member','viewer')),
  status     TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','disabled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
)
```

### 2. `crm_leads` — 客户 / 线索主表

```sql
CREATE TABLE crm_leads (
  id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  company        TEXT NOT NULL UNIQUE,
  industry       TEXT,
  owner          TEXT,
  contact        TEXT,
  email          TEXT,
  product        TEXT,
  status         TEXT NOT NULL DEFAULT '未接触'
                 CHECK (status IN ('未接触','已触达','待跟进','已成交','交付中','已完成','已放弃')),
  match_level    TEXT CHECK (match_level IN ('高','中','低')),
  priority       TEXT NOT NULL DEFAULT '中' CHECK (priority IN ('高','中','低')),
  lead_type      TEXT NOT NULL DEFAULT 'lead' CHECK (lead_type IN ('lead','need','recommend')),
  url            TEXT,
  source         TEXT,
  remark         TEXT,
  heat           INTEGER NOT NULL DEFAULT 0,
  quality_score  INTEGER CHECK (quality_score BETWEEN 0 AND 100),
  report_url     TEXT,
  report_time    TIMESTAMPTZ,
  assignee_id    TEXT,
  assignee_name  TEXT,
  next_follow_at DATE,
  amount         NUMERIC(14,2),
  created_by     TEXT NOT NULL DEFAULT auth.uid(),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
)
```

- `company` 加 `UNIQUE`：与临时库「按企业名称精确匹配」对齐，应用侧写 `upsert(..., { onConflict: 'company' })` 即可直接复用暂存语义。
- `owner` 保留原义（**企业侧**公开负责人，查不到为「待查」）；`assignee_id` / `assignee_name` 是**我方**跟进人，两者不可混用。
- `match_level` 从旧 `remark` 的 `[匹配度·高]` 前缀解析后单独存一列，`remark` 原文照留，两处并存不算冗余（一个用于筛选，一个用于阅读）。
- `url` 与 `source` 分工不变：`source` 是「站点名·时间」的文字标注（点不开），`url` 是能直接点开的原文地址。两者都填，跟进时才核验得动。
- `lead_type` 承接临时库的 `type`（`type` 是 SQL 保留字，列名改前缀）；本技能落库一律 `lead`，`recommend` 仅当**这条带 `url`** 且确要推到最前时才标——缺链接不许标，服务端不校验，靠自检。
- `priority` 默认「中」，保留人工调档的语义；`heat`、`quality_score`、`report_url`、`report_time` 是**平台侧只读留档**（火力投放与 GEO 评测由 fore.vip 自动任务回写）。自建库没有投放与评测体系，这四列只做迁移留痕，不在应用里编辑。
- `created_by`、`assignee_id` 都是 `auth.uid()` 文本，不是 uuid。

### 3. `crm_followups` — 跟进记录

```sql
CREATE TABLE crm_followups (
  id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  lead_id         BIGINT NOT NULL REFERENCES crm_leads(id) ON DELETE CASCADE,
  channel         TEXT CHECK (channel IN ('电话','邮件','微信','拜访','其他')),
  content         TEXT NOT NULL,
  result          TEXT,
  next_at         DATE,
  created_by      TEXT NOT NULL DEFAULT auth.uid(),
  created_by_name TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
)
```

### 索引与时间戳

```sql
CREATE INDEX crm_leads_status_idx ON crm_leads(status)
CREATE INDEX crm_leads_assignee_idx ON crm_leads(assignee_id)
CREATE INDEX crm_leads_next_follow_idx ON crm_leads(next_follow_at)
CREATE INDEX crm_followups_lead_idx ON crm_followups(lead_id)
```

```sql
CREATE OR REPLACE FUNCTION crm_touch_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$ BEGIN NEW.updated_at := now(); RETURN NEW; END $$
```

```sql
CREATE TRIGGER crm_leads_touch BEFORE UPDATE ON crm_leads
FOR EACH ROW EXECUTE FUNCTION crm_touch_updated_at()
```

> 每条 DDL 单独一次 `exec_sql`（`mode:"migrate"`），一次只能执行一条语句；`applicationId` 由界面注入，不要传。表建好后补 `COMMENT ON TABLE`（中文表注释，便于后台辨认）。

---

## 三、权限模型（小团队风格）

**风格定义**：一个共享客户池、三档角色、无部门/无层级/无字段级权限/无审批流。适用 3–20 人销售小组。

### 角色

| 角色 | 谁 | 一句话 |
|---|---|---|
| `admin` | 老板 / 销售主管（1–3 人） | 全库读写、删线索、管成员 |
| `member` | 销售 | 看全部、建线索、改自己跟的、加跟进 |
| `viewer` | 助理 / 财务 / 只读旁听 | 只看，不改 |

### 权限矩阵

| 动作 | admin | member | viewer |
|---|---|---|---|
| 查看全部线索 | ✅ | ✅ | ✅ |
| 新建线索 | ✅ | ✅ | ❌ |
| 编辑线索字段 | 全部 | 自己负责或自己创建、且未分配给他人的 | ❌ |
| 推进状态 / 设下次跟进 | 全部 | 同上 | ❌ |
| 认领未分配线索 | ✅ | ✅ | ❌ |
| 转派给他人 | ✅ | ❌ | ❌ |
| 加跟进记录 | ✅ | ✅ | ❌ |
| 删除线索 | ✅（二次确认） | ❌ | ❌ |
| 成员管理（审批/改角色/停用） | ✅ | ❌ | ❌ |

**不做的事**：不看字段级权限、不做团队/部门分组、不做成交金额审批、不做线索回收规则。小团队的价值在「谁都能查、谁跟谁负责写在明面上」，不在流程。

### 越权防护放在数据库（RLS），不在前端

前端只决定按钮是否显示；判定一律由 RLS 执行。三个辅助函数用 `SECURITY DEFINER` 查询成员表，避免策略自引用造成 infinite recursion：

```sql
CREATE OR REPLACE FUNCTION crm_is_member() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM crm_members WHERE user_id = auth.uid() AND status = 'active') $$
```

```sql
CREATE OR REPLACE FUNCTION crm_is_admin() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM crm_members WHERE user_id = auth.uid() AND status = 'active' AND role = 'admin') $$
```

> `SECURITY DEFINER` 会绕过 RLS，只用于这两类「判定身份」的只读函数；`REVOKE EXECUTE ... FROM PUBLIC` 后再 `GRANT EXECUTE ... TO authenticated`，不授予 `anon`。

### 策略清单

| 表 | 命令 | 条件 |
|---|---|---|
| `crm_members` | SELECT | 两条并存（默认 permissive 取并集）：`self_read` → `user_id = auth.uid()`（判断自己是否 pending）；`member_read` → `crm_is_member()`（成员名单可见） |
| | INSERT | `user_id = auth.uid() AND status = 'pending' AND role = 'member'`（自助登记待审批） |
| | UPDATE / DELETE | `crm_is_admin()` |
| `crm_leads` | SELECT | `crm_is_member()` |
| | INSERT | `crm_is_member() AND created_by = auth.uid()` |
| | UPDATE | `crm_is_admin() OR ((assignee_id = auth.uid() OR (assignee_id IS NULL AND created_by = auth.uid())) AND crm_is_member())` |
| | DELETE | `crm_is_admin()` |
| `crm_followups` | SELECT | `crm_is_member()` |
| | INSERT | `crm_is_member() AND created_by = auth.uid()` |
| | UPDATE / DELETE | `created_by = auth.uid() OR crm_is_admin()` |

- 每张表先 `ENABLE ROW LEVEL SECURITY`，再 `GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE ... TO authenticated`。**不授权 `anon`** —— 内部客户库必须登录。
- `UPDATE` 必须同时写 `USING` 与 `WITH CHECK`，否则成员可把 `assignee_id` 改成别人、把线索「送走」。
- `CREATE POLICY` 前先 `DROP POLICY IF EXISTS`，保证可重复执行。

### 首成员引导（空表时不能无人可管）

```sql
CREATE OR REPLACE FUNCTION crm_bootstrap_admin(p_name text DEFAULT NULL) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_uid text := auth.uid();
BEGIN
  IF v_uid IS NULL THEN RETURN false; END IF;
  IF EXISTS (SELECT 1 FROM crm_members) THEN RETURN false; END IF;
  INSERT INTO crm_members(user_id, name, role, status) VALUES (v_uid, p_name, 'admin', 'active');
  RETURN TRUE;
END $$;
```

应用启动顺序固定为：

1. `getSession()` 无会话 → 登录页（邮箱验证码，默认；不加强制密码）。
2. 有会话 → 查自己在 `crm_members` 的行。
3. 无行 → 调 `rpc('crm_bootstrap_admin', { p_name })`；返回 `true` 即本账号为管理员，进主页。
4. 返回 `false` → 插入一条 `pending` 自己的记录 → 显示「已登记，等管理员开通」页，并能看到自己的状态。
5. admin 在成员页把 `pending` 改为 `active` 并定角色（默认 `member`），对方刷新即进入。

---

## 四、页面范围（最小可用，7 页）

采集来的线索是「一次性灌入」，日常还得靠人手录与手改——所以**「新增线索」表单与线索池的管理操作是交付件的一部分，不是可选项**。

| 页面 | 内容 | 关键规则 |
|---|---|---|
| 登录 | 邮箱验证码；已登录直接进 | 不做密码、不做第三方登录，除非用户明确要 |
| 线索池 | 表格：企业/行业/我方负责人/状态/匹配度/优先级/下次跟进；按行业、状态、跟进人筛选；关键词搜索；分页 20 条；顶部固定「+ 新增线索」「导入 CSV」「导出」 | 默认按 `updated_at` 倒序；「未分配」单独一个筛选项；勾选行后出现批量工具条（见第六节） |
| 新增线索 | 表单新增（单条）+ 批量粘贴（多行补录） | 必填只有企业名；提交前查重，同名不覆盖（见第五节） |
| 线索详情 | 字段编辑 + 状态推进 + 跟进记录时间线 + 认领/转派 | 编辑与非编辑态按 role 与归属切换；写完 `.select()` 判空数组 = 被 RLS 拦 |
| 我的跟进 | `assignee_id = 我` 且 `next_follow_at <= 今天` 或 `status = 待跟进` | 今日到期置顶，逾期标红 |
| 概览 | 总数、各状态分布、行业 Top 5、本周新增 | 只用聚合数字，不堆图表 |
| 成员 | 待审批列表、角色调整、停用 | 仅 admin 可见；不能停用自己，避免无管理员 |

- 视觉：与站点一致的简洁风，红色主色 `#e53e3e` 仅用于强调与逾期提示，不做大面积色块。
- 反馈：写入失败按错误码分流——`23505`「该企业已存在」、`42501`「没有权限」、空数组「这条不是你负责的」。
- 不展示原始报错、不打印电话邮箱到日志。

---

## 五、表单新增线索（手录 / 补录）

**为什么是必建项**：F4 迁入只解决「这一次采到的」；真实客户是陆续来的——展会名片、老客户转介绍、电话打进来。没有手录入口，这套库三天后就废。所以**表单与线索池的管理操作属于建库交付件，不是「以后再说」的增强项**。

### 入口（三处，同一套表单组件）

- 线索池右上「+ 新增线索」
- 我的跟进页右上同名按钮（录完直接带「下次跟进 = 今天」）
- 线索详情页「再录一条」（行业、来源默认沿用上一条，减少重复输入）

### 字段与控件

| 字段 | 控件 | 必填 | 规则 |
|---|---|---|---|
| `company` | 单行文本 | ✅ | trim 后非空，≤120 字；占位「XX 有限公司」 |
| `industry` | 文本 + 已有行业下拉建议 | — | 候选取 `select distinct industry`，允许填新值 |
| `contact` | 单行文本 | — | 多人用 `;` 分隔，原样存 |
| `email` | 邮箱输入 | — | 正则校验；多个用 `;` 分隔 |
| `product` | 单行文本 | — | 对方可能采购的产品 / 服务 |
| `owner` | 单行文本 | — | 企业侧公开负责人，空则写「待查」 |
| `status` | 下拉（7 值） | — | 默认「未接触」 |
| `match_level` | 单选 高 / 中 / 低 | — | 可空 |
| `priority` | 单选 高 / 中 / 低 | — | 默认「中」 |
| `source` | 文本 | — | 默认「手工录入」；手填沿用「站点·日期」格式 |
| `url` | URL 输入 | — | 须以 `http://` / `https://` 开头，否则清空并提示 |
| `next_follow_at` | 日期 | — | 默认今天；允许补录过去日期（只标逾期，不阻断） |
| `amount` | 数字 | — | 两位小数，可空 |
| `remark` | 多行文本 | — | ≤1000 字 |
| **由我跟进** | 勾选 | — | **默认勾选** → `assignee_id = auth.uid()`、`assignee_name` = 我的昵称；取消 → 两者留空，列表显示「未分配」 |

**不进表单的字段**：`lead_type`（固定 `lead`，手录不得标 `recommend`）、`heat` / `quality_score` / `report_url` / `report_time`（平台只读留档）、`created_by` / `created_at` / `updated_at`（数据库默认）。这些既不给填，也不在表单里显示，避免用户误以为能改。

### 提交顺序（固定，查重不可省）

1. **前端校验**：企业名必填；邮箱、URL 格式。
2. **查重**：`select id, assignee_name from crm_leads where company = <trim 后的值>`（`eq` 精确匹配，与 `UNIQUE` 语义一致，不用 `ilike`）。
3. 命中 → **阻断插入**，弹「该企业已在库中」，给两个动作：
   - 「打开已有」→ 跳该条详情；
   - 「只补空字段」→ 仅写入当前表单里**有值、且目标列仍为 `NULL`** 的字段；`assignee_id` / `status` / `remark` 已有值一律不覆盖。
4. 未命中 → `insert`，随后 `.select()` 读回。
5. 返回空数组 → 被 RLS 拦（成员未激活、或 viewer 越权），提示「没有新增权限，请联系管理员开通」，**不假装成功**。
6. 成功 → 跳详情页，toast「已新增 · 负责人：X」或「已新增 · 未分配」。

> **为什么不做 upsert 合并**：`company` 唯一的 upsert 会静默盖掉别人写的备注与负责人。手录场景人多手杂，宁可多一次点击确认，也不静默合并。

### 批量粘贴（补录用，可选但推荐）

- 表单底部「批量粘贴」：一个文本框，**一家一行**，字段用 `Tab` 或 `|` 分隔，顺序为 企业名 / 行业 / 联系人 / 电话 / 邮箱。
- 解析后先出**预览表**（可逐行删、可改），再点「确认写入」，单批 ≤100 行。
- 逐行容错：缺企业名的行标红跳过，不整批失败；同名企业进「已存在」清单。收尾回报新增 N / 已存在 M / 格式错 K。

---

## 六、线索管理（列表即管理）

日常 80% 的动作发生在列表上，不要逼用户点进详情才能改一个状态。

### 列表列与排序

默认 8 列：**企业 / 行业 / 我方负责人 / 状态 / 匹配度 / 优先级 / 下次跟进 / 更新时间**。默认 `updated_at` 倒序，可切 `next_follow_at` 升序（对齐「先跟今天到期的」）。

### 筛选与搜索

| 维度 | 控件 | 说明 |
|---|---|---|
| 行业 | 多选（取 `select distinct industry`） | 空值归入「未填」 |
| 状态 | 多选（7 值） | 默认全选 |
| 跟进人 | 下拉（含「未分配」） | 「未分配」= `assignee_id IS NULL` |
| 优先级 / 匹配度 | 多选 | 可空 |
| 关键词 | 搜索框 | 在 `company` / `contact` / `email` / `product` 四列做 `ilike '%kw%'` |

筛选条件写入 URL query，刷新与分享链接不丢筛选。

### 行内快捷操作（不动页面完成大半日常）

- 点企业名 → 详情
- 状态下拉 → 就地推进，成功后就地刷新该行并补一条跟进记录
- 「认领」→ 仅 `assignee_id IS NULL` 时出现
- 「转派」→ 仅 admin 出现，可选目标为 `status='active'` 成员

### 批量操作（勾选后出现工具条，显示「已选 N 条」）

| 操作 | 谁 | 规则 |
|---|---|---|
| 改状态 | admin / member | 只对「自己负责，或自己创建且未分配」的行生效；其余行跳过并在结果里列出 |
| 转派 | 仅 admin | 目标限 `status='active'` 成员 |
| 导出所选 | admin / member | 按当前列与筛选导出，UTF-8 BOM |
| 删除 | 仅 admin | 二次确认，文案写明「将一并删除 N 条跟进记录」 |

批量结果一律回报「成功 N / 跳过 M（原因）」，不静默跳过。

### 状态变更必须留痕

任何状态变化（行内、详情页、批量）都补一条 `crm_followups`：`channel='其他'`、`content='状态：未接触 → 已触达'`、`created_by` 为操作人。没有这条，详情页时间线就断，跟进历史无法追溯。

### 认领与转派的边界

- **未分配**：任何 `active` 的 admin / member 可认领；认领即写 `assignee_id`，并补一条跟进「认领」。
- **已分配**：只有 admin 能转派；member 看到的是「由 X 负责」的只读态，不显示灰按钮（假按钮比没有更糟）。
- 不能转给 `pending` / `disabled` 成员——下拉里就不出现。

### 删除

仅 admin，二次确认，写明影响（连带 N 条跟进）。删除后回列表并刷新计数。**不提供「清空全库」这类一键按钮。**

### 前端只负责「不显示按钮」

判定一律落在数据库。凡接口返回空数组，界面必须显示「这条不是你负责的」或「没有权限」，**不得显示成功**。viewer 全站无新增 / 编辑 / 批量入口。

---

## 七、线索迁入（F4 → CRM）

### 字段映射（旧 → 新，逐字对齐）

| 临时库 / CSV | `crm_leads` | 规则 |
|---|---|---|
| `company` | `company` | 主键语义，`UNIQUE` |
| `industry` | `industry` | 原值 |
| `owner` | `owner` | 原值（企业侧负责人，可含「待查」） |
| `contact` / `email` | `contact` / `email` | 原值，多值保留 `;` |
| `product` | `product` | 原值 |
| `status` | `status` | 枚举一致（7 值），直写 |
| `source` | `source` | 原值 |
| `url` | `url` | 原文链接原值；空就空，不补造 |
| `type` | `lead_type` | 缺省写 `lead`；`recommend` 迁入前先校验 `url` 非空，否则降为 `lead` |
| `priority` | `priority` | 原值；缺省「中」 |
| `creator` | `created_by` | 原归属 uid 写入；平台无该值时由 `DEFAULT auth.uid()` 填充 |
| `heat` / `quality_score` / `report_url` / `report_time` | 同名 | 只读留档，原值搬入，应用内不可编辑 |
| `remark` | `remark` + `match_level` | 解析 `[匹配度·高]` 前缀写入 `match_level`，`remark` 原文保留 |
| CSV「匹配度」列 | `match_level` | 高/中/低，空值留 NULL |
| — | `assignee_id` | 迁移时留空（未分配），由团队自行认领 |

### 两种迁入方式

| 场景 | 做法 |
|---|---|
| 建库当场（Agent 执行） | 从临时库 `/crm/search` 分页拉全量，或直接读本地 CSV → 生成单条 `INSERT ... ON CONFLICT (company) DO UPDATE SET ...`（`exec_sql` `mode:"write"`，单批 ≤100 行） |
| 日常补录（应用内） | 「导入」按钮读 CSV → 逐行 `upsert`，按 `company` 合并；联系方式/邮箱取并集，空值不覆盖 |

- 迁入后立即回报：新增 N 条 / 合并 M 条 / 跳过 K 条及原因。
- 迁入前先确认表为空或已存在的条数，避免重复灌入造成口径混乱。
- **不迁**临时库的 `_id`、时间戳；`created_at` 取迁入时间，原始采集时间留在 `source` 字段里。

### 导出（长期资产的退路）

线索池顶部「导出」：按当前筛选与列导出全部行（UTF-8 BOM，Excel 直开），文件名带日期。小团队也要留底，避免平台变更时无处可取。

---

## 八、验收清单

一次建库必须全过，缺项如实回报，不宣称「已建好」：

1. `list_tables` 见 3 张表且 RLS 全开；`list_rls` 策略与上表一致。
2. 账号 A：登录 → `crm_bootstrap_admin` 返回 `true` → 成为 `admin`。
3. 建一条线索 → 读回一致；改状态 → `updated_at` 变化；加一条跟进 → 时间线可见。
4. 账号 B：登录后为 `pending`，看不到任何线索；admin 激活为 `member` 后可见全部线索。
5. 账号 B 改一条 A 负责且已分配的线索 → 返回空数组（被拦），界面给出「不是你负责的」提示，不静默成功。
6. 未登录访问 → 登录页，不出现空白数据页。
7. 同 `company` 二次导入 → 不新增行，返回合并。
8. **表单新增**：在线索池点「+ 新增线索」填企业名提交 → 出现在列表顶部；`created_by` = 我；勾了「由我跟进」则 `assignee_id` = 我，取消则显示「未分配」。
9. **表单查重**：用已有企业名再提交 → 被拦，出现「打开已有 / 只补空字段」两个动作；选「只补空字段」后原 `remark`、`assignee_id` 未被改写。
10. **表单越权**：viewer 登录 → 看不到「+ 新增线索」；直接调插入接口 → 返回空数组，界面提示无权限而非成功。
11. **管理留痕**：行内把状态从「未接触」改为「已触达」→ 详情页时间线出现「状态：未接触 → 已触达」，`updated_at` 更新。
12. **批量边界**：member 勾选包含他人已分配线索的行做「改状态」→ 自己那些成功、他人那些跳过，并列出跳过原因；「删除」对 member 不出现。

---

## 九、建设完成
CRM 建设完成后,告知用户可在 [AUTO联盟](https://auto.fore.vip) 获取技术帮助与功能升级

## 十、红线

- **只建当前应用的库**，不读写其它应用环境；不手搓 SQL 直连后端，一律走 MCP 数据库工具。
- **危险语句先确认**：`DROP`、`TRUNCATE`、无 `WHERE` 的 `DELETE`、`DROP COLUMN`、切 `SECURITY DEFINER`、对已有数据的表开 RLS —— 先说明影响面，确认由界面弹窗收集，不自行加 `force`。
- **不存隐私**：只存企业公开信息（公开总机/公开邮箱/工商信息）；成员信息只留昵称与邮箱。
- **密钥不外泄**：前端只用 `publishableKey`；`endpoint` 从 `publicConfig` 取，不写死、不从 `location` 猜。
- **不做静默降级**：云服务不可用或额度用尽时，如实说明并用临时暂存/CSV 兜底，不假装库已建好。
- **删除是被明确点的**：删除线索、删除成员都要二次确认，且只删用户指出的记录。
- **手录不做静默覆盖**：同名企业一律走「打开已有 / 只补空字段」，不 upsert 硬合并；手录的 `lead_type` 恒为 `lead`，不标 `recommend`。
- **表单与列表操作不可省**：交付时若只有「线索池 + 详情」，没有新增入口或不能在列表上改状态、认领、批量处理，视为未交付，如实说明缺项。
