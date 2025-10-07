#!/usr/bin/env python3
"""修复错误的 Error 类型转换"""

import os
import re
from pathlib import Path

def fix_error_casting(content: str) -> tuple[str, int]:
    """修复 (error as Error).error.message 模式"""
    count = 0

    # Pattern: (error as Error).error.message -> error.message
    pattern1 = r'\(error as Error\)\.error\.message'
    matches = list(re.finditer(pattern1, content))
    for match in reversed(matches):
        content = content[:match.start()] + 'error.message' + content[match.end():]
        count += 1

    # Pattern: (error as Error)?.message (这是正确的，不需要修复)
    # 但如果是从 error.error 转换来的，需要还原

    return content, count

def process_file(file_path: Path) -> int:
    """处理单个文件"""
    try:
        with open(file_path, 'r', encoding='utf-8') as f:
            original = f.read()

        modified, count = fix_error_casting(original)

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
