# 云服务接线（cloud-service.md）

本技能的所有数据在 WorkBuddy Cloud Service。本文件只讲「接线共性」：环境生命周期、SDK 初始化、四模块边界、全局铁律。各模块的具体代码签名以 `cloud-service` skill 的 `references/<module>/code-generation.md` 为准，**不要凭记忆写接口**。

## 零、与工具的分工

| 谁 | 负责什么 |
|---|---|
| `workbuddy_cloud_service` 工具 | 环境生命周期：`inspect`（查真实状态）/ `activate`（开通绑定），返回 `publicConfig` |
| `cloud-service` skill | SDK 选型、初始化、四模块 API 签名、安全规则、验收标准 |
| 本技能其它 references | CMS 业务语义：表结构、文章、登录 UI、社媒状态、SEO |

调用顺序：`inspect` → 定应用 → `activate` → 拿 `publicConfig` → 才写云代码。闭环在 `references/workflow.md` 阶段 P2/P7。

## 一、四模块与 CMS 用途

| 模块 | CMS 里做什么 | 代码参考 |
|---|---|---|
| Auth | 微信 / WorkBuddy / 邮箱 / 手机号登录，会话与鉴权闸门 | `references/auth.md`（本技能）+ `cloud-service` 的 `references/auth/code-generation.md` |
| Database | 文章 / 分类 / 社媒 / 发布记录 / 网站五张表的 CRUD | `references/schema.md` + `cloud-service` 的 `references/database/code-generation.md` |
| Storage | 文章图片上传、列表、签名链接展示、删除 | `references/media.md` + `cloud-service` 的 `references/storage/code-generation.md` |
| LLM API | 免密钥大模型调用（可选：摘要、标题建议、正文优化） | `cloud-service` 的 `references/llm/code-generation.md` |

一个应用**只有一个环境**，四模块共享；不要按模块分别 activate。环境属于当前应用，数据不跨应用共享。

## 二、SDK 初始化（一次，全模块复用）

按项目形态选一种，不混用：

| 项目形态 | 形式 |
|---|---|
| 有 `package.json` + 构建步骤 | npm：`npm install @tencent-ai/workbuddy-cloud-sdk@dev` |
| 单文件 HTML、无构建 | CDN `<script>`，全局 `WorkBuddyCloud` |
| 微信原生小程序 | npm `/miniprogram` 子路径（CMS 后台一般为 Web，除非用户明确要小程序） |

Web 初始化（npm）：

```js
import { createWorkBuddyCloud } from '@tencent-ai/workbuddy-cloud-sdk'
export const cloud = createWorkBuddyCloud({
  endpoint: publicConfig.endpoint,
  oauthRelayBaseUrl: publicConfig.oauthRelayBaseUrl,
  publishableKey: publicConfig.publishableKey,
})
```

Web 初始化（CDN 单文件 HTML）：

```html
<script src="https://cdn.jsdelivr.net/npm/@tencent-ai/workbuddy-cloud-sdk@dev/lib/index.global.js"></script>
<script>
  const cloud = WorkBuddyCloud.createWorkBuddyCloud({
    endpoint: CFG.endpoint,
    oauthRelayBaseUrl: CFG.oauthRelayBaseUrl,
    publishableKey: CFG.publishableKey,
  })
</script>
```

npm 安装失败时：`@dev` 重试一次仍失败才切 CDN，并从 `package.json` 移除失败依赖、告知用户切换了形态；不手写 fetch 包装、不引入第二个 CloudBase 客户端。不用 `@latest`（指向旧构建）、不锁死版本。

## 三、publicConfig 字段用法

| 字段 | 用途 | 能否进前端 |
|---|---|---|
| `endpoint` | 客户端初始化必传，数据面基址 | 能，且**必须**从 publicConfig 取 |
| `oauthRelayBaseUrl` | Web 微信扫码 / WorkBuddy 账号登录必需 | 能，Web 初始化必带 |
| `publishableKey` | 标识应用，本身无权限 | 能，别写进日志 |
| `resourceId` | 资源 id | 不进前端 |
| `applicationId` | 应用身份，发布时复用为 `appId` | 不进前端 |

- `endpoint` 三不：不硬编码字面量、不从 `location` / env / BFF 读、不用 SDK 的同源兜底。重新发布后域名会变，硬编码即刻失效且被精确 Origin 校验拒绝。
- Web 应用只要提供微信或 WorkBuddy 登录，就必须在初始化带 `oauthRelayBaseUrl`；漏了会在点登录按钮时才报 `requires oauthRelayBaseUrl`。
- 发布时用 `workbuddy_sites_deploy`，`appId` 复用本应用的 `applicationId`，保住保留域名与 Origin；换新 id 会导致云端登录失效。

## 四、全局铁律

1. **凭证零外泄**：长时密钥、管理端凭据不进前端代码、仓库文件与日志；前端只放上面「能进前端」的四个。
2. **鉴权闸门**：读写用户数据前 `getSession()`，无 session 跳登录，见 `references/auth.md`。只显式公开读的表可匿名查。
3. **数据隔离**：任何用户数据读写带身份约束；`owner_id` 由服务端默认值填，前端不传（见 `references/schema.md`）。
4. **不静默降级**：云服务不可用且无 `useLocalImplementation` 标记时停止并转述；不可用但带该标记时按 skill 规则走本地实现，且不谎称已存云端。不造假的 `publicConfig` / 环境 id。
5. **破坏性操作先确认**：删表、清数据、批量删文件前说明影响面与不可逆性。
6. **上传校验**：限制图片类型与大小，不信客户端给的文件名 / 路径。
7. **不碰别的应用**：只在当前应用环境读写；管理面板的注册统计是面板视图，没有可调用的模型工具，别硬查。
8. **不动生成资产**：图片生成 / 处理后留在工作区，不因压缩改名而删除原文件。

## 五、数据面路径（仅供核对，不要手写 fetch）

| 模块 | 路径 |
|---|---|
| Auth | `/.cloud/auth/v1/**`、`/.cloud/auth/v2/**` |
| Database | `/.cloud/database/rest/**` |
| Storage | `/.cloud/storage/**` |
| LLM API | `/.cloud/llm/chat/completions` |

这些路径是 SDK 内部使用的，业务代码一律通过 `cloud.<module>.<method>()` 调用；出现手写 `fetch('/.cloud/...')` 视为错误实现。

## 六、验收要点（接线部分）

交付前 grep 生成的所有源码：

1. 每个 `createWorkBuddyCloud` / `createMiniProgramWorkBuddyCloud` 调用点都带 `endpoint` 与 `publishableKey`，Web 且含微信 / WorkBuddy 登录的还带 `oauthRelayBaseUrl`，且值都来自 `publicConfig`。
2. 无 `@cloudbase/js-sdk`、无手写 `/.cloud/**` fetch、无 `signInAnonymously`、无 mock session。
3. 关键路径实测：写入能读回、登录能拿到身份、上传的图片能用签名链接打开、可选 LLM 调用能返回。
4. 状态：`billingStatus` 为 `normal` / `expiring`，`provisionStatus` 为 `assigned`。
5. 报告写明激活了什么、集成了哪些模块、怎么验证、额度 / 计费影响。
