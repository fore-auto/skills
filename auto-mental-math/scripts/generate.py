#!/usr/bin/env python3
"""心算题目生成器（确定性、零错误）。

职责单一：按「级别 + 题量 + 随机种子」生成题目，答案由程序即时计算，
输出结构化 JSON（题目与答案分离）与 CSV。渲染交给 render.py。

答案绝不硬编码：每道题在生成时用 Python 运算得出结果，并在返回前
做一次独立断言复核（recompute），确保题目与答案 100% 一致。

用法：
    python3 generate.py --level L2 --count 40 --seed 20261118 --out sheet.json
    python3 generate.py --level L4 --count 30 --seed 7 --no-answer --out qs.json
    python3 generate.py --level ALL --count 60 --seed 7 --out mix.json
    python3 generate.py --levels                      # 列出全部级别
"""

from __future__ import annotations

import argparse
import csv
import json
import random
import sys
from datetime import datetime, timezone, timedelta

VERSION = "1.0.0"
CST = timezone(timedelta(hours=8))

# 级别定义：code -> (中文名, 适用年级, 说明, 题型权重表)
# 题型权重表：题型名 -> 相对权重（整数），生成器按权重随机抽取
LEVELS = {
    "L1": {
        "name": "20 以内加减",
        "grade": "一年级上",
        "desc": "20 以内不进位/进位加法、不退位/退位减法",
        "weights": {"add20_carry": 3, "add20_plain": 2, "sub20_borrow": 3, "sub20_plain": 2},
    },
    "L2": {
        "name": "100 以内加减",
        "grade": "一年级下",
        "desc": "两位数±一位数、整十数、含进退位",
        "weights": {"add2d1d": 3, "sub2d1d": 3, "add_tens": 2, "sub_tens": 2},
    },
    "L3": {
        "name": "两位数加减两位数",
        "grade": "二年级上",
        "desc": "两位数±两位数，含进位退位与连加连减",
        "weights": {"add2d2d": 4, "sub2d2d": 4, "chain_add": 1, "chain_sub": 1},
    },
    "L4": {
        "name": "表内乘除法",
        "grade": "二年级上/下",
        "desc": "乘法口诀、表内除法、乘除互逆",
        "weights": {"mul_table": 4, "div_table": 4, "mul_div_mix": 2},
    },
    "L5": {
        "name": "两步混合运算",
        "grade": "二年级下",
        "desc": "先乘除后加减、含括号的两步运算",
        "weights": {"mul_then_add": 3, "mul_then_sub": 3, "paren_add_mul": 2, "div_then_add": 2},
    },
    "L6": {
        "name": "两位数乘除与余数",
        "grade": "三年级上",
        "desc": "两位数×一位数、两位数÷一位数（含余数）",
        "weights": {"mul2d1d": 4, "div2d1d": 3, "div_remainder": 3},
    },
    "L7": {
        "name": "简便运算与速算",
        "grade": "三年级上/下",
        "desc": "凑十凑整、补数、乘法分配律、基准数",
        "weights": {"round_add": 3, "round_sub": 3, "distributive": 2, "base_number": 2},
    },
    "L8": {
        "name": "综合挑战",
        "grade": "三年级下及以上",
        "desc": "多步混合、巧算、接近整百的快速运算",
        "weights": {"three_step": 3, "near_hundred": 3, "distributive": 2, "mul2d1d": 2},
    },
}

ALL_LEVELS = list(LEVELS)


# ---------- 题型生成器：每个函数返回 (题面字符串, 数值答案) ----------
# 约定：题面用 × ÷ 符号，渲染层原样输出；答案一律 python 数值。

def _add20_carry(r):
    a = r.randint(5, 9); b = r.randint(11 - a, 9)
    if a + b < 10:
        b = 10 - a
    return f"{a}+{b}", a + b


def _add20_plain(r):
    a = r.randint(1, 8); b = r.randint(1, 9 - a)
    return f"{a}+{b}", a + b


def _sub20_borrow(r):
    # 先定减数 b，再构造个位 < b 的被减数，保证必然退位
    b = r.randint(2, 9)
    ones = r.randint(1, b - 1)
    a = 10 + ones
    return f"{a}-{b}", a - b


def _sub20_plain(r):
    # 个位 >= b，保证不退位
    b = r.randint(1, 9)
    ones = r.randint(b, 9)
    a = 10 + ones
    return f"{a}-{b}", a - b


def _add2d1d(r):
    a = r.randint(12, 89); b = r.randint(3, 9)
    return f"{a}+{b}", a + b


def _sub2d1d(r):
    a = r.randint(21, 99); b = r.randint(3, 9)
    return f"{a}-{b}", a - b


def _add_tens(r):
    a = r.randint(1, 8) * 10; b = r.randint(1, 9 - a // 10) * 10
    return f"{a}+{b}", a + b


def _sub_tens(r):
    a = r.randint(3, 9) * 10; b = r.randint(1, a // 10 - 1) * 10
    return f"{a}-{b}", a - b


def _add2d2d(r):
    a = r.randint(15, 79); b = r.randint(11, 99 - a)
    return f"{a}+{b}", a + b


def _sub2d2d(r):
    a = r.randint(35, 99); b = r.randint(11, a - 1)
    return f"{a}-{b}", a - b


def _chain_add(r):
    a = r.randint(10, 40); b = r.randint(10, 30); c = r.randint(5, 20)
    return f"{a}+{b}+{c}", a + b + c


def _chain_sub(r):
    a = r.randint(60, 99); b = r.randint(10, 30); c = r.randint(5, 20)
    return f"{a}-{b}-{c}", a - b - c


def _mul_table(r):
    a = r.randint(2, 9); b = r.randint(2, 9)
    return f"{a}×{b}", a * b


def _div_table(r):
    b = r.randint(2, 9); q = r.randint(2, 9); a = b * q
    return f"{a}÷{b}", q


def _mul_div_mix(r):
    b = r.randint(2, 9); q = r.randint(2, 9); a = b * q
    if r.random() < 0.5:
        c = r.randint(2, 5)
        return f"{a}÷{b}×{c}", q * c
    return f"{b}×{q}÷{b}", q


def _mul_then_add(r):
    a = r.randint(2, 9); b = r.randint(2, 9); c = r.randint(5, 30)
    return f"{a}×{b}+{c}", a * b + c


def _mul_then_sub(r):
    a = r.randint(3, 9); b = r.randint(2, 9); c = r.randint(1, a * b - 1)
    return f"{a}×{b}-{c}", a * b - c


def _paren_add_mul(r):
    a = r.randint(2, 9); b = r.randint(2, 8); c = r.randint(2, 8)
    return f"({a}+{b})×{c}", (a + b) * c


def _div_then_add(r):
    b = r.randint(2, 9); q = r.randint(2, 9); a = b * q; c = r.randint(3, 20)
    return f"{a}÷{b}+{c}", q + c


def _mul2d1d(r):
    a = r.randint(12, 89); b = r.randint(2, 9)
    return f"{a}×{b}", a * b


def _div2d1d(r):
    b = r.randint(2, 9); q = r.randint(11, 99); a = b * q
    return f"{a}÷{b}", q


def _div_remainder(r):
    b = r.randint(3, 9); q = r.randint(3, 30); rem = r.randint(1, b - 1); a = b * q + rem
    return f"{a}÷{b}", {"q": q, "r": rem}


def _round_add(r):
    # 凑整：a 接近整十/整百，b 补足
    base = r.choice([10, 20, 50, 100])
    a = base - r.randint(1, 9); b = r.randint(2, 9)
    return f"{a}+{b}", a + b


def _round_sub(r):
    base = r.choice([20, 50, 100])
    a = base + r.randint(2, 29); b = a - base + r.randint(1, 9)
    return f"{a}-{b}", a - b


def _distributive(r):
    a = r.randint(2, 9); b = r.randint(2, 9); c = r.randint(2, 9)
    if r.random() < 0.5:
        return f"{a}×({b}+{c})", a * (b + c)
    return f"({b}+{c})×{a}", (b + c) * a


def _base_number(r):
    # 基准数：多个接近基准的数相加
    base = r.choice([10, 20, 50]); n = 3
    nums = [base + r.randint(-3, 3) for _ in range(n)]
    return "+".join(str(x) for x in nums), sum(nums)


def _three_step(r):
    a = r.randint(2, 8); b = r.randint(2, 9); c = r.randint(5, 20); d = r.randint(2, 9)
    return f"{a}×{b}+{c}-{d}", a * b + c - d


def _near_hundred(r):
    a = r.choice([98, 99, 197, 198, 199]) + r.randint(0, 0)
    b = r.randint(11, 89)
    return f"{a}+{b}", a + b


GENERATORS = {
    "add20_carry": _add20_carry, "add20_plain": _add20_plain,
    "sub20_borrow": _sub20_borrow, "sub20_plain": _sub20_plain,
    "add2d1d": _add2d1d, "sub2d1d": _sub2d1d,
    "add_tens": _add_tens, "sub_tens": _sub_tens,
    "add2d2d": _add2d2d, "sub2d2d": _sub2d2d,
    "chain_add": _chain_add, "chain_sub": _chain_sub,
    "mul_table": _mul_table, "div_table": _div_table, "mul_div_mix": _mul_div_mix,
    "mul_then_add": _mul_then_add, "mul_then_sub": _mul_then_sub,
    "paren_add_mul": _paren_add_mul, "div_then_add": _div_then_add,
    "mul2d1d": _mul2d1d, "div2d1d": _div2d1d, "div_remainder": _div_remainder,
    "round_add": _round_add, "round_sub": _round_sub,
    "distributive": _distributive, "base_number": _base_number,
    "three_step": _three_step, "near_hundred": _near_hundred,
}


# ---------- 独立复核器：解析题面字符串重新计算，不信任生成时的答案 ----------

def normalize(expr: str) -> str:
    return expr.replace("×", "*").replace("÷", "/").replace(" ", "")


def recompute(expr: str, ttype: str):
    """用受控 eval 重算题面结果，与生成时的答案交叉验证。

    对含除法的题面，改用 Fraction 精确运算，避免浮点误差；
    余数题按商/余数单独返回字典。
    """
    from fractions import Fraction
    py = normalize(expr)

    if ttype == "div_remainder":
        left, right = py.split("/", 1)
        a = int(eval(left, {"__builtins__": {}}, {}))
        b = int(eval(right, {"__builtins__": {}}, {}))
        return {"q": a // b, "r": a % b}

    val = eval(py, {"__builtins__": {}}, {"__builtins__": {}})
    val = Fraction(val) if not isinstance(val, Fraction) else val
    if val.denominator == 1:
        return int(val)
    return float(val)


def pick_types(level: str, rng: random.Random):
    if level == "ALL":
        pool = {}
        for spec in LEVELS.values():
            for k, w in spec["weights"].items():
                pool[k] = pool.get(k, 0) + w
    else:
        pool = LEVELS[level]["weights"]
    names = list(pool)
    weights = [pool[n] for n in names]
    return rng.choices(names, weights=weights, k=1)[0]


def ans_to_str(ans) -> str:
    if isinstance(ans, dict):
        return f"{ans['q']}……{ans['r']}"
    return str(ans)


def generate(level: str, count: int, seed: int, with_answer: bool = True, start_no: int = 1):
    if level != "ALL" and level not in LEVELS:
        raise ValueError(f"未知级别 {level}，可选：{', '.join(ALL_LEVELS)}, ALL")
    rng = random.Random(seed)
    items = []
    seen = set()
    guard = 0
    while len(items) < count:
        guard += 1
        if guard > count * 50:
            raise RuntimeError("去重尝试过多，请减小题量或更换种子")
        ttype = pick_types(level, rng)
        expr, ans = GENERATORS[ttype](rng)
        if ans is None:  # 跳过占位题型
            continue
        if expr in seen:
            continue
        seen.add(expr)
        checked = recompute(expr, ttype)
        # 独立复核：生成答案与重算答案必须一致
        if checked != ans:
            raise AssertionError(f"答案复核失败: {expr} -> 生成 {ans} / 重算 {checked}")
        item = {"no": start_no + len(items), "expr": expr, "type": ttype}
        if with_answer:
            item["answer"] = ans
            item["answer_text"] = ans_to_str(ans)
        items.append(item)
    return items


def write_json(path, meta, items):
    payload = {"meta": meta, "questions": items}
    if path == "-":
        json.dump(payload, sys.stdout, ensure_ascii=False, indent=2)
        sys.stdout.write("\n")
    else:
        with open(path, "w", encoding="utf-8") as f:
            json.dump(payload, f, ensure_ascii=False, indent=2)
            f.write("\n")


def write_csv(path, items, with_answer):
    fh = sys.stdout if path == "-" else open(path, "w", encoding="utf-8-sig", newline="")
    try:
        w = csv.writer(fh)
        header = ["题号", "题目"] + (["答案"] if with_answer else [])
        w.writerow(header)
        for it in items:
            row = [it["no"], it["expr"]]
            if with_answer:
                row.append(it.get("answer_text", ""))
            w.writerow(row)
    finally:
        if fh is not sys.stdout:
            fh.close()


def build_meta(args):
    return {
        "generator": "auto-mental-math",
        "version": VERSION,
        "level": args.level,
        "level_name": "全级别混合" if args.level == "ALL" else LEVELS[args.level]["name"],
        "count": args.count,
        "seed": args.seed,
        "with_answer": not args.no_answer,
        "title": args.title or "心算基础训练",
        "generated_at": datetime.now(CST).isoformat(timespec="seconds"),
    }


def main(argv=None):
    ap = argparse.ArgumentParser(description="心算题目生成器（确定性、答案零错误）")
    ap.add_argument("--level", default="L1", help="级别 L1-L8 或 ALL（默认 L1）")
    ap.add_argument("--count", type=int, default=30, help="题量（默认 30）")
    ap.add_argument("--seed", type=int, default=20260101, help="随机种子，相同种子可复现")
    ap.add_argument("--start-no", type=int, default=1, help="起始题号（默认 1）")
    ap.add_argument("--no-answer", action="store_true", help="不输出答案（学生卷）")
    ap.add_argument("--format", choices=["json", "csv"], default="json", help="输出格式")
    ap.add_argument("--out", default="-", help="输出文件，- 表示 stdout（默认 -）")
    ap.add_argument("--title", default=None, help="卷面标题")
    ap.add_argument("--levels", action="store_true", help="列出全部级别并退出")
    args = ap.parse_args(argv)

    if args.levels:
        print("级别          名称              适用年级        说明")
        print("-" * 78)
        for code, spec in LEVELS.items():
            print(f"{code:<12}  {spec['name']:<16}  {spec['grade']:<14}  {spec['desc']}")
        return 0
    if args.count < 1:
        print("--count 必须 >= 1", file=sys.stderr)
        return 2

    with_answer = not args.no_answer
    items = generate(args.level, args.count, args.seed, with_answer, args.start_no)
    meta = build_meta(args)

    if args.format == "csv":
        write_csv(args.out, items, with_answer)
    else:
        write_json(args.out, meta, items)
    return 0


if __name__ == "__main__":
    sys.exit(main())
