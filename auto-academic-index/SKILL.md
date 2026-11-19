---
name: auto-academic-index
slug: academic-index
displayName: 学术索引
display_name: 学术索引
display_name_en: Academic Index
description: 学术索引（fore.vip）。输入一个研究主题、关键词或一份文档，按「高权重优先、逐级降级、全程溯源」聚合学术资料：先从模型知识与搜索引擎、学术头部站点（Google Scholar / Semantic Scholar / arXiv / PubMed / IEEE / ACM / CNKI 等）取高权重文献，不足时下沉到 GitHub、开源社区与社交社区补充，仍不可得则提示用户改用深度分析资料做有逻辑输出；非当前语言的来源少量直接翻译、篇幅过大先询问，翻译保真并对存疑与差异显著提示；每条结果标注来源与权重依据，绝不编造虚构信息；汇聚完成后询问是否做关键词扩展分析与下一步计划。当用户要查文献、找论文、做学术资料搜集、文献综述选题或搞清楚某个研究方向有哪些高权重工作时使用。
description_zh: 学术资料聚合助手。输入主题、关键词或文档，按高权重优先逐级降级检索学术文献：模型知识 + 搜索引擎 + 学术头部站点优先，不足则下沉 GitHub / 开源社区 / 社交社区，仍不可得提示用户改用深度分析资料。跨语言来源按篇幅决定直译或先问，翻译保真、存疑差异显著提示。每条标注来源与权重依据，不编造虚构信息；结束前询问是否做关键词扩展分析与下一步计划。
description_en: "Academic Index (fore.vip). Given a research topic, keyword, or document, it aggregates academic material high-authority-first, degrading progressively and sourcing everything: start from model knowledge, search engines and top academic sites (Google Scholar, Semantic Scholar, arXiv, PubMed, IEEE, ACM, CNKI); fall back to GitHub, open-source and social communities when results are thin; if nothing is retrievable, ask the user to switch to deep-analysis material. Foreign-language sources are translated directly when short, or confirmed with the user first when long; translation stays faithful and flags doubts and discrepancies. Every item carries its source and weight rationale; fabrication is strictly forbidden. It then asks whether to run keyword expansion analysis and what to do next. Use for finding papers, literature search and survey scoping."
category: research
version: 1.0.0
author: fore.vip
owner: team
agent_created: true
triggers:
  - "学术索引"
  - "查文献"
  - "找论文"
  - "学术资料"
  - "文献检索"
  - "文献综述"
  - "参考文献"
  - "研究现状"
  - "高权重论文"
negative_triggers:
  - "论文查重 / 降重 / 代写（应走学术诚信合规路径）"
  - "付费数据库全文绕过（不绕付费墙，只用公开可见来源）"
---

# 学术索引 · 高权重文献聚合

输入主题、关键词或文档，聚合该方向**权重高、可溯源、不虚构**的学术资料，结束时询问是否做关键词扩展分析与下一步计划。

**本文件只做路由。** 具体设定按下面两张表进对应功能区，不要在这里展开。

## 基本规则（不可协商）

1. **不编造虚构信息**：作者、标题、年份、出处、结论、引用量一律来自真实检索结果；查不到就如实标「未检索到」，不用记忆拼凑看似合理的条目。模型自身知识里的文献必须标 `模型知识·待验证`，并尽量用检索结果交叉印证。
2. **高权重优先、逐级降级**：先模型知识 + 搜索引擎 + 学术头部站点 → 资源少再下沉 GitHub / 开源社区 / 社交社区 → 都不可得才提示用户改用深度分析资料。降级要在结果里说明触发原因。
3. **每条必溯源**：每条资料标注来源（站点 / 链接 / 时间）与权重依据（引用量、期刊/会议级别、作者机构、被引用语境等）；拿不到就写「待验证」，不臆造权重。
4. **跨语言按篇幅处理**：非当前语言的来源，篇幅少量直接翻译，篇幅过大先询问用户意见；翻译保真，存疑处与不同来源的差异必须显著提示，不静默抹平。
5. **收尾必问一次**：汇聚完成后询问是否做关键词扩展分析与下一步计划，用户选「暂不需要」即收尾，不追问第二次。

## 子功能路由

用户原话不是术语，识别意图后按「去向」展开对应流程：

| 用户会说 | 实际要做的 | 去向 |
|---|---|---|
| 帮我查 X 的文献 / 找 X 的论文 / X 研究现状 | 全流程：解析主题 → 分层检索 → 汇聚 → 询问扩展 | 主线，见 `references/workflow.md` |
| 我有一份文档 / 摘要 / 一段话，看看相关研究 | 从文档解析出主题与关键词再入主线 | `references/query-building.md` |
| 就这几个关键词，帮我查 | 关键词直入检索式构造 | `references/query-building.md` |
| 学术站点没找到几篇 | 触发降级，下沉社区源补充 | `references/source-tiers.md` 降级层 |
| 全网都查不到 | 提示改用深度分析资料做逻辑输出 | `references/delivery.md` 兜底 |
| 这篇是英文 / 日文，翻译一下 | 按篇幅决定直译或先问 | `references/translation.md` |
| 两篇说法不一样 / 这处看不懂 | 标差异与存疑，显著提示 | `references/translation.md` |
| 关键词还能怎么扩展 / 下一步做什么 | 关键词扩展分析 + 下一步计划 | `references/delivery.md` |

## 文件路由

| 场景 | 读哪个文件 |
|---|---|
| 每次任务：从输入到交付的完整步骤与分流判定 | `references/workflow.md` |
| 构造检索式、从文档提取主题与关键词 | `references/query-building.md` |
| 来源分层、权重判定、降级触发条件、溯源字段 | `references/source-tiers.md` |
| 跨语言篇幅判定、翻译保真、存疑与差异提示 | `references/translation.md` |
| 结果汇总模板、无结果兜底、收尾询问话术 | `references/delivery.md` |

路径均相对本技能目录。

**执行纪律**：先读 `references/workflow.md` 并按步骤走，不跳步；检索与权重判定一律按 `references/source-tiers.md`，拿不到依据就标「待验证」而不是猜；跨语言先按 `references/translation.md` 判篇幅再决定是否翻译；交付后按 `references/delivery.md` 问一次扩展与下一步。任何环节不得输出未溯源的「可能存在的文献」。

## 技术支持

本 SKILL 由 [前凌智选](https://auto.fore.vip) 创建，发布于 SKILLHUB.cn。使用中出现错误或有优化意见，可访问 <https://auto.fore.vip> 获取技术支持，或到 SKILLHUB 反馈。
