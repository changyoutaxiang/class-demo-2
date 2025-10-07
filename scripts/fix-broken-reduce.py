#!/usr/bin/env python3
"""修复被破坏的 reduce 函数"""

import os
import re
from pathlib import Path

def fix_broken_reduce(content: str) -> tuple[str, int]:
    """修复 .reduce(变量: any) => 模式"""
    count = 0

    # Pattern: .reduce(变量: any) => 表达式
    # 应该是: .reduce((sum: 类型, 变量: any) => 表达式

    # 查找所有被破坏的 reduce 模式
    patterns = [
        # .reduce(entry: any) => sum + ...
        (r'\.reduce\((\w+): any\)\s*=>\s*\n\s*sum\s*\+', r'.reduce((sum: number, \1: any) =>\n      sum +'),

        # .reduce(entry: any) => 其他变量 + ...
        (r'\.reduce\((\w+): any\)\s*=>\s*\n\s*(\w+)\s*\+', r'.reduce((\2: number, \1: any) =>\n      \2 +'),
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

        modified, count = fix_broken_reduce(original)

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
