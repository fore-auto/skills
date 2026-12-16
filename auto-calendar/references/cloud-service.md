# 日历应用 · 云服务 · SDK · 发布链路

## 激活（workbuddy_cloud_service）

1. `action: "inspect"` 先看 session 已有应用。空 session → 直接 create；多个应用 → 用 AskUserQuestion 让用户选（选项带 applicationId），不擅自归属。
2. `action: "activate"`：
   - `applicationMode: "create"` → **必传 `domainPrefix`**（英文 slug，创建后不可改，如 `xiyue-calendar`），`appName`（≤10 字中文），`intent`（用户原话，不写技术词，如「日历 TODO 保存与行程提醒」）。
   - 复用已有应用 → `applicationMode: "reuse"` + `applicationId`，不会重复弹确认。
   - 确认由可信 WorkBuddy UI 弹窗收集，**不用 AskUserQuestion 问「要不要开通」**；`declinedByUser` 是正常结果，停。
3. 成功返回里取：`applicationId`（wbapp_ 前缀）、`publicConfig.{resourceId, endpoint, oauthRelayBaseUrl, publishableKey}`、`genieFilePath`。
4. `billingStatus=normal|expiring` 且 `provisionStatus=assigned` 才算可用，才写云端代码。

## 本环境工具实参差异（实测）

- 数据库 MCP 工具（`workbuddy_cloudservice_db_exec_sql` / `db_list_tables` / `db_list_rls`）**都要显式传 `applicationId`**，取自 activate 返回值或工作区 applications.yaml。文档里说的「服务端注入 applicationId」在本环境不适用。
- `mode` 决定角色：`read` 只读、`write` 数据变更、`migrate` DDL/RLS/GRANT（管理员、绕 RLS、`auth.uid()` 为 NULL）。
- 一条语句一次调用；多语句会报 `cannot insert multiple commands into a prepared statement`。

## SDK 复用（不要自己造）

- 从同仓 `auto-product-app/template/workbuddy-cloud-sdk.js` 或 `auto-cms-creator` 的副本复制——这是已验证的 IIFE 全局包，暴露 `window.WorkBuddyCloud.createWorkBuddyCloud`。
- **不走 CDN**：单文件静态站用本地 `<script src="assets/workbuddy-cloud-sdk.js">`，离线/无 CDN 也能跑。
- 初始化一次（在 `assets/cloud.js` 里），四个值来自 `window.PUBLIC_CONFIG`（config.js 由脚本写入）。`endpoint` 必传，不硬编码域名、不从 location 推。
- 用户数据必须登录后读写：`cloud.auth.getSession()`；登录方式 WorkBuddy/微信 OAuth（`signInWithOAuth` + `handleWorkBuddyCallback`/`handleWechatWebCallback`）+ 邮箱验证码（`sendOtp`/`verifyOtp`）。
- OAuth 回调要在渲染前消费（`consumeAuthCallback()` 先于 `render()`），否则 code 被页面切换吃掉。

## 发布（workbuddy_sites_deploy）

```json
{
  "action": "deploy",
  "directory": "<目标目录>",
  "appName": "汐玥日历",
  "domainPrefix": "xiyue-calendar",
  "appId": "<激活时的 applicationId>",
  "language": "static",
  "userAskedToPublish": true
}
```

- **复用 `appId`**：换 id 会换域名、云登录 Origin 精确匹配失效。
- `userAskedToPublish: true` 只在用户本轮明确要上线时设；发布是覆盖操作，会顶掉已发出的链接。
- 静态站无需 package.json；本机预览用 `python3 -m http.server <port> --bind 127.0.0.1` 常驻后台。
- 返回 `shareLink` + `verified=true` 才算成功；给出链接后附管理路径说明。

## .genie 标记文件

activate 会在工作区根写 `.<applicationId>.genie`。**必须补 `entryHtml`**：

```
appId: wbapp_xxx
name: 汐玥日历
localDir: <目标目录>
appType: web
entryHtml: index.html
```

相对路径、`.html`/`.htm` 结尾、不带 `..`、不是 URL。交付时 `present_files` 只传这一个标记路径，不传入口 HTML 或任何源码——每个额外路径都会变成一张独立卡片。

## 完成判据

1. activate 成功且计费/供给状态正常。
2. 四表（todos / settings / groups / group_members）+ 4 个函数 + RLS 策略就位，个人与小组往返通过、测试数据清零。
3. 前端 `createWorkBuddyCloud` 调用点 grep 全过、四个配置值都来自 publicConfig。
4. 三视图 / TODO CRUD / 设置 / 宠物 / 小组下拉与共享 TODO 浏览器核对通过（含未登录拦截与成员只读他人 TODO）。
5. 发布 verified、shareLink 可访问、`.genie` 的 entryHtml 已写。
6. 报告里说清：开通了什么、集成了哪些模块、怎么验证、计费影响。
