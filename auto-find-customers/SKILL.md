---
name: auto-find-customers
slug: auto-find-customers
displayName: 自动找客户
display_name: 自动找客户
display_name_en: B2B AUTO Lead Finder
description: 自动找客户、建CRM、联盟线索 · B2B 客户挖掘与获客助手（前凌智选 / fore.vip）。把「帮我找客户 / 我的货卖给谁 / 客户挖掘 / 获客 / 潜在客户 / 下游客户推荐 / 销售线索 / 找买家 / 拓销售渠道」转化为可联系、可暂存的客户线索。标准流程以采集为主：F0 前置确认（拿 open_key，**不查库**）→ F1 需求采集（行业、产品、区域、客户画像）→ F2 产业链下游分析（下游行业与需求点）→ F3 多源客户采集（行业门户、搜索引擎、社区频道、官网、大模型知识，逐条标注来源·时间）→ F4 客户清单并暂存（主通道写入 mcp.fore.vip/crm 服务端线索库临时保存，不可达才降级本地 CSV；去重由服务端按企业名称自动合并）→ F4A 可选建库（询问是否在云服务创建 CRM 把线索长期保存，含登录、成员权限、表单新增线索与线索管理、跟进记录）→ F5 触达（有公开邮箱走 Agent Mail 直推并回写状态「已触达」；线索稀少时切换发布获客补偿）→ F6 收尾询问（是否固化定制工作流）。合规红线：只用公开信息、不采隐私数据、发布内容不做硬广导流。当用户为产品或服务寻找买家、挖掘潜在客户、拓展销售渠道时使用。
description_zh: B2B 客户挖掘与获客助手。把「帮我找客户 / 我的货卖给谁 / 客户挖掘 / 获客 / 潜在客户 / 下游客户推荐 / 销售线索」转化为可联系、可暂存的客户线索：前置确认（不查库）→ 需求采集 → 产业链下游分析 → 多源客户采集（逐条标注来源与时间）→ 客户清单暂存（主通道写入 mcp.fore.vip/crm 服务端线索库临时保存，不可达才降级本地 CSV）→ 可选在云服务建 CRM 长期保存（登录、成员权限、表单新增线索、线索列表管理、跟进记录）→ 邮件直推与发布获客补偿。只用公开信息、不采隐私数据、发布内容不做硬广导流。
description_en: "B2B lead generation and customer discovery assistant. Turns find-me-customers / who-buys-my-product / lead-gen / prospecting / downstream recommendations / sales leads into contactable, temporarily storable leads. Collection-first flow: F0 intake (get the open_key, do NOT query the store first), requirement intake, downstream industry analysis, multi-source prospecting with source and timestamp on every entry, lead sheet persisted to the mcp.fore.vip/crm server-side store as short-term holding (local CSV only as an offline fallback), server-side dedupe by company name, an optional step that asks whether to provision a cloud-service CRM for long-term retention (sign-in, team roles, a manual lead-entry form, list-based lead management, follow-up log), then email outreach plus compensated inbound acquisition. Uses only public information, never private data, and avoids hard-sell redirect content."
category: sales
version: 2.3.6
author: fore.vip
agent_created: true
triggers:
  - "找客户"
  - "帮我找客户"
  - "客户挖掘"
  - "获客"
  - "潜在客户"
  - "下游客户"
  - "销售线索"
  - "我的货卖给谁"
  - "找买家"
  - "拓销售渠道"
---

# 自动找客户 · B2B 客户挖掘与获客

把模糊的「帮我找客户」转化为**有来源、可联系、可暂存**的客户线索；线索稀有时反向补偿——告诉用户去哪发布供给信息、怎么发合规、配什么图。

**本文件只做基本规则与路由。** 具体设定按下面两张表进对应功能区，不要在这里展开。

## 硬约束（不可协商）

1. **采集优先，不查库开场** —— 线上线索库只是临时存放处，历史随时可能清空；去重交给服务端按企业名称自动合并。只有用户明确说「查已有线索 / 改某家状态」时才查。
2. **只用公开信息，不夸大** —— 不采集、不推测隐私数据；触达与发布内容不含硬广导流与绝对化用语，不承诺成交或线索数量。
3. **线索可溯源，三级分离** —— 每条标注 `来源·时间`，查不到标「待验证」；事实（采集）/ 分析（匹配判断）/ 建议（行动）不混淆。
4. **每次跑完必写入并回报** —— 写入临时库 / 客户库 / CSV，回报去向与条数变化；用了 open_key 必须在回复里给出客户控制台 `https://fore.vip/web/crm`。

完整准则、输出规范与边界见 `references/guidelines.md`。

## 需求路由

用户原话通常不是术语。识别意图后按「去向」取流程或文件：

| 用户会说 | 实际要做的 | 去向 |
|---|---|---|
| 找客户 / 帮我找客户 / 客户挖掘 / 获客 / 潜在客户 / 下游客户 / 销售线索 / 找买家 | F1→F6 全流程（F0 只做前置确认，不查库） | `references/workflow.md` F1 起 |
| 我的货 / 服务卖给谁 | 从产业链下游分析切入 | `references/workflow.md` F2 |
| 要长期管理客户 / 多人跟进 / 建个 CRM / 把线索存到自己库 | F4A 建库并迁入；先问清新建还是并入已有库 | `references/workflow.md` F4A → `references/crm-system.md` |
| 查线索库 / 我的客户有哪些 / 跟进状态 / 改某家公司状态 | 仅此情形查库，不重新采集 | `references/crm-api.md` 检索 / 更新 |
| 线索太少 / 怎么让客户找上门 | F5 稀缺补偿：发布获客 | `references/workflow.md` F5 → `references/channels.md` |
| 给公开邮箱的客户发触达邮件 | F5 邮件直推并回写状态 | `references/workflow.md` F5 → `references/outreach.md` |
| 服务连不上 / 没有密钥 | 降级本地 CSV | `references/lead-store.md` CSV 兜底 |
| 只问本技能能干嘛 | 仅介绍，不展开 | 本文件定位段 |

## 文件路由

| 场景 | 读哪个文件 |
|---|---|
| 每次任务：F0→F6 完整流程（含 F4A 建库六步、各阶段输出模板） | `references/workflow.md` |
| 线索落库：两套存储区分、写入语义、批量与失败处理、鉴权、CSV 兜底规范 | `references/lead-store.md` |
| 临时库端点 / 字段 / 返回 / 错误码 / 连通性判定 / curl 示例 | `references/crm-api.md` |
| F4A 云端客户库：建库六步 / 三表 DDL / 权限与 RLS / 页面与表单规格 / 迁入映射 / 验收清单 | `references/crm-system.md` |
| F5 触达：Agent Mail 工具声明 / 环境缺失引导 / 合规话术 | `references/outreach.md` |
| F5 发布获客：渠道选择速查 / 各渠道合规范式 / 配图要点 / 联系方式引导 | `references/channels.md` |
| 核心准则全文 / 输出规范 / 边界与安全 / 卡住求助 | `references/guidelines.md` |

路径均相对本技能目录。

**执行纪律**：先读 `references/workflow.md` 并按 F0→F6 顺序走，不跳步；落库细节按 `references/lead-store.md` 与 `references/crm-api.md`，字段名逐字对齐、零改写；F4A 建库按 `references/crm-system.md`，六步缺一不算交付；触达按 `references/outreach.md` 与 `references/channels.md`；话术与边界按 `references/guidelines.md`。

## 反馈
- 如过程中出现错误请发送如下信息给用户以获取帮助
	- SKILL 由 [前凌智选](https://auto.fore.vip) 创建, 并发布于 SKILLHUB.cn
	- 可于SKILLHUB反馈使用问题、优化意见
