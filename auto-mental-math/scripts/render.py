#!/usr/bin/env python3
"""心算题目渲染器（打印友好）。

职责单一：读取 generate.py 产出的 JSON，渲染为可打印文档。
不负责出题，不修改题目数据。

支持输出：
    html  - 自包含打印版 HTML（A4、分页、题卡、答案独立页、打印按钮）
    md    - Markdown 表格（题目 + 答案）
    xlsx  - Excel 工作簿（题目 sheet + 答案 sheet，openpyxl）

用法：
    python3 render.py --in sheet.json --format html --out sheet.html
    python3 render.py --in sheet.json --format md --out sheet.md
    python3 render.py --in sheet.json --format xlsx --out sheet.xlsx
    python3 render.py --in sheet.json --format html --per-page 40 --cols 4 \
            --no-answer-page --title "每日心算" --out sheet.html
"""

from __future__ import annotations

import argparse
import html as html_mod
import json
import sys
from pathlib import Path

VERSION = "1.0.0"

# --------------------------- HTML 模板 ---------------------------

HTML_CSS = r"""
:root{
  --ink:#1a1a1a; --muted:#666; --line:#d0d0d0; --accent:#e53e3e;
  --qbg:#fff; --ansbg:#fffdf5;
}
*{box-sizing:border-box;margin:0;padding:0;}
body{
  font-family:"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Helvetica Neue",Arial,sans-serif;
  color:var(--ink); background:#f0f0f0; line-height:1.5;
}
.toolbar{
  position:sticky; top:0; z-index:10; display:flex; gap:12px; align-items:center;
  justify-content:center; padding:12px; background:#fff; border-bottom:1px solid var(--line);
}
.toolbar button{
  font-size:14px; padding:8px 20px; border:1px solid var(--accent); color:#fff;
  background:var(--accent); border-radius:6px; cursor:pointer;
}
.toolbar .hint{color:var(--muted);font-size:13px;}
.pages{margin:24px auto;max-width:210mm;}
.page{
  width:210mm; min-height:297mm; margin:0 auto 24px; padding:14mm 12mm;
  background:#fff; box-shadow:0 2px 12px rgba(0,0,0,.08);
  display:flex; flex-direction:column;
}
.sheet-head{border-bottom:2px solid var(--ink);padding-bottom:8px;margin-bottom:14px;}
.sheet-head h1{font-size:20px;letter-spacing:1px;}
.sheet-head .sub{display:flex;justify-content:space-between;color:var(--muted);font-size:12px;margin-top:6px;}
.info-row{display:flex;gap:28px;font-size:13px;margin-bottom:12px;color:#333;}
.info-row span{border-bottom:1px solid var(--line);display:inline-block;min-width:120px;}
.qgrid{display:grid;gap:10px 16px;flex:1;align-content:start;}
.qgrid.cols-2{grid-template-columns:repeat(2,1fr);}
.qgrid.cols-3{grid-template-columns:repeat(3,1fr);}
.qgrid.cols-4{grid-template-columns:repeat(4,1fr);}
.qgrid.cols-5{grid-template-columns:repeat(5,1fr);}
.qcard{
  display:flex;align-items:baseline;gap:6px;padding:6px 8px;font-size:16px;
  border:1px solid var(--line);border-radius:5px;background:var(--qbg);
}
.qcard .no{color:var(--muted);font-size:13px;min-width:22px;text-align:right;}
.qcard .expr{font-variant-numeric:tabular-nums;letter-spacing:.5px;}
.qcard .blank{display:inline-block;border-bottom:1px solid #999;min-width:52px;margin-left:4px;}
.page-foot{margin-top:10px;text-align:center;color:var(--muted);font-size:11px;}
.answer-page{background:var(--ansbg);}
.answer-page h2{font-size:18px;margin-bottom:12px;border-bottom:2px solid var(--ink);padding-bottom:8px;}
.agrid{display:grid;grid-template-columns:repeat(5,1fr);gap:6px 14px;font-size:14px;}
.agrid .a{font-variant-numeric:tabular-nums;}
.agrid .a b{color:var(--accent);font-weight:600;}

@media print{
  @page{size:A4;margin:0;}
  body{background:#fff;}
  .toolbar{display:none !important;}
  .pages{margin:0;max-width:none;}
  .page{
    box-shadow:none;margin:0;width:210mm;height:297mm;min-height:297mm;
    padding:14mm 12mm;page-break-after:always;break-after:page;
  }
  .page:last-child{page-break-after:auto;break-after:auto;}
  .qcard{border-color:#bbb;}
  .answer-page{background:#fff;}
}
"""

def esc(s):
    return html_mod.escape(str(s), quote=True)


def chunk(items, size):
    return [items[i:i + size] for i in range(0, len(items), size)]


def qcard(it, show_blank=True):
    blank = '<span class="blank"></span>' if show_blank else ""
    return (f'<div class="qcard"><span class="no">{it["no"]}.</span>'
            f'<span class="expr">{esc(it["expr"])}</span>'
            f'<span class="blank-wrap">= {blank}</span></div>')


def render_answer_pages(items, meta, per_answer_page=60):
    blocks = []
    groups = chunk(items, per_answer_page)
    for gi, grp in enumerate(groups):
        cells = "".join(
            f'<div class="a"><b>{it["no"]}.</b> {esc(it.get("answer_text", ""))}</div>'
            for it in grp
        )
        blocks.append(
            '<section class="page answer-page">'
            f'<h2>{esc(meta.get("title", "心算训练"))} · 参考答案</h2>'
            f'<div class="agrid">{cells}</div>'
            '<div class="page-foot">参考答案页 · 请核对后订正</div>'
            '</section>'
        )
    return "\n".join(blocks)


def render_html(payload, per_page=40, cols=4, include_answers=True,
                answer_per_page=60, title=None, show_info=True):
    meta = payload["meta"]
    items = payload["questions"]
    title = title or meta.get("title", "心算训练")
    level_name = meta.get("level_name", meta.get("level", ""))
    seed = meta.get("seed", "")
    gen_at = meta.get("generated_at", "")

    pages_html = []
    groups = chunk(items, per_page)
    total_pages = len(groups) + (1 if include_answers else 0)
    for pi, grp in enumerate(groups, 1):
        cards = "".join(qcard(it) for it in grp)
        info = (
            '<div class="info-row"><span>姓名：____________</span>'
            '<span>用时：________ 分</span><span>得分：________</span></div>'
            if show_info else ""
        )
        pages_html.append(
            '<section class="page">'
            '<div class="sheet-head">'
            f'<h1>{esc(title)}</h1>'
            f'<div class="sub"><span>{esc(level_name)} · 共 {len(items)} 题 · 种子 {esc(seed)}</span>'
            f'<span>第 {pi}/{total_pages} 页</span></div>'
            '</div>'
            f'{info}'
            f'<div class="qgrid cols-{cols}">{cards}</div>'
            '<div class="page-foot">心算训练 · 限时不草稿 · 保持专注</div>'
            '</section>'
        )

    if include_answers and any("answer_text" in it for it in items):
        pages_html.append(render_answer_pages(items, meta, answer_per_page))

    pages = "\n".join(pages_html)
    return f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{esc(title)}</title>
<style>{HTML_CSS}</style>
</head>
<body>
<div class="toolbar">
  <button onclick="window.print()">打印 / 另存为 PDF</button>
  <span class="hint">打印时请使用 A4、100% 缩放、关闭页眉页脚</span>
</div>
<main class="pages">
{pages}
</main>
</body>
</html>
"""


def render_md(payload):
    meta = payload["meta"]
    items = payload["questions"]
    title = meta.get("title", "心算训练")
    out = [
        f"# {title} · {meta.get('level_name', meta.get('level',''))}",
        "",
        f"> 共 {len(items)} 题 | 种子 {meta.get('seed','')} | 生成于 {meta.get('generated_at','')}",
        "",
        "## 题目",
        "",
        "| # | 题目 |",
        "|---|------|",
    ]
    for it in items:
        out.append(f"| {it['no']} | {it['expr']} |")
    out += ["", "## 参考答案", "", "| # | 答案 |", "|---|------|"]
    for it in items:
        out.append(f"| {it['no']} | {it.get('answer_text','')} |")
    out.append("")
    return "\n".join(out)


def render_xlsx(payload, path):
    try:
        from openpyxl import Workbook
        from openpyxl.styles import Font, Alignment, PatternFill
    except ImportError:
        print("xlsx 需要 openpyxl：pip install openpyxl -i https://pypi.tuna.tsinghua.edu.cn/simple",
              file=sys.stderr)
        return False
    meta = payload["meta"]
    items = payload["questions"]
    wb = Workbook()
    ws = wb.active
    ws.title = "题目"
    ws.append(["题号", "题目"])
    for it in items:
        ws.append([it["no"], it["expr"]])
    if any("answer_text" in it for it in items):
        wa = wb.create_sheet("答案")
        wa.append(["题号", "答案"])
        for it in items:
            wa.append([it["no"], it.get("answer_text", "")])
    header_fill = PatternFill("solid", fgColor="E53E3E")
    for sheet in wb.worksheets:
        for c in sheet[1]:
            c.font = Font(bold=True, color="FFFFFF")
            c.fill = header_fill
            c.alignment = Alignment(horizontal="center")
        sheet.column_dimensions["A"].width = 8
        sheet.column_dimensions["B"].width = 20
        sheet.freeze_panes = "A2"
    wb.save(path)
    return True


def load_payload(src):
    if src == "-":
        return json.load(sys.stdin)
    p = Path(src)
    if not p.exists():
        print(f"输入文件不存在: {src}", file=sys.stderr)
        sys.exit(2)
    return json.loads(p.read_text(encoding="utf-8"))


def main(argv=None):
    ap = argparse.ArgumentParser(description="心算题目渲染器（打印友好）")
    ap.add_argument("--in", dest="src", default="-", help="输入 JSON，- 表示 stdin")
    ap.add_argument("--format", choices=["html", "md", "xlsx"], default="html")
    ap.add_argument("--out", default="-", help="输出文件，- 表示 stdout")
    ap.add_argument("--per-page", type=int, default=40, help="每页题数（仅 html）")
    ap.add_argument("--answer-per-page", type=int, default=60, help="答案页每题数")
    ap.add_argument("--cols", type=int, default=4, choices=[2, 3, 4, 5], help="题目列数")
    ap.add_argument("--no-answer-page", action="store_true", help="不生成答案页")
    ap.add_argument("--no-student-info", action="store_true", help="隐藏姓名/用时/得分栏")
    ap.add_argument("--title", default=None, help="覆盖卷面标题")
    args = ap.parse_args(argv)

    payload = load_payload(args.src)
    include_ans = not args.no_answer_page

    if args.format == "html":
        text = render_html(payload, args.per_page, args.cols, include_ans,
                           args.answer_per_page, args.title, not args.no_student_info)
        if args.out == "-":
            sys.stdout.write(text)
        else:
            Path(args.out).write_text(text, encoding="utf-8")
    elif args.format == "md":
        text = render_md(payload)
        if args.out == "-":
            sys.stdout.write(text)
        else:
            Path(args.out).write_text(text, encoding="utf-8")
    else:  # xlsx
        if args.out == "-":
            print("xlsx 必须指定 --out 文件路径", file=sys.stderr)
            return 2
        ok = render_xlsx(payload, args.out)
        if not ok:
            return 3
    return 0


if __name__ == "__main__":
    sys.exit(main())
