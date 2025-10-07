#!/usr/bin/env python3
"""修复 unknown 类型 error 的属性访问"""

import os
import re
from pathlib import Path

def fix_unknown_error_access(content: str) -> tuple[str, int]:
    """修复 catch(error: unknown) 块中的 error.message 访问"""
    count = 0

    # Pattern: error.message (在 catch (error: unknown) 块中)
    # 替换为: (error instanceof Error ? error.message : String(error))

    # 查找 catch (error: unknown) { ... error.message ... } 模式
    catch_pattern = r'catch\s*\(\s*error:\s*unknown\s*\)\s*\{[^}]*?error\.message[^}]*?\}'

    # 这个正则太复杂，让我们用更简单的方法
    # 直接查找 { error: error.message 或类似的模式，并替换

    # Pattern 1: { error: error.message || '...' }
    pattern1 = r'\{\s*error:\s*error\.message\s*\|\|\s*([\'"][^\'"]*[\'"])\s*\}'
    replacement1 = r'{ error: (error instanceof Error ? error.message : String(error)) || \1 }'
    content, subs1 = re.subn(pattern1, replacement1, content)
    count += subs1

    # Pattern 2: { error: error.message }
    pattern2 = r'\{\s*error:\s*error\.message\s*\}'
    replacement2 = r'{ error: error instanceof Error ? error.message : String(error) }'
    content, subs2 = re.subn(pattern2, replacement2, content)
    count += subs2

    # Pattern 3: description: error.message
    pattern3 = r'description:\s*error\.message\s*([,\}])'
    replacement3 = r'description: error instanceof Error ? error.message : String(error)\1'
    content, subs3 = re.subn(pattern3, replacement3, content)
    count += subs3

    # Pattern 4: error.message || '...'
    pattern4 = r"error\.message\s*\|\|\s*(['\"][^'\"]*['\"])"
    replacement4 = r"(error instanceof Error ? error.message : String(error)) || \1"
    content, subs4 = re.subn(pattern4, replacement4, content)
    count += subs4

    return content, count

def process_file(file_path: Path) -> int:
    """处理单个文件"""
    try:
        with open(file_path, 'r', encoding='utf-8') as f:
            original = f.read()

        modified, count = fix_unknown_error_access(original)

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

            # 只处理包含 'catch (error: unknown)' 的文件
            try:
                with open(file_path, 'r', encoding='utf-8') as f:
                    content = f.read()
                    if 'catch (error: unknown)' not in content:
                        continue
            except:
                continue

            fixes = process_file(file_path)
            total_fixes += fixes

    print(f"\n🎉 总共修复: {total_fixes} 处")

if __name__ == '__main__':
    main()
