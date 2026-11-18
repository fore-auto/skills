---
name: auto-mental-math
slug: mental-math
displayName: 心算训练
display_name: 心算训练
display_name_en: Mental Math Trainer
description: 心算从入门到高级的分级训练与可打印题册生成（fore.vip）。当需要「心算/口算/速算」练习题、按年级或难度出题、生成可打印的练习卷/答案页、做心算教学或速算技巧讲解时使用。提供 L1–L8 八级训练体系（20 以内加减 → 表内乘除 → 两步混合 → 两位数乘除与余数 → 简便速算 → 综合挑战），题目由脚本确定性生成且答案经独立复核（零错误），可输出为打印友好 HTML（A4、答案独立页）、Markdown、Excel、CSV，并可复用文档链路生成 Word/PDF。当用户说「心算训练」「口算题」「出一套心算题」「速算练习」「生成可打印练习题」「小学数学心算」时使用。
description_zh: 八级心算训练体系，脚本出题、答案零错误，一键输出可打印题册（HTML/PDF/Word/Excel）。
description_en: "An eight-level mental arithmetic trainer. Deterministic question generation with independently verified answers, exported as print-ready HTML/PDF/Word/Excel sheets."
category: education
version: 1.0.0
author: fore.vip
owner: team
agent_created: true
triggers:
  - "心算"
  - "心算训练"
  - "口算"
  - "口算题"
  - "速算"
  - "速算练习"
  - "出一套心算题"
  - "生成练习题"
  - "可打印练习题"
  - "小学数学心算"
  - "mental math"
negative_triggers:
  - "批改已完成的试卷并统计分数（本技能出题与排版，不做图像识别批改）"
  - "数学竞赛难题讲解、奥数系统课程（超出 L1–L8 基础心算范围）"
  - "学科网/外部题库的版权内容抓取"
---

# 心算训练 · 从入门到可打印题册

一句话链路：**定级别 → 脚本出题（答案零错误）→ 排版 → 导出可打印文档。**

分工是硬的：**脚本管出题与答案复核，模型管需求理解与讲解，文档链路管 Word/PDF。**
三者不许互相代劳——尤其**禁止模型自己编题目和答案**，一律调用 `generate.py`。

## 硬规则（违反即返工）

1. **题目必须由 `scripts/generate.py` 生成**，不许模型手写题目或答案。手写必有错，脚本内置独立复核。
2. **先定级别再出题**。级别 L1–L8 见 `references/levels.md`；用户没说级别时按「年级/学情」推断，仍不确定则选 L1 并说明。
3. **学生卷与答案分离**：给学生用 `--no-answer` 或在渲染时 `--no-answer-page`；教师卷/自测才含答案页。
4. **随机种子可复现**：同一份卷子的题目与答案必须用同一 `--seed`；需要「同题不同卷面」时只改 `--title` 不改 seed。
5. **打印版用 HTML 首选**：A4、答案独立页的排版由 `render.py` 保证；不要自己拼 HTML/CSS。
6. **文档格式按能力矩阵选**：DOCX/PDF 复用 `workbuddy-docx` 或浏览器打印，不重复造轮子（见 `references/output-formats.md`）。
7. **含余数除法**（L6 `div_remainder`）答案为 `商……余数` 格式，交付时向用户说明一次，避免误读。
8. **讲解只讲当前级别的技巧**，一次一个，格式见 `references/techniques.md`；不要把高级技巧提前灌输。
9. **产出前跑校验清单**（见 `references/output-formats.md` 末尾），尤其是题号对应与分页正确。

## 工作流决策树

```
用户要什么？
├─ 出一套题 / 要可打印题册
│    → 走「出题与排版」流程（下方 Step 1–4）
├─ 讲解心算方法 / 速算技巧 / 写教案
│    → 读 references/techniques.md，按级别讲一个技巧 + 演示 + 同型练习
├─ 只要题目看一眼（对话内少量展示）
│    → generate.py --count 10 --format md 直接贴出，仍走脚本
└─ 批改 / 统计分数 / 奥数难题
     → 说明超出范围，礼貌拒绝并给出可做的替代（重新出题对照）
```

## 出题与排版流程

### Step 1 · 解析需求
确定四个参数：**级别**（L1–L8/ALL）、**题量**（默认 30）、**输出格式**、**是否含答案**。
映射规则：
- 说「一年级/20 以内」→ L1；「二年级/乘法口诀」→ L4；「三年级/两位数乘法」→ L6；「简便运算/巧算」→ L7。
- 说「综合/混合/竞赛模拟」→ `ALL`。
- 说「学生做/考试用」→ 不带答案；说「我自测/教师用/对答案」→ 带答案页。

### Step 2 · 生成题目（唯一出题入口）
```bash
S=~/.workbuddy/skills/auto-mental-math/scripts
# 带答案（教师卷/自测）
python3 $S/generate.py --level L4 --count 40 --seed 20261118 --title "乘法口诀专项" --out sheet.json
# 不带答案（学生卷）
python3 $S/generate.py --level L4 --count 40 --seed 20261118 --no-answer --title "乘法口诀专项" --out student.json
```
- 用 `--levels` 查看全部级别；用 `--format csv` 直接出 CSV；参数细节用 `--help`。
- 种子取当天日期（如 `20261118`）便于复现；用户指定种子则用用户的。
- 学生卷与答案卷若要「同题」，务必用同一 seed、仅 `--no-answer` 开关不同。

### Step 3 · 排版为可打印文档
```bash
# 打印友好 HTML（首选：A4 + 答案独立页）
python3 $S/render.py --in sheet.json --format html --per-page 40 --cols 4 --out sheet.html
# Markdown / Excel
python3 $S/render.py --in sheet.json --format md --out sheet.md
python3 $S/render.py --in sheet.json --format xlsx --out sheet.xlsx
```
- 需要 Word/PDF → 先出 HTML 或 MD，再按 `references/output-formats.md` 复用文档链路。
- 学生卷不带答案页时加 `--no-answer-page`。

### Step 4 · 校验并交付
按 `references/output-formats.md` 校验清单逐条确认，然后用 `present_files` 打开成品。
交付时一句话说明：级别、题量、是否含答案、打印建议（A4 / 100% 缩放 / 关页眉页脚）。

## 分级速查

| 级别 | 名称 | 适合 | 关键词 |
|------|------|------|--------|
| L1 | 20 以内加减 | 一年级上 | 进位加、退位减、凑十破十 |
| L2 | 100 以内加减 | 一年级下 | 两位数±一位数、整十 |
| L3 | 两位数加减两位数 | 二年级上 | 竖式心算、连加减 |
| L4 | 表内乘除法 | 二年级 | 乘法口诀、乘除互逆 |
| L5 | 两步混合运算 | 二年级下 | 先乘除后加减、括号 |
| L6 | 两位数乘除与余数 | 三年级上 | ×一位数、有余数除法 |
| L7 | 简便运算与速算 | 三年级 | 凑整、补数、分配律 |
| L8 | 综合挑战 | 三年级下+ | 多步混合、接近整百 |
| ALL | 全级混合 | 综合测评 | 竞赛模拟、周测 |

完整题型、范围、达标标准见 `references/levels.md`。

## 资源索引

- `scripts/generate.py` —— 题目生成器（确定性、答案独立复核、JSON/CSV）。参数 `--help`。
- `scripts/render.py` —— 渲染器（HTML/MD/XLSX，打印版内置 A4 分页与答案页）。参数 `--help`。
- `references/levels.md` —— L1–L8 分级体系、题型、达标标准、组卷建议、难度自适应规则。
- `references/techniques.md` —— 各级心算技巧与讲解模板。
- `references/output-formats.md` —— 格式能力矩阵、Word/PDF 生成路径、打印约定、校验清单。

## 环境事实（2026-11 探测）

- Python 用 `~/.workbuddy/binaries/python/envs/default/bin/python`（`openpyxl` 可用）。
- 本机无 `python-docx`/`reportlab`/LibreOffice/Chrome 命令行；DOCX 走 `workbuddy-docx`，PDF 走浏览器打印或文档链路。
- 依赖缺失时安装：`pip install openpyxl -i https://pypi.tuna.tsinghua.edu.cn/simple`。
