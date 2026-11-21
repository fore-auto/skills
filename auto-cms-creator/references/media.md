# 图片管理（media.md）

图片统一存 WorkBuddy Cloud Service 的 Storage（`runtime` bucket），前端只通过 `cloud.storage.*` 操作，不手写 fetch、不建公共 bucket。完整 API 签名以 `cloud-service` skill 的 `references/storage/code-generation.md` 为准。

## 零、铁律

1. Storage 属登录用户：任何上传 / 列举 / 下载 / 删除前先过 `getSession()` 鉴权闸门（`references/auth.md`），未登录一律先跳登录页。
2. 路径用 SDK 的安全助手生成：`userPath(uid, ...)` / `sharedPath(uid, ...)`；不接收客户端传来的完整对象键，不拼绝对路径 / 反斜杠 / `..` / 编码穿越。
3. 文件名用 uuid 等随机值，不信客户端给的文件名与路径。
4. 上传校验类型与大小（图片限 png/jpg/webp/gif/svg 等明确白名单 + 体积上限），超限先提示不发请求。
5. 删除是破坏性操作：列对象数、取确认、删显式键；绝不直接操作 `storage.objects`。
6. 签名链接是短时效凭证（默认 600 秒，SDK 支持 1–3600），不写日志、不长期持久化。

## 一、资源模型（CMS 用哪个路径）

```
runtime/
└── users/<uid>/
    └── articles/<uuid>.<ext>     ← 文章配图（owner 读写删）
```

- CMS 配图属用户私有，用 `cloud.storage.userPath(uid, 'articles/<uuid>.<ext>')`，不用 `sharedPath`（共享路径是「所有登录用户可读、仅 owner 写」）。
- 目录是对象键前缀，不需要 mkdir；上传到缺失前缀会自动建出有效目录结构。

## 二、上传（供文章插图调用）

```js
const path = cloud.storage.userPath(uid, `articles/${crypto.randomUUID()}.${ext}`)
const result = await cloud.storage.upload(path, file, {
  contentType: file.type,
  cacheControl: '3600',
  upsert: false,          // 同名覆盖才用 true；cms 用 uuid 不需要
  metadata: { purpose: 'article-image' },
})
if (result.error) showStorageError(result.error.message)
```

替换已有对象用 `cloud.storage.update(path, replacement, { contentType })`，不是重复 upload。

小程序场景：图片来自 `wx.chooseImage` 的临时路径，用 `wx.getFileSystemManager()` 读成 ArrayBuffer 作为 body，并显式传 `contentType`（无 `file.type`）；不要构造 `File`、不用 `<input type="file">`。

## 三、展示：签名链接

```js
const one = await cloud.storage.createSignedUrl(path, 600)
const many = await cloud.storage.createSignedUrls(paths, 600)
```

- 列表页展示缩略图 / 预览：批量取签名链接，一次 `createSignedUrls`，别逐张请求。
- 签名在签发时校验权限，当作短时密钥：不打印、不入日志、不存数据库长期字段。
- 过期处理：图片加载 403 时重新签一次再渲染；连着过期说明链接被当永久用途，回到 `references/articles.md` 的策略 B（正文存 `storage:<path>` 标记、渲染前重签）。

## 四、图片列表与分页

```js
const page = await cloud.storage.list(`users/${uid}/articles`, {
  limit: 100, offset: 0,
  sortBy: { column: 'created_at', order: 'desc' },
})
// 或游标分页
const page2 = await cloud.storage.listPage({ prefix: `users/${uid}/articles`, limit: 100, cursor, with_delimiter: true })
```

- `hasNext` 为真时把 `nextCursor` 传入下一次调用；**删除 / 清理前不能假设一页就取全**，先翻完再统计。
- 列表项展示：缩略图（签名链接）、文件名（uuid 可截短显示）、大小、创建时间、被引用文章数（查 `articles.markdown` 是否含该 path，可选）。

## 五、信息、存在性、下载

```js
await cloud.storage.info(path)
await cloud.storage.exists(path)
const blob = await cloud.storage.download(path)
const stream = await cloud.storage.download(path).asStream()
```

用于上传前查重、删除前确认存在、导出备份等。

## 六、删除与清理

```js
await cloud.storage.remove([pathA, pathB])
```

流程：

1. 先按前缀翻页取全部对象，显示对象数（如「articles 目录下 23 张图」）。
2. 查是否被文章引用：正文含 `storage:<path>` 或签名链接对应的 path；列出引用数量，提示删后这些文章会图裂。
3. 取得用户明确确认后，删显式键列表。
4. 不提供「一键清空整个 bucket」；目录级删除也走「列数 → 确认 → 逐键删」。

## 七、复制与移动

```js
await cloud.storage.copy(source, destination)
await cloud.storage.move(source, destination)
```

- copy 要源读 + 目标写权限；move 还要源删权限。
- CMS 里主要用于整理目录 / 复用图片；改路径后同步更新引用它的文章正文（`storage:<path>` 标记）。

## 八、错误处理

```js
try {
  const r = await cloud.storage.upload(path, file)
  if (r.error) showStorageError(r.error.message)
} catch (e) {
  if (e instanceof WorkBuddyCloud.CloudStoragePathError) showStorageError(e.message)
  else throw e
}
```

- 路径非法：`CloudStoragePathError` 在请求发出前抛出，属前端 bug，修路径生成逻辑。
- API 失败：`CloudStorageError`，按 `error.kind` 给用户可读提示（网络 / 权限 / 额度）。
- 管理页 Storage 无法列根目录 / 建文件夹时，按 `cloud-service` 的 `references/storage/management.md` 判断：绑定的环境可能不含 Storage 资源，需要换含 Storage 的环境；**不在 SDK 代码里补偿**。

## 九、验收清单

- [ ] 未登录时任何图片操作被拦并跳登录。
- [ ] 上传的类型 / 大小白名单生效，超限不发请求；文件名用 uuid。
- [ ] 上传 → 列表可见 → 签名链接可打开图片，全链路实测通过。
- [ ] 批量签名链接一次取回；图片 403 能重签。
- [ ] 分页翻完再统计；删除前列对象数与引用数、取确认、删显式键。
- [ ] 无手写 `/.cloud/**` fetch、无公共 bucket、无本地文件镜像冒充云端。
- [ ] 日志与页面中不泄露签名链接原文。
