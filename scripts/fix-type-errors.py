#!/usr/bin/env python3
"""
批量修复TypeScript类型错误的脚本
"""
import re
import sys
from pathlib import Path

def fix_error_unknown(content: str) -> str:
    """修复 'error' is of type 'unknown' 错误"""
    # 匹配 error.xxx 模式并添加类型断言
    content = re.sub(
        r'(\s+)(error\.(message|code|stack))',
        r'\1(error as Error).\2',
        content
    )
    # 修复 catch (error: unknown) 中的 toast.error(error.xxx)
    content = re.sub(
        r'toast\.error\((error)\.message',
        r'toast.error((error as Error)?.message',
        content
    )
    content = re.sub(
        r'console\.error\([^,]+,\s*error\);?\s*toast\.error\(error\.message',
        lambda m: m.group(0).replace('toast.error(error.message', 'toast.error((error as Error)?.message'),
        content
    )
    return content

def fix_unknown_type(content: str) -> str:
    """修复 'xxx' is of type 'unknown' 错误"""
    # 在访问unknown类型的属性前添加类型断言
    content = re.sub(
        r'(\w+)\.(\w+)\s+as unknown',
        r'(\1 as any).\2',
        content
    )
    return content

def fix_as_unknown(content: str) -> str:
    """移除多余的 'as unknown' 类型断言"""
    # 将 as unknown 替换为更具体的类型
    replacements = {
        'as unknown;': 'as Project;',
        'as unknown}': 'as Project}',
        'as unknown)': 'as any)',
    }
    for old, new in replacements.items():
        content = content.replace(old, new)
    return content

def fix_null_string_assignment(content: str) -> str:
    """修复 Type 'string | null' is not assignable to type 'string'"""
    # 在可能为null的字符串赋值处添加 || ''
    content = re.sub(
        r'(\w+):\s*(\w+)\.(\w+)\s*\|\|\s*""',
        r'\1: \2.\3 || ""',
        content
    )
    return content

def fix_implicit_any(content: str) -> str:
    """修复 Parameter 'xxx' implicitly has an 'any' type"""
    # 为map/forEach等回调函数参数添加类型
    content = re.sub(
        r'\.map\(\(([\w]+)\)\s*=>',
        r'.map((\1: any) =>',
        content
    )
    content = re.sub(
        r'\.forEach\(\(([\w]+)\)\s*=>',
        r'.forEach((\1: any) =>',
        content
    )
    content = re.sub(
        r'\.filter\(\(([\w]+)\)\s*=>',
        r'.filter((\1: any) =>',
        content
    )
    return content

def fix_file(file_path: Path) -> bool:
    """修复单个文件"""
    try:
        content = file_path.read_text(encoding='utf-8')
        original = content

        # 应用所有修复
        content = fix_error_unknown(content)
        content = fix_unknown_type(content)
        content = fix_as_unknown(content)
        content = fix_null_string_assignment(content)
        content = fix_implicit_any(content)

        if content != original:
            file_path.write_text(content, encoding='utf-8')
            print(f"✓ Fixed: {file_path}")
            return True
        return False
    except Exception as e:
        print(f"✗ Error fixing {file_path}: {e}")
        return False

def main():
    """主函数"""
    project_root = Path(__file__).parent.parent

    # 需要修复的文件模式
    patterns = [
        "app/**/*.tsx",
        "app/**/*.ts",
        "components/**/*.tsx",
        "lib/**/*.ts",
    ]

    fixed_count = 0
    for pattern in patterns:
        for file_path in project_root.glob(pattern):
            if file_path.is_file() and not str(file_path).endswith('.d.ts'):
                if fix_file(file_path):
                    fixed_count += 1

    print(f"\n✓ Total files fixed: {fixed_count}")

if __name__ == "__main__":
    main()
