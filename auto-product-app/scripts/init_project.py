#!/usr/bin/env python3
"""从模板初始化一个产品目录站项目（铺文件 + 改品牌名 + 写云端配置）。

技能内的 template/ 是**摊平**的（平台只识别单层子目录），
本脚本负责把它还原成目标项目的真实目录结构。
"""

import argparse
import shutil
import sys
from pathlib import Path

TEMPLATE = Path(__file__).resolve().parent.parent / 'template'

# 模板平铺文件名 → 目标项目内相对路径
LAYOUT = {
    'index.html': 'index.html',
    'styles.css': 'assets/styles.css',
    'config.js': 'assets/config.js',
    'ui.js': 'assets/ui.js',
    'cloud.js': 'assets/cloud.js',
    'views.js': 'assets/views.js',
    'app.js': 'assets/app.js',
    'workbuddy-cloud-sdk.js': 'assets/vendor/workbuddy-cloud-sdk.js',
    'qrcode.js': 'assets/vendor/qrcode.js',
    'schema.sql': 'scripts/schema.sql',
}

TEXT_EXT = {'.html', '.js', '.css', '.sql', '.json'}
DEFAULT_NAME = '产品集'


def main() -> None:
    parser = argparse.ArgumentParser(description='初始化产品目录站项目')
    parser.add_argument('target', help='目标目录（不存在会自动创建）')
    parser.add_argument('--name', default=DEFAULT_NAME, help=f'站点名称，默认「{DEFAULT_NAME}」')
    parser.add_argument('--endpoint', default='', help='云端 endpoint，如 https://xxx.app.workbuddy.host')
    parser.add_argument('--resource-id', default='', help='云端 resourceId（wbcs_ 前缀）')
    parser.add_argument('--publishable-key', default='', help='云端 publishableKey（wbpk_ 前缀）')
    parser.add_argument('--force', action='store_true', help='目标目录非空时仍然写入')
    args = parser.parse_args()

    if not TEMPLATE.is_dir():
        sys.exit(f'模板目录不存在：{TEMPLATE}')
    missing = [n for n in LAYOUT if not (TEMPLATE / n).is_file()]
    if missing:
        sys.exit(f'模板缺文件：{"、".join(missing)}')

    target = Path(args.target).expanduser().resolve()
    if target.exists() and any(target.iterdir()) and not args.force:
        sys.exit(f'目标目录非空：{target}\n确认覆盖请加 --force')

    # 1. 铺文件
    for src_name, rel in LAYOUT.items():
        dst = target / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(TEMPLATE / src_name, dst)

    # 2. 改品牌名与云端配置
    name = args.name.strip() or DEFAULT_NAME
    mark = name[:1]
    changed = 0

    for rel in LAYOUT.values():
        path = target / rel
        if path.suffix.lower() not in TEXT_EXT:
            continue
        text = path.read_text(encoding='utf-8')
        new = text

        if name != DEFAULT_NAME:
            new = new.replace(DEFAULT_NAME, name)
            for cls in ('brand-mark',):
                new = new.replace(f'<span class="{cls}">{DEFAULT_NAME[0]}</span>',
                                  f'<span class="{cls}">{mark}</span>')
                new = new.replace(f'<div class="{cls}">{DEFAULT_NAME[0]}</div>',
                                  f'<div class="{cls}">{mark}</div>')

        if path.name == 'config.js':
            if args.resource_id:
                new = new.replace('__RESOURCE_ID__', args.resource_id)
            if args.endpoint:
                new = new.replace('__ENDPOINT__', args.endpoint.rstrip('/'))
            if args.publishable_key:
                new = new.replace('__PUBLISHABLE_KEY__', args.publishable_key)

        if new != text:
            path.write_text(new, encoding='utf-8')
            changed += 1

    pending = '__RESOURCE_ID__' in (target / 'assets' / 'config.js').read_text(encoding='utf-8')

    print(f'已初始化：{target}')
    print(f'已铺文件：{len(LAYOUT)} 个，改写内容 {changed} 个')
    print('下一步：')
    print('  1. 按 references/database.md 执行 scripts/schema.sql（建表→索引→GRANT→RLS→策略）')
    if pending:
        print('  2. config.js 仍是占位符，需填入 resourceId / endpoint / publishableKey')
    else:
        print('  2. config.js 已写入云端配置')
    print('  3. python3 -m http.server 8099 --bind 127.0.0.1（后台常驻）后打开 http://127.0.0.1:8099/?v=1')


if __name__ == '__main__':
    main()
