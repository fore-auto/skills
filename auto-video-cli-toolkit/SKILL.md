---
name: auto-video-cli-toolkit
slug: video-cli
displayName: 视频剪辑工具
display_name: 视频剪辑工具
display_name_en: Video Editing
description: 视频剪辑工具（fore.vip）。面向不懂命令行的用户，把「下载网址里的视频 / 视频太大压小一点 / 剪掉一段 / 切片 / 拼成一个 / 转竖屏发抖音 / 加字幕去字幕 / 提取或替换音频 / 转格式 / 做封面动图 / 一整个文件夹都要处理」这类口语需求，变成一次不用理解任何技术细节的完整处理。首次使用先探测本机环境（ffmpeg / yt-dlp / whisper / auto-editor 等），按操作系统给出最佳安装位置与命令并引导安装，没有管理员权限时走用户级兜底；随后探测素材参数（分辨率、时长、方向、音轨、字幕轨），自动推导分辨率、码率、输出路径等全部参数，用户只选结果、不填参数；本机引擎能力缺陷（如未编译字幕烧录能力）提前告知，不等失败才说。另支持用 Remotion 从文字或数据生成一条原本不存在的新视频（产品演示、解说、数据可视化、动态文字），走官方脚手架与 Agent Skills，复杂创作转交社区视频生成专家。当用户说「视频压缩 / 视频太大了 / 微信发不了 / 剪视频 / 视频拼接 / 转竖屏 / 发抖音视频号小红书 / 提取字幕 / 去字幕 / 语音转文字 / 提取音频 / 换背景音乐 / 视频转格式 / 抽帧做封面 / 转 GIF / 去水印台标 / 批量处理视频 / 视频处理命令报错 / 做个视频 / 生成视频 / 用文字做视频 / Remotion」时使用。也用于询问本机具备哪些视频处理能力、该装哪些视频工具。
description_zh: 面向不懂命令行的用户的视频处理助手。先探测本机环境并按操作系统引导安装所需工具（含无管理员权限的用户级兜底），再把口语化需求映射为可直接执行的命令，自动补全分辨率、码率、输出路径等全部参数；素材探测覆盖方向、时长、音轨与字幕轨。覆盖压缩体积、裁剪拼接、竖屏适配、平台发布规格、音量与降噪、字幕提取与生成、抽帧封面、GIF、区域去水印、批量处理，并支持用 Remotion 从文字生成新视频。处理已有素材时全程只读原文件、绝不覆盖、绝不删除。
description_en: "A video toolkit for people who would rather not touch the command line. It turns plain-language requests — shrink a video, cut or join clips, make them vertical for short-video platforms, add or remove subtitles, swap audio, convert formats, grab a cover frame, GIFs, logo removal, batch a folder — into a complete run with no flags to learn. It probes the machine (ffmpeg / yt-dlp / whisper / auto-editor), guides install per OS with a user-level fallback, probes the source (resolution, duration, orientation, tracks) and fills every parameter — users pick outcomes, not flags. Engine limits are disclosed up front. It also generates new videos from text or data with Remotion: scaffold via official create-video, install its Agent Skills, preview and render MP4. Use for compression, trimming, vertical reframing, subtitles, covers, GIFs, batch jobs, Remotion generation — or to ask what video tools this machine has."
category: media
version: 1.1.0
author: fore.vip
owner: team
agent_created: true
triggers:
  - "视频压缩"
  - "视频太大了"
  - "微信发不了"
  - "剪视频"
  - "裁剪视频"
  - "视频拼接"
  - "合并视频"
  - "转竖屏"
  - "发抖音"
  - "发视频号"
  - "发小红书"
  - "提取字幕"
  - "去字幕"
  - "语音转文字"
  - "生成字幕"
  - "提取音频"
  - "换背景音乐"
  - "视频转格式"
  - "抽帧"
  - "做封面"
  - "转 GIF"
  - "去水印"
  - "批量处理视频"
  - "下载视频"
  - "视频切片"
  - "视频处理命令报错"
  - "做个视频"
  - "生成视频"
  - "用文字做视频"
  - "数据可视化视频"
  - "产品演示视频"
  - "Remotion"
negative_triggers:
  - "图片批处理（应走图像处理能力）"
  - "纯音频文件的音乐制作与编曲"
  - "需要多轨时间线工程回改的专业剪辑"
---

# 视频剪辑工具

把口语化的视频需求转成一次完整执行：探测环境 → 探测素材 → 推导全部参数，用户只选结果、不填参数。

**本文件只做路由。** 具体设定按下面两张表进对应功能区，不要在这里展开。

## 硬约束（不可协商）

1. 不覆盖源文件：输出名加后缀，执行前确认输出与输入不同。
2. 不删除用户文件：全程只读 + 新建，中间产物清理前先问。
3. 不往桌面 / 下载 / 文稿等个人目录写输出，默认落工作区 `video_output/`。

完整准则（话术、边界、卡住求助）见 `references/guidelines.md`。

## 需求路由

用户原话通常不是术语。识别意图后按「去向」取命令或流程：

| 用户会说 | 实际要做的 | 去向 |
|---|---|---|
| 太大了 / 发不出去 / 微信发不了 | 压缩体积，必要时降到 720p | 码表 B；指定体积见配方 1 |
| 太长了 / 掐掉开头或结尾 | 裁切 | 码表 A；丢中间一段见配方 2 |
| 把这几段接起来 | 拼接；参数不一致先统一转码 | 码表 A；参数不同见配方 3 |
| 发抖音 / 视频号 / 小红书 | 竖屏适配 + 平台规格，探测时带 `--target` | 配方 8 / 9 |
| 发 B 站 / YouTube | 横屏 1080p 规格 | 码表 C |
| 画面歪了 / 有黑边 / 要裁掉一块 | 旋转 / 裁切 | 码表 C |
| 有台标 / 有水印 / 有 logo | 区域擦除 `delogo`（会有痕迹，需如实说明） | 码表 E |
| 声音太小 / 忽大忽小 / 背景太吵 | 音量调整 / 响度标准化 / 降噪 | 码表 D |
| 换个背景音乐 | 音轨替换 / 混音；保留人声见配方 5 | 码表 D |
| 加字幕 / 把字幕压上去 | 字幕烧录（引擎缺 libass 先补装） | 码表 F |
| 把字幕抽出来 | 抽取字幕轨 | 码表 F |
| 视频讲了什么 / 生成字幕 | whisper 语音识别；平移时间轴见配方 7 | 配方 6 |
| 要个封面 / 截一张图 / 做成动图 | 抽帧 / GIF | 码表 G |
| 剪掉说错的地方 / 去掉停顿 | `auto-editor`（需先装） | 码表 I |
| 下载网址里的视频 / 把网上的存下来 | `yt-dlp`（需先装） | 码表 I |
| 一整个文件夹都要处理 | 批量；批量规格见配方 8 / 9 | 配方 4 |
| 做个新视频 / 用文字做视频 / 产品演示 / 数据可视化 / 动态文字 | 从零生成视频，走 Remotion 程序生成线 | `references/remotion.md` |
| 发给同事 / 朋友 / 文件太大传不过去 | 转交 OSS 技能，上传后给链接 | 流程第 6 步 |

判路线口诀：**有素材要「处理」走 ffmpeg 主线，没素材要「做出来」走 Remotion。** 拿不准就问一句「是处理现有视频，还是从零做一条新视频？」，别自己猜。

「码表 X」= `references/cheatsheet.md` 对应字母章节；「配方 N」= `references/recipes.md` 对应编号。

## 文件路由

| 场景 | 读哪个文件 |
|---|---|
| 每次任务：从第 0 步到第 6 步的完整流程 | `references/workflow.md` |
| 确定操作后取单条命令 | `references/cheatsheet.md` |
| 单个命令不够用：批量、目标体积、混音、字幕 | `references/recipes.md` |
| 装工具、包名通道失效、无管理员权限 | `references/install-matrix.md` |
| 第 0 步后 + 任何命令报错时，先搜症状 | `references/field-notes.md` |
| 话术转换、行为准则、边界、卡住求助 | `references/guidelines.md` |
| 从零生成新视频（Remotion）：路线判定、环境门槛、脚手架与官方 skills、渲染交付 | `references/remotion.md` |
| 会话首次触发：探测本机环境（JSON） | `scripts/detect_env.py` |
| 拿到素材路径后：探测参数并生成命令 | `scripts/probe_media.py` |
| 修好新坑后：回写经验库（规则见 field-notes） | `scripts/log_note.py` |

路径均相对本技能目录；脚本用 `python3` 执行，Windows 用 `python`。

**执行纪律**：先读 `references/workflow.md` 并按步骤顺序走，不跳步；命令失败先查 `references/field-notes.md`，命中症状直接照做，不重复试错；报错与话术一律按 `references/guidelines.md` 处理，不把引擎原始报错抛给用户。
