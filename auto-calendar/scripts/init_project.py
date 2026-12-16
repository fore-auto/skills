#!/usr/bin/env python3
"""从模板初始化一个汐玥日历项目（铺文件 + 改品牌名 + 写云端配置）。

技能内的 template/ 是摊平存放的（平台只识别单层子目录），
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
    'config.js': 'config.js',
    'styles.css': 'assets/styles.css',
    'cloud.js': 'assets/cloud.js',
    'app.js': 'assets/app.js',
    'almanac.js': 'assets/almanac.js',
    'lunar.js': 'assets/lunar.js',
    'workbuddy-cloud-sdk.js': 'assets/workbuddy-cloud-sdk.js',
}

TEXT_EXT = {'.html', '.js', '.css'}
DEFAULT_NAME = '汐玥日历'
DEFAULT_OAUTH = 'https://www.workbuddy.cn/v2/as/genie-baas/oauth'


def main() -> None:
    parser = argparse.ArgumentParser(description='初始化汐玥日历项目')
    parser.add_argument('target', help='目标目录（不存在会自动创建）')
    parser.add_argument('--name', default=DEFAULT_NAME, help=f'应用名，默认「{DEFAULT_NAME}」')
    parser.add_argument('--endpoint', default='', help='云端 endpoint，如 https://xxx.app.workbuddy.host')
    parser.add_argument('--resource-id', default='', help='云端 resourceId（wbcs_ 前缀）')
    parser.add_argument('--publishable-key', default='', help='云端 publishableKey（wbpk_ 前缀）')
    parser.add_argument('--oauth-relay', default=DEFAULT_OAUTH, help='OAuth Relay 基址')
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

    # 2. 改品牌名 + 云端配置
    name = args.name.strip() or DEFAULT_NAME
    changed = 0
    for rel in LAYOUT.values():
        path = target / rel
        if path.suffix.lower() not in TEXT_EXT:
            continue
        text = path.read_text(encoding='utf-8')
        new = text
        if name != DEFAULT_NAME:
            new = new.replace(DEFAULT_NAME, name)
        if path.name == 'config.js':
            new = new.replace('__RESOURCE_ID__', args.resource_id)
            new = new.replace('__ENDPOINT__', args.endpoint.rstrip('/'))
            new = new.replace('__PUBLISHABLE_KEY__', args.publishable_key)
            new = new.replace('__OAUTH_RELAY__', args.oauth_relay.rstrip('/'))
        if new != text:
            path.write_text(new, encoding='utf-8')
            changed += 1

    config = (target / 'config.js').read_text(encoding='utf-8')
    pending = '__ENDPOINT__' in config or '__PUBLISHABLE_KEY__' in config

    print(f'已初始化：{target}')
    print(f'已铺文件：{len(LAYOUT)} 个，改写内容 {changed} 个')
    print('下一步：')
    print('  1. 按 references/schema.md 建四表（todos/settings/groups/group_members）+ 4 个函数 + GRANT + RLS 策略，并做个人/小组往返验证')
    if pending:
        print('  2. config.js 仍是占位符，需传 --endpoint / --resource-id / --publishable-key')
    else:
        print('  2. config.js 已写入云端配置')
    print('  3. HERO 默认用内置 SVG 纸感场景；如需自定义背景，在设置里选预设 / 上传图片（或 ImageGen 出图）')
    print('  4. python3 -m http.server <port> --bind 127.0.0.1（后台常驻）做浏览器验证')
    print('  5. workbuddy_sites_deploy 发布（复用 applicationId），.genie 写入 entryHtml: index.html')
    print('  6. 按 references/automation.md 创建每日定时行程助手')


if __name__ == '__main__':
    main()
