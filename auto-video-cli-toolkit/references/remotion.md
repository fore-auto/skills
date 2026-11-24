# Remotion · 程序生成视频

本文件是「视频剪辑工具」的第二条能力线：**用代码生成一条原本不存在的视频**。主线（`references/workflow.md`）处理的是已有素材的加工，本文处理的是从文字、数据或想法做出新视频。两条线互补，不互相替代。

## 能力边界（先判路线）

| 用户要什么 | 走哪条 |
|---|---|
| 已有视频：压小、剪一段、拼接、转竖屏、加/去字幕、换音乐、去水印、抽帧 | 主线 · `references/workflow.md`（ffmpeg） |
| 从零做一条新视频：产品演示、解说、数据可视化、动态文字、社交媒体短视频 | 本文 · Remotion 程序生成 |
| Remotion 渲染出的 MP4 还要压缩或转平台规格 | 先按本文渲染，再回主线做后期 |
| 已有视频里的字幕/音频要拿去用 | 主线抽取，产物可喂给 Remotion 当素材 |

判断口诀：**有素材要"处理"走 ffmpeg，没素材要"做出来"走 Remotion。** 拿不准就问一句「这是要处理现有视频，还是从零做一条新视频？」

## 硬约束（不可协商）

1. **不臆造 Remotion API**：组件写法、props、包版本一律现查官方文档 —— 优先调用官方 `remotion-docs` skill 检索，不凭记忆写代码。
2. **优先官方脚手架与官方 skills**：不手工从零拼 `package.json`，用官方命令建项目并装技能（见下）。
3. **有专家包就转交**：本机装有社区专家包 `remotion-video-generator`（显示名「视频匠」）时，复杂的分镜规划、模板选择、场景生成交给它，本技能只做路线判定与渲染后衔接。
4. **输出落工作区**：视频产物默认写工作区 `video_output/`，不覆盖源文件，不往桌面 / 下载 / 文稿等个人目录写。
5. **耗时与许可证先说**：渲染是长任务，先报预计耗时；团队 4 人及以上使用要提醒 Remotion 的 Company License（个人及 3 人以内团队免费，含商用与自托管云渲染），不替用户购买。
6. **报错不硬试**：渲染或打包报错，先用官方 `remotion-docs` skill 查当前文档，再按主线 `references/field-notes.md` 的记录习惯回写新坑，不反复试错。

## 环境门槛

| 项 | 要求 | 探测命令 |
|---|---|---|
| Node.js | ≥ 16（推荐 LTS） | `node -v` |
| 操作系统 | Windows x64 / macOS / Linux（glibc ≥ 2.35）；**macOS 需 15 及以上** | `sw_vers`（macOS）|
| Chrome | 渲染时若找不到会自动下载 | 无需预装 |

低于门槛时，先按 `references/install-matrix.md` 的「用户级安装、不碰系统 Python、无管理员权限兜底」原则引导装 Node，不擅自升级系统组件。Node 不满足就**明确告知做不了**，不要硬套 ffmpeg 流程。

## 执行流程

### R0 · 判路线

按上面的能力边界表确认是「程序生成」。若其实是在处理已有素材，立刻回主线，不要在这里绕。

### R1 · 探测环境

跑 `node -v`，对照门槛；同时确认本机是否已装社区专家包 `remotion-video-generator`（在技能/专家列表里按名称找）。把结论翻成人话告诉用户，例如「你的电脑可以直接做，另外本机有视频生成专家，复杂动画交给它效果更好」。

### R2 · 建项目 / 装官方 skills

按优先级选一条：

| 情况 | 命令 / 动作 |
|---|---|
| **A · 本机装有专家包「视频匠」** | 直接转交 `remotion-video-generator`，把用户诉求、时长、平台、风格一并带过去；本技能只接管它渲染出的 MP4 后期 |
| **B · 空目录起步** | `npx create-video@latest --yes --blank --skills my-video`（连项目带官方 skills 一次装好；不带 `--skills` 则交互选择） |
| **C · 已有 Remotion 项目** | 项目根目录跑 `npx remotion skills add`；后续升级用 `npx remotion skills update` |

`--yes` 为非交互模式，需同时给出模板（如 `--blank`）和目录名。项目建在工作区内，不要建到桌面 / 下载 / 文稿。

官方 skills 装在项目 `.agents/skills/`（Claude Code 会软链到 `.claude/skills/`）。按分工调用，不全文通读：

| Skill | 什么时候用 |
|---|---|
| `remotion-best-practices` | 总入口，不确定用哪个时先加载它 |
| `remotion-create` | 新建项目或新建合成（Composition） |
| `remotion-markup` | 写画面：布局、动画、文字、字体、媒体元素、音频、时间轴 |
| `remotion-studio` | 启动预览，边播边调 |
| `remotion-render` | 渲染视频 / 静帧 / 导出时间线 |
| `remotion-captions` | 字幕与说明文字 |
| `remotion-elements` | 从 Element 库装现成组件（如字幕条） |
| `remotion-docs` | 现查 API、组件 props、包用法 —— **写不确定的代码前必查** |
| `remotion-maps` / `remotion-saas` / `remotion-interactivity` / `remotion-license` / `remotion-upgrade` / `remotion-multimedia` | 地图动画 / 做成 SaaS / 在 Studio 里可编辑 / 许可证 / 升级 / 浏览器端音视频，按需加载 |

### R3 · 生成画面

按用户诉求走 `remotion-create` 建合成，再用 `remotion-markup` 写画面。**所有不确定的 API 与 props 先经 `remotion-docs` 现查**，不要照搬旧版本写法。文字、配色、节奏按用户描述来；用户没说的给合理默认，不要追着问参数。

### R4 · 预览确认

渲染前先在浏览器里看一遍：

```bash
npx remotion studio          # 或项目模板里的 npm run dev
```

可用 `npx remotion compositions` 列出当前项目里所有合成，确认 ID 没写错。把预览结论翻成人话汇报，等用户点头再渲染。

### R5 · 渲染与交付

```bash
npx remotion render <合成ID> <输出路径>          # 例：npx remotion render HelloWorld out/video.mp4
npx remotion render <合成ID> --props='{"title":"你好"}' out/video.mp4
npx remotion still <合成ID> out/cover.png        # 只要一张封面
```

- 不传输出路径时渲染到 `out/`；不传合成 ID 时会弹出选择列表。
- `--props` 传的是序列化 JSON 字符串；**Windows 上不要用内联 JSON**（引号会被吃掉），改传 JSON 文件路径。
- 其他常用：`--codec`（h264/h265/vp9…）、`--frames`（只渲一段帧）、`--concurrency`（线程数）、`--scale`、`--muted`、`--overwrite=false`（不覆盖已有输出）。
- 输出路径落在工作区 `video_output/`，文件名带日期与序号，方便辨认顺序。
- 渲染完按主线第 5 步汇报（做了什么 / 文件在哪 / 体积变化），再问一句是否要压缩或转平台规格 —— 要的话回主线继续。

## 与社区专家包的分工

`remotion-video-generator`（视频匠）是更重的创作专家：自带分镜规划（scene-planner）、环境搭建（environment-setup）、场景模板、图标与配乐库。判定为「复杂创作」（多条分镜、成片脚本、模板化产品演示）时优先转交它；本技能保留的能力是**路线判定、环境门槛检查、渲染后期的 ffmpeg 处理**，以及专家包不可用时的官方脚手架兜底路径。转交时把时长、平台、风格、输出目录一并带过去，不要让用户重说一遍。
