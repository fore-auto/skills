# 架构与模块

## 文件职责

```
index.html              顶栏 / <main id="view"> / 页脚 / 三个挂载点（view / modal-root / toast-root）
assets/config.js        云端四要素（resourceId / endpoint / oauthRelayBaseUrl / publishableKey）
assets/vendor/          workbuddy-cloud-sdk.js（云端客户端）、qrcode.js（纯本地二维码，无外部依赖）
assets/ui.js            UI   —— 转义、时间、弹层、提示、图片压缩、分享链接、二维码
assets/cloud.js         Cloud —— 唯一数据出入口，统一拆信封
assets/views.js         Views —— 五个视图 + 列表/卡片渲染 + 海报绘制
assets/app.js           App  —— 路由、会话、登录弹层、收藏动作
assets/styles.css       全部样式，无预处理器
```

依赖方向是单向的：`app → views → ui / cloud`，`ui` 与 `cloud` 互不引用。加功能时不要破坏这个方向，否则会出循环引用。

## 路由

hash 路由，`App.parseRoute()` 用 `location.hash` 解析。

| hash | 视图 | 说明 |
|---|---|---|
| `#/` | `Views.home` | 广场：搜索 + 类目筛选 + 列表 |
| `#/p/:id` | `Views.detail` | 产品详情 + 询价 + 收藏 + 分享 |
| `#/publish` | `Views.publish` | 发布表单（新建） |
| `#/publish/:id` | `Views.publish` | 编辑（读 id 进入编辑态） |
| `#/me` | `Views.me` | 控制台：我的产品 / 收到的询价 / 收藏 / 我发出的 / 资料 |
| `#/s/:uid` | `Views.shop` | 分享页：某发布者的全部产品 + 二维码海报入口 |

未登录访问 `#/publish` 与 `#/me` 走 `Views.gate`，展示引导登录的空态，不跳转。

## Cloud 接口

所有方法内部已拆 `{ data, error }` 信封，调用方直接拿数据或 catch。失败抛 `Error`，可带 `.code`。

```js
// 会话与登录
getSession()  signOut()
sendCode(phone, email)        // 二选一，另一个传 null
verifyCode(identifier, token)
oauthUrl(provider)            // 'wechat' | 'workbuddy'，返回跳转地址
consumeAuthCallback()         // 处理 OAuth 回来的 code，必须在 render 之前调用

// 档案
getProfile(uid)  saveProfile(uid, patch, name)

// 产品
listProducts({ keyword, tradeType, category, status, uid, limit })  // 默认 80 条
listMyProducts(uid)          // 含草稿与下架
listShopProducts(uid)        // 分享页用，仅 published
listProductsByIds(ids)       // 收藏页，上限 100
getProduct(id)
insertProduct(payload)  updateProduct(id, patch)  deleteProduct(id, imagePaths)

// 询价与收藏
createInquiry(productId, contact, message, name)
listReceived(uid)  listSent(uid)  markHandled(id)
listFavorites(uid)  addFavorite(productId)  removeFavorite(productId, uid)

// 存储
uploadImage(file, uid, folder)   // 返回云存储路径
```

`PAGE_SIZE = 80` 是列表默认上限，没有分页游标。需要更多就显式传更大的 `limit`，并同步改前端文案。

## UI 工具

| 方法 | 用途 |
|---|---|
| `esc(v)` | HTML 转义，所有插值必须过一遍 |
| `modal({ title, body, foot, wide })` / `closeModal()` / `confirm(msg, cb)` | 弹层 |
| `toast(msg, isError)` | 轻提示，2.8s 自动消失 |
| `compressImage(file, maxWidth, quality)` | canvas 压缩成 data URL，默认 900 / 0.72 |
| `shareUrl(hashPath)` | **生成带 sharecode 的分享链接，sharecode 放 `#` 之前** |
| `qrDataUrl(text, size)` | 本地生成二维码 data URL |
| `downloadDataUrl(dataUrl, name)` | 触发下载，手机 Safari 打开图片长按保存 |
| `copyText(text)` | 剪贴板，含 execCommand 兜底 |
| `tradeBadge(type)` / `firstChar(text)` / `time(iso)` | 展示层小工具 |

`shareUrl()` 的具体行为：从当前地址取 `sharecode` 查询参数，写进 `URL.searchParams`，再设 `url.hash`。这样拼出来一定是 `/?sharecode=X#/s/uid`。手工拼字符串很容易把 code 放到 hash 后面导致网关拦截。

## 列表与卡片的取舍

`Views` 里有两套条目渲染，共用同一份数据：

- `rowItem(product, favorite)` — 列表行，88×72 缩略图 + 标题 + 信息行 + 摘要 + 价格/收藏。广场与收藏页用它。
- `card(product, favorite)` — 4:3 大图卡片。分享页 `shop` 用它，对外展示时大图更有说服力。

`thumb(product)` 决定缩略图：有图用图，无图按 `CATEGORY_HUE` 取类目色相 + 类目首字。同一类目内用 `id % 3` 做 ±14° 微扰，避免整列同色块。色相反值集中在 `CATEGORY_HUE` 一处，换业务只需改这张表。

`rowItem` 会把价格末尾的括号备注拆出来：

```js
const parts = raw.match(/^(.+?)\s*[（(]([^）)]+)[）)]\s*$/)
// 'USD 210.00-340.00 / 台（FOB 宁波）' → 价格 'USD 210.00-340.00 / 台' + 备注 'FOB 宁波'
```

备注进信息行，价格列只留价格。320px 以下屏幕这一条决定标题是否被挤成一字一行。

## 分享页与海报

分享页 `#/s/:uid`：顶部 `shop-hero`（头像首字 + 公司名 + 简介 + 联系方式 + 分享按钮），下方产品卡片墙。`shop-hero` 右侧**不要**放二维码图标——海报入口放在 `#/me` 的 `share-card` 里，分享页只做展示。

海报用 canvas 现画，不依赖图片素材：

- 画布 750×1334（纵向比例，适配微信朋友圈）
- 白卡圆角矩形载公司名、简介摘要、二维码
- 二维码 300×300 居中，`UI.qrDataUrl(link, 300)` 生成
- 底部只显示域名，不显示完整链接（长 URL 会溢出）
- 导出 `toDataURL('image/jpeg', 0.92)` 后走 `downloadDataUrl`

`posterWrap(ctx, text, maxWidth, maxLines)` 是文本换行工具，超出行数自动截断。改海报尺寸时同步调所有 `fillText` 的 y 坐标——写死了位置，改高度会错位。

## 登录

三种方式并存，UI 上是一个弹层：

1. **手机 / 邮箱验证码**（默认）——`sendCode` 后 60 秒倒计时，`verifyCode` 成功即登录，未注册自动建号
2. **微信 OAuth** —— `oauthUrl('wechat')` 跳转，回来时 `consumeAuthCallback()` 换 session
3. **WorkBuddy OAuth** —— 同上，provider 传 `'workbuddy'`

弹层只用一层表单 + 一个 `seg` 切换手机/邮箱，不做多 Tab 分屏，也不做密码登录（这批用户习惯验证码）。

`requireLogin(label, callback)` 是拦截器：未登录时把 callback 存进 `state.pendingAction`、弹登录框，登录成功后自动执行。所有需要登录的动作（收藏、发布、询价）都从这里走。
