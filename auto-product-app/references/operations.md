# 本地验证与发布

## 起预览服务

```bash
cd <项目目录>
python3 -m http.server 8099 --bind 127.0.0.1
```

必须用后台常驻方式启动（`run_in_background`）。用 `&` 挂起的进程会被回收，浏览器打开只会得到 `chrome-error://chromewebdata/`。

改完文件后给 URL 加递增的 `?v=N` 破缓存，静态资源用的是默认缓存头，不加参数会看到旧版本。

## 验证登录态页面

`#/me`、`#/publish`、收藏态都要登录才能看到，手上没有可用账号时用会话注入。

**快速法**（一次性，刷新即失效）：页面加载完成后在浏览器控制台执行

```js
App.setSession({ user: { id: 'seed-acme', name: '示例机械' } })
App.profile = { owner_id: 'seed-acme', company: '示例机械有限公司', intro: '专注注塑机二十年' }
App.nav('/me')
```

`App.setSession` 会同步顶栏，`App.profile` 有 setter。`favorites` 是闭包内的 Set 且未导出，注入法下收藏按钮一律呈未收藏态——只验布局时够用，要验收藏态就临时改源码。

**持久法**（需要反复刷新时）：复制项目到 `/tmp/preview`，在 `app.js` 的 `await loadUserData()` 之后插入同样的注入代码，再从 `/tmp/preview` 起服务。改副本，不动正本。

## 浏览器核对

用 `agent-browser` 或内置浏览器截图，至少三档宽度：

| 宽度 | 目的 |
|---|---|
| 1280 | 桌面布局、价格列是否挤压标题 |
| 375 | 手机布局、信息行是否溢出、缩略图比例 |
| 340 左右 | 极端窄屏，长价格 / 长公司名的截断表现 |

`agent-browser` 的两个注意点：

```bash
agent-browser set viewport 375 812    # 必须先设视口再截图，裸截图用的是上一个视口
agent-browser eval 'innerWidth'       # 设完回读确认，静默失败时不会报错
agent-browser close                   # 任务结束必须关，daemon 常驻会挂住系统 Chrome
```

任务收尾用 `pgrep -fl agent-browser` 复查残留。**不要用 `pkill -f agent-browser`**，会连带杀掉主进程。

## 发布

```js
workbuddy_sites_deploy({
  directory: '/abs/path/to/project',
  domainPrefix: 'product-catalog',   // ASCII slug，新应用才生效
  appName: '产品集',
  entryHtml: 'index.html',
  userAskedToPublish: true,          // 仅在用户本轮明确要求上线时给
})
```

三条规则：

1. 目录已有线上链接时，重复发布是**覆盖**，原地址继续有效但内容被替换。用户此前同意发布不代表本轮同意，改完内容要重新确认。
2. `domainPrefix` 只在新应用首次创建时生效；之后链接固定，必须报告接口返回的 `shareLink`，不要自己拼 URL。
3. 上传的是磁盘上的现状。**所有文件写完再调**，边写边发会传出半成品。

## 故障排查

| 现象 | 原因 | 处理 |
|---|---|---|
| 页面空白，控制台报「云端基础库加载失败」 | `vendor/workbuddy-cloud-sdk.js` 未加载或路径错 | 检查 `index.html` 的 script 顺序：sdk → qrcode → config → ui → cloud → views → app |
| 一直「正在加载产品…」 | `config.js` 四要素缺失或 endpoint 不可达 | 核对 `resourceId` / `publishableKey` 与云端一致 |
| 游客能看到页面，登录后看不到自己的草稿 | `owner_id` 与登录 uid 不一致 | 查 `products.owner_id` 是否为空或拼错 |
| 分享链接打开是「链接不完整」 | `sharecode` 落在 `#` 之后 | 用 `UI.shareUrl()` 生成，不要手拼 |
| 微信 / WorkBuddy 登录回来没反应 | `consumeAuthCallback()` 在 `render()` 之后执行，code 被消耗 | 调整 `App.start()` 顺序 |
| 海报文字重叠或链接溢出 | 画布高度不够，或底部画了完整 URL | 加高白卡，底部只留域名 |
| 详情页按钮里的图标撑满整行 | 图标 SVG 没有尺寸约束 | 全局 `.btn svg { width:16px; height:16px; flex:0 0 auto }` |
| 列表窄屏标题一字一行 | 右侧价格列 `flex:0 0 auto` 且文本过长 | 窄屏改 grid 区域布局，价格落到第二行 |
| 生产环境改了配置却不生效 | 旧链接指向旧的 endpoint | 域名与 endpoint 绑定，换实例要同步改 `config.js` 并重新发布 |

## 收尾

- 停掉预览服务，关掉浏览器实例（两者都会静默占资源）
- 若目录受版本管理，按目录既有规范提交；无版本管理则不必强加
- 把本轮的结构性决策写进项目记忆：改了什么、为什么、下次注意什么
