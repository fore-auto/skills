# 登录四方式（auth.md）

CMS 支持四种登录：微信、WorkBuddy、邮箱、手机号。**按需开启**，用户点选哪几种就实现哪几种，不默认全开。所有方法来自 `@tencent-ai/workbuddy-cloud-sdk`，初始化见 `references/cloud-service.md`。完整签名与验收以 `cloud-service` skill 的 `references/auth/code-generation.md` 为准。

## 零、选择规则

| 用户说法 | 开启方式 |
|---|---|
| 微信登录 / 微信一键登录 / 微信授权 / 微信扫码 | Web 微信登录（`signInWithOAuth({provider:'wechat'})`） |
| WorkBuddy 登录 / WorkBuddy 账号 / 统一认证 | WorkBuddy 账号登录（`signInWithOAuth({provider:'workbuddy'})`） |
| 邮箱登录 / 邮箱注册 / 邮件验证码 | 邮箱 OTP |
| 手机号登录 / 短信验证码 / 手机注册 | 手机号 OTP |
| 笼统说「加登录 / 登录注册 / 个人中心」 | 默认手机号 OTP + 微信登录；邮箱仍支持但非必需，WorkBuddy 登录不在默认内，要用户点名才加 |
| 明确指定某一种（如「只要邮箱」） | 只开那一种，优先于默认值 |

生成登录 UI 不等于开启 Provider。开关在 WorkBuddy 管理端，SDK 不提供开关能力；开关关着时如实报「未打开某登录」，不在前端打补丁、不换方式顶替。

## 一、统一初始化

四方式共享同一个 `cloud` 实例。Web 应用**必须**带 `oauthRelayBaseUrl`：

```js
const cloud = WorkBuddyCloud.createWorkBuddyCloud({
  endpoint: CFG.endpoint,
  oauthRelayBaseUrl: CFG.oauthRelayBaseUrl,
  publishableKey: CFG.publishableKey,
})
```

## 二、微信登录（Web）

一条 OAuth 流程覆盖快捷登录与扫码两种交互，由微信客户端条件决定，不建两套协议、不做本地客户端探测。

登录按钮（返回 URL，不自动跳转）：

```js
const { data, error } = await cloud.auth.signInWithOAuth({
  provider: 'wechat',
  redirectTo: location.origin,   // 站点根，不要 /auth/callback 之类子路径
})
if (error) showLoginError(error.message)
else location.assign(data.url)
```

应用入口在路由守卫**之前**分派回调。同一个页面若同时开了微信和 WorkBuddy，必须按 `provider` 参数二选一调用，不能无条件都调（微信处理器遇到 WorkBuddy 回调会报错）：

```js
async function restoreAuth() {
  const url = new URL(location.href)
  if (!url.searchParams.has('code') && !url.searchParams.has('error')) {
    return continueNormalStartup()   // 普通访问：getSession() 恢复会话
  }
  const provider = url.searchParams.get('provider')
  if (provider !== 'wechat' && provider !== 'workbuddy') {
    return showLoginError('授权回调缺少有效的登录方式，请重新登录。')
  }
  const handler = provider === 'wechat'
    ? cloud.auth.handleWechatWebCallback
    : cloud.auth.handleWorkBuddyCallback
  const { data: session, error } = await handler.call(cloud.auth)
  if (error) showLoginError(error.message)
  else if (session) {
    for (const k of ['code','state','provider']) url.searchParams.delete(k)
    history.replaceState(null, '', url.pathname + url.search + url.hash)
    goToApp()
  } else continueNormalStartup()
}
await restoreAuth()
```

要点：
- `redirectTo` 必须是**已发布 HTTPS 域名的根路径**。子路径因静态托管无 history fallback 会 404 丢 code；`localhost` / 预览域名被 Relay 拒绝，发布前无法真实验证，属平台边界，如实说明而非造 mock。
- 同标签页跳转（不要 `window.open` / `_blank`）。回调成功后清 URL 中的 `code` / `state`，否则刷新会重放一次性 code 造成「已登录却报登录失败」。
- 不要向用户索要微信 AppID / AppSecret，不放进代码；管理端 switch 由平台持有。
- Web 端绝不出现 `wx.login` / `signInWithWechat`（那是小程序 runtime）。

## 三、WorkBuddy 账号登录（Web）

同样走 Relay，`redirectTo` 用站点根，可带应用自己的业务查询参数（回调只清理 `code` / `state` / `provider`）：

```js
const back = new URL(location.href)
back.pathname = '/'
for (const k of ['code','state','provider']) back.searchParams.delete(k)
const { data, error } = await cloud.auth.signInWithOAuth({
  provider: 'workbuddy',
  redirectTo: back.toString(),
})
if (error) showLoginError(error.message)
else location.assign(data.url)   // 同标签页
```

回调分派复用上面 `restoreAuth()` 的 `provider === 'workbuddy'` 分支，调用 `handleWorkBuddyCallback()`，**不要**调 `handleOAuthCallback()`（退役的 Google 流程）或 `handleWechatWebCallback()`。

要点：
- 按钮文案「使用 WorkBuddy 登录」；`session.user.name` / `avatarUrl` 可选，缺省渲染首字或占位头像，不伪造 name、不编 email。
- PKCE verifier 存在当前标签页 `sessionStorage`，必须同标签页完成；缺 WebCrypto 或可写 sessionStorage 会明确报错，不降级成非 PKCE 请求。
- 运行时需 WebCrypto 与 sessionStorage；发布域名验证，localhost 属平台边界。

## 四、邮箱 OTP

「获取验证码」与「登录 / 注册」是两个独立用户动作，不能在一个 handler 里又发又验：

```js
let pendingEmail = null
async function sendEmailCode(email) {
  const sent = await cloud.auth.sendOtp({ email })
  if (sent.error) return showLoginError(sent.error.message)
  pendingEmail = { email, verificationId: sent.data.verificationId,
                   isExistingUser: sent.data.isExistingUser }
  showCodeSent()               // 进入验证码输入态
}
async function submitEmailOtp(email, code) {
  const p = pendingEmail
  if (!p || p.email !== email) return showLoginError('请先获取当前邮箱的验证码')
  const done = await cloud.auth.verifyOtp({
    email: p.email, verificationId: p.verificationId,
    isExistingUser: p.isExistingUser, token: code,
  })
  if (done.error) return showLoginError(done.error.message)
  pendingEmail = null
  showSignedInView(done.data.user)
}
```

要点：
- 新用户与老用户都只用邮箱 + 验证码完成，**不收密码、不出现密码字段 / 忘记密码**，除非用户明确要密码登录。
- 错误验证码重试：复用同一个 challenge，不发新码；只有显式「重新发送」成功才替换。发送中禁用按钮；倒计时只作用于发送动作，验证码提交始终可用。
- 不对用户暴露邮箱是否已注册。发送失败（含 429）不得进入验证或谎称已发送。

## 五、手机号 OTP

大陆手机号输入先校验，再发码。`/^1\d{10}$/`，否则提示「请输入正确的 11 位手机号」且不发请求；编辑时清错误。

```js
let pendingPhone = null
function onPhoneInput() { setPhoneError('') }
async function sendPhoneCode(phone) {
  if (!/^1\d{10}$/.test(phone)) return setPhoneError('请输入正确的 11 位手机号')
  setPhoneError('')
  const sent = await cloud.auth.sendOtp({ phone })
  if (sent.error) return showLoginError(sent.error.message)
  pendingPhone = { phone, ...sent.data }
  showCodeSent()
}
async function submitPhoneLogin(phone, code) {
  const p = pendingPhone
  if (!p || p.phone !== phone) return showLoginError('请先获取当前手机号的验证码')
  const done = await cloud.auth.verifyOtp({
    phone: p.phone, verificationId: p.verificationId,
    isExistingUser: p.isExistingUser, token: code,
  })
  if (done.error) return showLoginError(done.error.message)
  pendingPhone = null
  showSignedInView(done.data.user)
}
```

要点：
- `email` 与 `phone` 在 `sendOtp` / `verifyOtp` 中**互斥**，验证时用与发送相同的值。
- 号码按输入原样传 `sendOtp({phone})`，SDK 自行规范化，应用不重复加 `+86`。
- 短信无落地链接，`emailRedirectTo` 不适用。OTP 注册不要密码。
- 大陆 UI 的 11 位规则只在明确支持该区号时套用，多地区场景按实际改校验，别一刀切。

## 六、鉴权闸门（四方式通用）

任何用户数据读写前先过闸门。这是 CMS 编辑页、图片上传、文章列表的统一前置：

```js
const { data: session, error } = await cloud.auth.getSession()
if (error || !session) { showLoginView(); return }
```

- 只显式公开读的表可登录前查；Storage 属登录用户，登录前不上传 / 列举 / 下载 / 删除。
- 用户数据行的 `owner_id` 由服务端默认值填，前端不传（见 `references/schema.md`）。
- 会话API：`getUser()` 做服务端校验时用、`refreshSession()` 强制刷新时用、`onAuthStateChange()` 监听登出、`signOut()` 退出并清空已加载数据。`getSession()` 会在临近过期时自动刷新。
- 错误按 `error.kind` 分支：`unauthenticated` / `invalid_grant` 引导重新登录；`network` / `backend-unavailable` 保留当前会话。

## 七、验收清单

- [ ] 登录方式与用户点选 / 默认规则一致，未选方式不出现在 UI。
- [ ] 邮箱 / 手机号 OTP-only 无密码字段与密码 API，每次只传 `email` 或 `phone` 之一。
- [ ] 两组 handler：「获取验证码」只发码、「登录」只验证，提交不发新码；错误码重试复用 challenge。
- [ ] 大陆手机号 10 位点击发码被拦、显示提示、不发请求；11 位以 1 开头发一次。
- [ ] 微信 / WorkBuddy：`redirectTo` 为发布域名根路径，入口按 `provider` 分派且只调一个 handler，成功清 URL，同标签页跳转。
- [ ] 受保护数据前都有 `getSession()` 闸门；无匿名登录、无 mock session、无 localStorage 假用户。
- [ ] 无 `@cloudbase/js-sdk`、无手写 `fetch('/.cloud/auth/**')`。
- [ ] 真实登录在发布域名上验证通过；localhost 未验证的如实标注（平台边界）。
