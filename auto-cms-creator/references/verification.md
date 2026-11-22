# 一次性可用校验（verification.md）

本文件确保应用**创建后能一次性正常使用**，而不是「代码看起来对、接线查起来对」却一登录就卡住。

**核心原则：接线正确 ≠ 可用。** 现有各 references 的验收清单查的是「配置对不对、代码合不合规」（静态核对），本文件补的是「用户能不能真的走一遍」（动态实测）。两者都过才算交付。凡是只做了静态核对就说「可用」，视为未完成。

## 零、为什么会写出「创建了却不能用」的应用

三类高频漏检，交付前逐条自查：

1. **两段式生成残留**：先走了本地版（云服务确认被取消、带 `useLocalImplementation`），后来又升级云版。本地版的 mock 用户、演示 OTP、localStorage 数据层、写死的占位身份，很容易在改造时残留一两处，导致「云版壳 + 本地版逻辑」。按第五节做升级专项校验。
2. **登录只验「发起」不验「回到应用」**：验证了 SDK 加载、OTP 发送、数据库读写，却没验 OAuth 点击后能不能跳去授权页、授权后能不能跳回、跳回后能不能进应用。OAuth 需真实扫码，无法全自动，但**逐环静态核对 + 用户自助验证清单**必须给全（见第二节）。
3. **发布后资源加载没验**：本地预览好好的，发布后因平台 sharecode 机制，相对路径的 `<script>` / `<link>` 请求被拒（403），应用直接白屏。见第四节。

## 一、端到端冒烟测试矩阵（交付前逐行跑）

「自动化」列说明谁来做：✅ 可在本机/线上用浏览器或脚本跑；👤 需真实账号或真实设备，给步骤让用户自助；📋 只能静态核对代码。

| 环节 | 验证动作 | 通过标准 | 失败信号 | 方式 |
|---|---|---|---|---|
| SDK 加载 | 打开应用，控制台看全局对象 | `createWorkBuddyCloud` 可调用，无红字 | 白屏 / `WorkBuddyCloud is not defined` | ✅ |
| 初始化配置 | 断点或 console 打印 CFG | `endpoint` = 发布域名、`publishableKey` 以 `wbpk_` 开头、`oauthRelayBaseUrl` 为官方 Relay 地址，均来自 publicConfig | 硬编码旧域名 / 空值 / 从 location 反推 | 📋+✅ |
| 未登录闸门 | 新隐私窗口打开应用 | 停在登录页，数据区不可见，数据库读返回 0 行或报未登录 | 直接看到数据 / 报错堆栈 | ✅ |
| OTP 登录 | 用真实邮箱或手机收码登录 | 收到码 → 验证成功 → 进入应用，头像/身份正常 | 收不到码 / 验证后卡在登录页 | 👤 |
| OAuth 登录 | 点微信 / WorkBuddy → 授权 → 回到应用 | 跳去授权页 → 同标签页跳回 → 进应用，URL 无残留 code | 点了没反应 / 跳回 404 / 跳回后回到登录页 | 👤（配第二节静态核对） |
| 身份显示 | 登录后看右上角头像/昵称 | 显示真实昵称首字或合理兜底，**不是 anon / C 占位冒充真实身份** | 显示 anon / undefined / 空白 | 👤+📋 |
| 文章读写 | 新建 → 编辑 → 保存 → 刷新 | 刷新后仍在，且只有本账号可见 | 保存后消失 / 串号可见 | ✅+👤 |
| 图片 | 上传 → 插图 → 打开签名链接 | 图片显示，链接可访问 | 403 / 裂图 / 本地路径 | ✅ |
| 发布状态 | 列表右侧菜单切社媒状态 | 切换后刷新回读一致 | 状态丢失 | ✅ |
| 发布后加载 | 线上域名（带 sharecode）打开全部模块 | 无 403、无白屏、各模块可操作 | 某个 script/link 404 或 403 | ✅ |

## 二、登录跳转全链路校验（最高优先级）

这是本次事故的头号问题。OAuth 无法全自动测，但**逐环核对 + 自助清单**能把漏检压到最低。

### 2.1 逐环静态核对（必须每环打勾）

| 环 | 核对点 | 正确形态 |
|---|---|---|
| 1 初始化 | Web 且含微信 / WorkBuddy 登录 | `createWorkBuddyCloud` 带 `oauthRelayBaseUrl`，值来自 publicConfig |
| 2 发起 | `signInWithOAuth` 的 `redirectTo` | **站点根路径**，可带应用自己的 query（如 `?sharecode=…`），但 pathname 必须是 `/`；写法用 `back.toString()` 统一处理微信和 WorkBuddy |
| 3 跳转 | 拿到 `data.url` 后 | `location.assign(data.url)`，**同标签页**，不 `window.open` / `_blank` / iframe；`data.url` 为空要明确报错而非静默 |
| 4 回调分派 | 入口在路由守卫**之前** | 有 `code` 或 `error` 时按 `provider` 二选一调 `handleWechatWebCallback` / `handleWorkBuddyCallback`，只调一个；无 `code` 走 `getSession()` 恢复 |
| 5 清 URL | 回调成功后 | 只删 `code` / `state` / `provider`，**保留** `sharecode` 等业务 query，用 `history.replaceState` |
| 6 进应用 | 拿到 session 后 | `enterApp()` / `goToApp()` 真正切换视图并加载数据，不是停在登录页 |
| 7 身份 | 进应用后 | `session.user` 落到当前用户变量，头像/昵称按第三节规则显示 |

> 关键澄清（官方权威）：Relay 回跳**会带上 `provider` 参数**，且会把 `code` / `state` / `provider` 追加到 `redirectTo` 已有的 query 后面。所以第 5 环必须保留 `sharecode`——否则用户授权后落地到没有 sharecode 的地址，可能被平台拒绝访问。微信和 WorkBuddy 的 `redirectTo` 都要用带业务 query 的 `back.toString()`，不要一个用 `location.origin`、一个用 `back.toString()` 造成不一致。

### 2.2 用户自助验证清单（交给用户照做）

因为需真实账号，生成应用后把下面这段原样交给用户，让用户按自己开启的方式实测：

```
请按你开通的登录方式各测一次：
1. 用手机/浏览器打开应用（用正式分享链接，别用本地预览）。
2. 点登录按钮 → 应当跳到授权页/收到验证码。
3. 完成授权/输入验证码 → 应当自动回到应用后台，而不是停在登录页或 404。
4. 回到后台后，看右上角头像/昵称是不是你本人的。
5. 刷新一次页面 → 应当仍是登录态，且 URL 里没有残留的 code/state。
任一步不对，把「卡在第几步 + 屏幕显示 + 浏览器控制台报错原文」发回来。
```

### 2.3 无法验证时的诚实标注

- 沙箱 / localhost 里 OAuth 回调被 Relay 拒绝，属平台边界：**如实标注「此方式需在发布域名上用真实账号验证」**，不写 mock 登录、不用假 session 冒充「已通过」。
- 管理端 provider 开关未开时，SDK 会报错：如实报「某登录在管理端未打开」，不在前端打补丁顶替。

## 三、用户身份 / 创建者显示校验

本次「创建者异常」的根因区。生成任何显示用户身份的 UI 前，按本节实现。

### 3.1 身份字段只从 session.user 取

```js
const { data: session } = await cloud.auth.getSession()
const user = session?.user
// 昵称：优先官方字段，不要臆造 user_metadata / email 前缀
const displayName = user?.name || ''
// 头像：官方 avatarUrl
const avatar = user?.avatarUrl || ''
```

- 昵称用 `session.user.name`，头像用 `session.user.avatarUrl`——这是官方字段。不编造 `user_metadata.name`、不从 email 猜昵称、不伪造头像地址。
- 微信 / WorkBuddy OAuth 登录可能**没有** name / email，这是正常的。缺省时走第三节 3.2 的兜底，不当成登录失败。

### 3.2 兜底是「展示占位」不是「身份数据」

| 情况 | 正确兜底 | 禁止 |
|---|---|---|
| 无名 | 显示一个中性字（如「我」或首字母）作**纯视觉占位** | 把 "anon" / "C" / "用户" 写进 `owner_id`、文章作者字段或当作真实昵称保存 |
| 无头像 | 显示默认色块 / 首字 | 伪造一个 avatarUrl |
| 未登录 | 不显示身份区，停在登录页 | 显示任何假身份 |

- 「本地版 mock 用户」的字段（如写死的 nickname、uid=「demo」）**升级云版时必须全部移除**，不能残留成一个永远显示创建者异常的值。
- 任何写库操作都不传 `owner_id` / 作者字段，由服务端 `DEFAULT auth.uid()` 填（见 `references/schema.md`）。前端一旦手传身份，就会出现「创建者异常」。

### 3.3 跨登录方式一致性

四种登录方式拿到的 `session.user` 结构应被同一套显示逻辑处理。不要为微信单独写一套、为 OTP 另写一套。核对：切到任一登录方式，头像/昵称区都用同一个渲染函数，且都不出现 anon / undefined / NaN。

## 四、发布后线上校验（sharecode 与资源加载）

本次「SDK 相对路径 403」的根因区。平台静态托管对线上资源请求有 sharecode 约束：本地预览能加载的**相对路径**外部资源，发布后可能 403。

### 4.1 资源引入规则

| 资源 | 本地预览 | 发布后 | 结论 |
|---|---|---|---|
| `<script src="./sdk.js">` 相对路径 | 可加载 | 请求不带 sharecode → 403 | **禁止**，发布必挂 |
| `<link href="https://cdn/...">` 外部 CDN | 可能可达 | 视平台策略，可能 403 或被拦 | 不依赖 |
| SDK 内联进 HTML `<script>` | 可加载 | 随页面一起带 sharecode，正常 | **推荐**：把 SDK 内联 |
| 图片 / 数据接口 | 走 SDK | 走 SDK | 不经手写成相对路径 fetch |

- 单文件 CMS 发布时，**把 SDK 内容内联进 HTML**，不保留 `<script src="./workbuddy-cloud-sdk.js">`。内联前确认 SDK 文本不含 `</script>`，否则会提前闭合标签。
- 任何新增的外部 JS / CSS 资源，都要问一句「发布后带不带 sharecode」，答不出就内联或不用。

### 4.2 发布配置

- 用 `workbuddy_sites_deploy`，`appId` 复用本应用 `applicationId`，保住保留域名与 Origin；换 id 会让云端登录失效。
- 发布后用**正式分享链接**（带 sharecode）复测，不是用 localhost。核对 `endpoint` 与发布域名一致。

### 4.3 线上实测最小集

发布后至少跑：应用能打开（不白屏）→ SDK 全局对象在 → 未登录闸门生效 → 一种登录能进 → 一页数据能读。任一不过，先修资源加载 / 配置，别急着交付。

## 五、本地版 → 云版升级专项（两段式场景）

当 P2 走了本地实现（`cancelled` 且 `useLocalImplementation: true`）、之后用户又要求上云时，走完整升级校验，不能只改数据层：

| 检查项 | 本地版残留形态 | 升级动作 |
|---|---|---|
| 数据层 | `localStorage.getItem` / `JSON.parse(localStorage...)` | 全部换 `cloud.database.from(...)` async 调用；不留本地读写分支 |
| 用户体系 | 写死 uid / demo nickname / 演示 OTP（验证码屏幕显示） | 换真实 `getSession()` + `sendOtp/verifyOtp` + OAuth；演示 OTP 必须删除 |
| 登录入口 | 微信/WorkBuddy 标注「本地不可用」 | 接真实 provider，按第二节全链路核对 |
| 图片 | dataURL 存本地 | 换 `cloud.storage.upload` + `createSignedUrl` |
| 身份显示 | 占位创建者 / 写死头像 | 按第三节从 `session.user` 取 + 合规兜底 |
| 配置 | 无 CFG 或 CFG 是占位 | 填真实 publicConfig，`endpoint` = 发布域名 |
| 资源 | CDN / 相对路径 | 按第四节内联 SDK |
| 本地数据 | localStorage 里有测试/演示数据 | 明确告知用户「本地数据不会自动迁移」；不留假数据冒充云端 |

升级完成后，按第一节矩阵**整体重跑一遍**，不能只测改动的那块——本地版和云版的接缝最容易出错。

## 六、失败决策树

| 现象 | 先查 | 再到 |
|---|---|---|
| 点登录没反应 | 按钮 handler 是否绑定、`signInWithOAuth` 是否报错、`data.url` 是否为空（第 2 环） | `references/auth.md` 对应方式 |
| 授权后跳回 404 / 白屏 | `redirectTo` 是否子路径、是否丢了 sharecode（第 2 / 4 环） | 本节 4.1 + `references/cloud-service.md` |
| 跳回后停在登录页 | 回调分派是否在守卫前、`provider` 是否核对、清 URL 后是否 `enterApp()`（第 4 / 6 环） | `references/auth.md` 回调分派 |
| 创建者显示 anon / 错位 | 是否手传 owner_id、是否残留本地 mock user、兜底是否被当真实身份（第三节） | `references/schema.md` + 本节 3.2 |
| 线上白屏 / 某资源 403 | 是否相对路径外部资源、SDK 是否内联（4.1） | 本节第四节 |
| 数据串号 / 读不到 | RLS 策略、`owner_id DEFAULT auth.uid()`、是否用 serve role 硬读 | `references/schema.md` |

## 七、一次性可用红线（未过不算交付）

1. 只做了静态核对、没做第一节矩阵的 → 不算「可用」，须标「待验证」并给用户自助清单。
2. OAuth 没在发布域名用真实账号验过，却写「登录已通过」→ 停，如实标注。
3. 身份显示出现 anon / 写死创建者 / 手传 owner_id → 停，按第三节修。
4. 发布后有相对路径外部资源、SDK 未内联 → 停，按第四节修。
5. 两段式升级只改数据层、没整体重跑矩阵 → 停，按第五节重来。
6. 用 mock session / 假数据冒充云端可用 → 红线中的红线，一律禁止。

交付报告必须写明：各项是「已实测通过」还是「待用户自助验证」，以及需要用户配合验证的具体步骤。
