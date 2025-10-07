#!/usr/bin/env python3
"""将某些上下文中的 unknown 替换为 any (临时解决方案)"""

import os
import re
from pathlib import Path

def fix_unknown_to_any(content: str) -> tuple[str, int]:
    """将箭头函数参数中的 unknown 替换为 any"""
    count = 0

    # Pattern: (变量: unknown) => 表达式
    # 这些通常出现在 filter, map, reduce 等函数中
    patterns = [
        (r'\(([a-z]+): unknown\) =>', r'(\1: any) =>'),
        (r'\.filter\(\s*\(([a-z]+): unknown\)', r'.filter((\1: any)'),
        (r'\.map\(\s*\(([a-z]+): unknown\)', r'.map((\1: any)'),
        (r'\.reduce\(\s*\([a-z]+:\s*[a-z]+,\s*([a-z]+): unknown\)', r'.reduce(\1: any)'),
        (r'\.sort\(\s*\(([a-z]+): unknown,\s*([a-z]+): unknown\)', r'.sort((\1: any, \2: any)'),
    ]

    for pattern, replacement in patterns:
        new_content, subs = re.subn(pattern, replacement, content)
        if subs > 0:
            content = new_content
            count += subs

    return content, count

def process_file(file_path: Path) -> int:
    """处理单个文件"""
    try:
        with open(file_path, 'r', encoding='utf-8') as f:
            original = f.read()

        modified, count = fix_unknown_to_any(original)

        if count > 0:
            with open(file_path, 'w', encoding='utf-8') as f:
                f.write(modified)
            print(f"✅ {file_path}: {count} 处修复")
            return count

        return 0
    except Exception as e:
        print(f"❌ {file_path}: {e}")
        return 0

def main():
    """主函数"""
    base_dir = Path(__file__).parent.parent

    # TypeScript 文件扩展名
    extensions = ['.ts', '.tsx']

    # 排除的目录
    exclude_dirs = {'node_modules', '.next', 'dist', 'build', '.git'}

    total_fixes = 0

    # 遍历所有 TypeScript 文件
    for ext in extensions:
        for file_path in base_dir.rglob(f'*{ext}'):
            # 跳过排除的目录
            if any(excluded in file_path.parts for excluded in exclude_dirs):
                continue

            fixes = process_file(file_path)
            total_fixes += fixes

    print(f"\n🎉 总共修复: {total_fixes} 处")

if __name__ == '__main__':
    main()
