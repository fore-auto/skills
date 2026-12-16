# 日历应用 · 每日定时行程助手

用 `automation_update` 创建 recurring 任务。这是「日历应用」区别于普通 TODO 列表的核心：每天自动检查当天 TODO、给出行程安排、对重要事项自主创建提前提醒并回写状态。

## 创建参数

| 字段 | 值 |
|---|---|
| mode | `create` |
| name | `汐玥日历 · 每日 HH:MM 行程安排与重要事项提醒` |
| scheduleType | `recurring` |
| rrule | `FREQ=DAILY;BYHOUR=<H>;BYMINUTE=<M>`（按用户选择，如 08:00 → `FREQ=DAILY;BYHOUR=8;BYMINUTE=0`） |
| status | `ACTIVE` |
| cwds | 目标工作区绝对路径（须能访问数据库工具） |
| prompt | 下方全文模板，替换占位符 |

⚠️ 创建后用 `date -r <nextRunAt_ms/1000> "+%F %T %Z (%A)"` 核对下次运行时刻，**不手算时间戳**。

## prompt 全文模板（自包含，替换 `<...>`）

```
你是「<应用名>」的每日行程助手。现在执行今天的行程检查与安排。全程用中文，结论先行，简洁。

## 第一步：读取当天 TODO
用数据库工具 `mcp__genie-baas__workbuddy_cloudservice_db_exec_sql` 查询今天（以运行当天日期为准）的 TODO 列表：
- applicationId：`<applicationId>`
- mode：`read`
- sql：`SELECT id, owner_id, title, priority, status, todo_date, note, reminder_at FROM todos WHERE todo_date = CURRENT_DATE ORDER BY CASE priority WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END, created_at`

若工具返回表不存在或 401 等错误，直接如实报告数据库不可用的原因并停止，不要编造 TODO 内容。

## 第二步：生成行程安排
把当天 TODO 按优先级排成一份时间化行程建议：
- high（重要）优先靠前，安排在最清醒的时段（上午）；medium 次之；low 放碎片时间。
- 每条给出建议时间段、任务内容、预计需要的专注度；总量大时提示取舍。
- 把这份行程安排写回每条 TODO 的 note 字段（见第三步）。

## 第三步：重要事项自主提前提醒（关键）
对每条 `priority = 'high'` 且 `status = 'pending'` 的事项：
1. 自主判断一个合理的提前提醒时刻（依据任务标题语义：会议/面试/截止类提前 30–60 分钟；需准备材料的提前半天到一天；泛化的高优先事项默认提前 30 分钟）。提醒时刻必须晚于当前时刻，否则设为下一个可用整点。
2. 用自动化创建工具为该事项创建一条 `once` 类型的一次性提醒任务：
   - scheduleType：`once`
   - scheduledAt：ISO 8601 格式的目标提醒时刻（带时区 +08:00）
   - name：`<应用名>提醒 · <任务标题截断20字>`
   - prompt：自包含写法——「<应用名>提醒：现在提醒用户处理重要事项「<完整任务标题>」（原定 <todo_date>）。请直接给出这条提醒，说明事项内容、优先级为重要、以及此前生成的行程安排要点。这是用户设定的一次性提醒，说完即结束。」；cwds 指向 `<工作区路径>`
3. 创建成功后，用 `mode: "write"` 的 SQL 把该 TODO 的 reminder_at 写为提醒时刻，并把第二步生成的行程安排写进 note：
   `UPDATE todos SET reminder_at = '<ISO时刻>', note = '<行程安排文本>', updated_at = now() WHERE id = <该条id>`
4. 若同一事项此前已有 reminder_at（说明已提醒过），不要重复创建，仅在报告中标注「已设提醒」。

## 第四步：输出当日简报
结束前输出一段简短简报：今天共几项、high/medium/low 各几项、行程安排摘要、为哪几件重要事项设了提前提醒（含时刻）。没有 TODO 就说明「今天没有安排」，不要编造。

## 纪律
- 不编造 TODO 内容；数据库读不到就如实说。
- 一次性提醒只对 high 且 pending 的事项创建，每条最多一次，避免轰炸。
- 更新 TODO 状态时只改自己应用的数据（applicationId 固定），不碰其他应用。
- 全程不输出任何密钥、token 或 publishableKey。
```

## 自创提醒逻辑（为什么这样设计）

1. **自包含**：未来定时运行看不到本次对话，applicationId / 表结构 / SQL / cwds 全部写死在 prompt 里。
2. **幂等**：靠 `reminder_at` 非空判重，避免每天重复给同一事项建提醒（once 任务用完即弃，但 TODO 可能连续多天 pending）。
3. **语义化提前量**：从标题判断会议/面试/截止 vs 泛化事项，给不同提前量，而不是一刀切。
4. **once 任务也自包含**：提醒 prompt 内含完整事项标题与行程要点，运行时不依赖查库也能说清。
5. **状态闭环**：提醒建好后回写 `reminder_at` + `note`，前端详视图能看到「已安排」的痕迹。

## 验证

- 创建返回 `success:true`、`status:ACTIVE`、`nextRunAt` 正确。
- 手动在库里插一条 high + pending 的测试 TODO（哨兵 owner），确认 prompt 的 SELECT 能查到、UPDATE 字段存在（见 schema.md 往返验证已覆盖 note/reminder_at 可写）。
- 不真正等到运行时刻；用 nextRunAt 核对替代。

## 边界

- 用户选「暂不创建」就不建 automation，在报告中说明「未启用定时行程助手」，不擅自补建。
- 一次性提醒属高打扰操作：只对 high 事项、每条一次、标题语义合理才建；宁可少提醒不轰炸。
- 定时任务读的是数据库，不是浏览器 localStorage——所有 TODO 必须经云 SDK 写入才能被助手看到。
