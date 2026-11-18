# 文档输出格式与打印规范

素材生成链路固定为两步：**generate.py 出题 → render.py 排版**。
不要在 SKILL.md 或本文件里重新描述脚本参数细节（以 `--help` 为准）。

## 格式能力矩阵

| 格式 | 产出命令 | 打印友好 | 答案页 | 依赖 | 适用场景 |
|------|----------|:--------:|:------:|------|----------|
| HTML | `render.py --format html` | ✅ 最佳 | ✅ | 无（自包含） | 直接浏览器打印 / 另存 PDF，首选 |
| MD | `render.py --format md` | ⚠️ 一般 | ✅ | 无 | 贴到笔记、文档、IM 快速查看 |
| XLSX | `render.py --format xlsx` | ⚠️ 一般 | 独立 sheet | openpyxl | 题库归档、二次编辑、筛选 |
| CSV | `generate.py --format csv` | ⚠️ 一般 | 同表/无 | 无 | 导入其他系统 |
| JSON | `generate.py --format json` | — | 含/不含 | 无 | 中间数据、二次加工 |
| DOCX | 见下方「Word 生成」 | ✅ 可控 | ✅ | workbuddy-docx | 正式教案、可交付 Word |
| PDF | 见下方「PDF 生成」 | ✅ 最佳 | ✅ | 浏览器打印 | 打印店、归档、分发 |

环境事实（2026-11 探测）：本机 `openpyxl` 可用；`python-docx`/`reportlab`/LibreOffice 均不可用。
因此 DOCX/PDF 走下方复用链路，不重新造轮子。

## Word（DOCX）生成

优先复用环境已有的 `workbuddy-docx` 能力，有两种路径：

1. **HTML → DOCX（推荐）**：先用 `render.py --format html` 得到打印版 HTML，
   再调用 `workbuddy-docx` skill 的 HTML→DOCX 转换流程，保留题卡表格与分页。
2. **Markdown → DOCX**：用 `render.py --format md`，再交给 `workbuddy-docx` 排版成 Word。

不要尝试用不存在的 `python-docx` 直接写；若未来环境已装，可忽略本条。

## PDF 生成

优先用浏览器打印 HTML（质量最高、零依赖）：

- 用 `render.py --format html` 生成打印版，浏览器打开后点「打印 / 另存为 PDF」。
- 若需在对话中直接产出 PDF 文件，调用 `workbuddy-docx` 或 `buddy` 文档链路把 HTML/MD 转 PDF。
- 打印参数：**A4、100% 缩放、关闭页眉页脚、背景图形按需开启**。HTML 已内置 `@page{size:A4}`。

## 打印版 HTML 的设计约定

- `@page{size:A4;margin:0}`，每页固定 `210mm × 297mm`。
- 学生卷每页题数由 `--per-page` 控制（默认 40），列数由 `--cols` 控制（默认 4）。
- 答案页自动分页（`--answer-per-page`，默认 60），用浅色背景与红色题号区分。
- 姓名 / 用时 / 得分栏可用 `--no-student-info` 关闭。
- 屏幕上有「打印 / 另存为 PDF」按钮，`@media print` 下自动隐藏。
- 如需无答案的学生卷：`generate.py --no-answer` 或 `render.py --no-answer-page`。

## 文件命名建议

`<级别>_<题型或主题>_<种子>_<日期>.<ext>`，例如：
`L4_乘法口诀_20261118_20261118.xlsx`、`L1_20以内加减_20261118.html`。

## 校验清单（产出前逐条确认）

1. 题目与答案来自同一份 JSON（generate 内置独立复核，零错误）。
2. 学生卷不含答案：`--no-answer` 生成或 `--no-answer-page` 渲染。
3. 答案页题号与学生卷一一对应（渲染器按同一 `no` 字段输出）。
4. 打印版 A4 分页正确：题目不跨页断裂、答案页独立。
5. 含余数题时答案为 `商……余数` 格式（如 `23……3`），已向用户说明。
