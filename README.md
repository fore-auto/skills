# AUTO Skills

> 让 AI 帮你自动建站、优化电脑、控制硬件、处理视频、挖掘客户、发布需求、写热点口播稿。

[![npm version](https://img.shields.io/npm/v/@fore-auto/skills.svg)](https://www.npmjs.com/package/@fore-auto/skills)
[![npm downloads](https://img.shields.io/npm/dm/@fore-auto/skills.svg)](https://www.npmjs.com/package/@fore-auto/skills)
[![license](https://img.shields.io/npm/l/@fore-auto/skills.svg)](./LICENSE)
[![node](https://img.shields.io/node/v/@fore-auto/skills.svg)](https://nodejs.org)

**AUTO 品牌 Agent Skills 合集**。装一次，在 AI 助手对话里说一句话就能用 —— 不用写代码，不用记命令。

官网：<https://auto.fore.vip>

[简体中文](./README.md) | [English](./README.en.md)

---

## 快速开始

```bash
# 看看有哪些技能
npx @fore-auto/skills

# 一次装齐
npx @fore-auto/skills add --all

# 只装需要的
npx @fore-auto/skills add auto-geo
```

装好后在 AI 助手里直接说需求即可，比如「帮我优化下电脑」「给我搭个官网」「看看还缺哪些客户」「把这个视频压小点」。

---

## 技能清单

| 技能 | 名称 | 能做什么 |
|------|------|----------|
| `auto` | AUTO | 总入口。说一个主题，拿到这个主题最值得照做的执行步骤。部分内容需解锁后查看。 |
| `auto-site-builder` | 官网自动建站 | 从选托管、定风格到部署上线、被搜索引擎收录，一步步把官网搭起来。已有站点可以先做体检再决定优化还是重建。 |
| `auto-geo` | GEO | 让 AI 搜索在回答里引用你的内容：摸底引用来源、优选发布阵地、逐平台产出可摘录内容，并出一张 GEO 状态诊断图。 |
| `auto-iot` | 智控 | 在电脑上统一控制智能家居和创客硬件：灯、插座、空调、窗帘、树莓派、ESP32 等。 |
| `auto-pc-clear` | 电脑优化 | 电脑体检、清缓存、腾硬盘、优化开机启动项。敏感操作会先问你。支持 macOS / Windows / Linux。 |
| `auto-prompt` | AUTO.Prompt | 让 AI 先想清楚再动手：先给策略，再执行，少走弯路。 |
| `auto-find-customers` | 找客户 | 说清你卖什么，分析谁可能买，整理出可联系的客户清单。只使用公开信息。 |
| `auto-video-cli-toolkit` | 视频剪辑 | 说一句话处理已有视频：压小体积、剪一段、拼起来、转竖屏、加字幕或提取字幕、抽帧做封面、批量处理；也能用文字从零生成新视频（Remotion）。第一次用会先检查你的电脑，再引导装好所需工具；成品要发给同事朋友，转交云存储助手传上去拿链接。 |
| `auto-hot-script` | 热点口播 | 说清你在做什么、要发哪个平台，它从最近三天的热点里挑出最接近的一条，写成能直接念的口播稿：过一遍平台违禁词与限流词，去掉 AI 腔，再拆成带时间轴的分段提示词。热点接不上主题就做纯热点稿，不硬转。 |
| `auto-post-need` | 发布需求 | 说清你要采购什么，整理成一条带规格、数量、交期、结算的需求，发布到联盟共享需求池，供方据此来对接你。没有密钥时给你一张可以直接粘贴的需求卡片。 |
| `auto-mental-math` | 心算训练 | 从 20 以内加减到综合挑战共八个级别：说清级别、题量和要不要答案，它按种子出题、逐题核对答案，输出可直接打印的 A4 卷子与独立答案页，也能导出 Excel 题库。 |
| `auto-academic-index` | 学术索引 | 给一个主题、关键词或文档，它按高权重优先逐级查文献：学术头部站点打底，不够再下沉 GitHub 和社区，每条都标来源和依据、不编造；外文来源按篇幅翻译并提示存疑差异，结束前问你要不要扩展关键词。 |
| `auto-cms-creator` | CMS 创建器 | 在云服务里动态搭一套 CMS：先探测是否已有再决定复用还是新建，登录按微信 / WorkBuddy / 邮箱 / 手机号按需接入；文章用 Markdown 视图、一键复制、图片传云端插入正文；文章列表右侧菜单直接切换社媒发布状态；社媒 / 分类 / 图片可管理；网站列表与详情弹窗附 SEO 状态探测与优化意见面板。 |
| `auto-product-app` | 产品集 | 说清卖什么、给谁看，它搭一个卖家能自己发产品、买家能搜能筛的产品站：详情页、收藏、询价、每个发布者的分享页与二维码海报；数据库、登录、图片存储都托管好，站里没货还能按规范批量灌真实公司数据。 |
| `auto-calendar` | 日历应用 | 在云服务里搭一个带 TODO 的日历：年/月简/月详细三视图、点日期弹 TODO（内容+优先级）、小组共享日历（创建小组、邀请码加入、查看所有成员 TODO）、暖白磨砂玻璃 HERO 背景与可拖拽桌面宠物；再挂一个每天定时行程助手，重要事项会自主创建一次性提前提醒并回写状态。 |

查看某个技能的详细信息：

```bash
npx @fore-auto/skills info auto-geo
```

---

## 安装位置

| 选项 | 安装位置 | 适用范围 |
|------|----------|----------|
| 默认 | `~/.workbuddy/skills/` | 所有项目都能用 |
| 加 `--project` | `<当前目录>/.workbuddy/skills/` | 只在当前项目生效 |

```bash
npx @fore-auto/skills add auto-iot --project
```

---

## 更新与卸载

```bash
# 更新到最新版（覆盖已安装的技能）
npx @fore-auto/skills add --all --force
```

卸载：删除对应技能目录即可（用户级在 `~/.workbuddy/skills/`，项目级在当前项目的 `.workbuddy/skills/`）。

---

## 手动安装

不方便使用 `npx` 时，到下载站 <https://skills.fore.vip> 点技能卡片即可拿到 zip：

1. 下载需要的技能 zip，解压得到 `技能名/` 目录；
2. 放进 `~/.workbuddy/skills/`（或项目的 `.workbuddy/skills/`）；
3. 确认目录里有 `SKILL.md`。

---

## 常见问题

**需要什么环境？**

需要支持技能（Skill）的 AI 助手客户端。安装过程需要 Node.js 18 或更高版本，仅在使用 `npx` 时用到。

**技能会动我的文件吗？**

技能只在你主动要求时执行操作。涉及删除、修改系统设置等敏感动作，都会先向你确认。

**`auto` 提示需要解锁是什么？**

`auto` 的完整执行步骤需要解锁后查看，请到官网 <https://auto.fore.vip> 了解。

---

## 反馈与支持

- 问题反馈：[GitHub Issues](https://github.com/fore-auto/skills/issues)
- 邮箱：hi@fore.vip
- 官网：<https://auto.fore.vip>

---

## 许可

[MIT](./LICENSE) © 2026 fore.vip
