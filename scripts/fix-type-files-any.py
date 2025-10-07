#!/usr/bin/env python3
"""
修复类型定义文件中的 any
主要针对 types/ 目录下的文件
"""

import re
import subprocess
import os

def get_lint_errors():
    result = subprocess.run(
        ['npm', 'run', 'lint'],
        capture_output=True,
        text=True,
        cwd='/Users/wangdong/Desktop/项目管理 new/project-manager'
    )
    return result.stdout + result.stderr

def parse_any_in_types(lint_output):
    """解析 types 目录中的 any 错误"""
    any_errors = {}

    lines = lint_output.split('\n')
    current_file = None

    for line in lines:
        if line.startswith('/'):
            current_file = line.strip()
        elif '@typescript-eslint/no-explicit-any' in line:
            if current_file and '/types/' in current_file:
                match = re.search(r"(\d+):(\d+)", line)
                if match:
                    line_num = int(match.group(1))
                    if current_file not in any_errors:
                        any_errors[current_file] = []
                    any_errors[current_file].append(line_num)

    return any_errors

def fix_any_in_line(file_path, line_num):
    """修复一行中的 any"""
    try:
        with open(file_path, 'r', encoding='utf-8') as f:
            lines = f.readlines()

        if line_num > len(lines):
            return False, None

        target_line = lines[line_num - 1]
        original_line = target_line
        modified = False
        fix_type = None

        # 模式1: Record<string, any> → Record<string, unknown>
        if 'Record<string, any>' in target_line:
            target_line = target_line.replace('Record<string, any>', 'Record<string, unknown>')
            modified = True
            fix_type = 'Record<string, any>'

        # 模式2: [key: string]: any → [key: string]: unknown
        elif '[key: string]: any' in target_line:
            target_line = target_line.replace('[key: string]: any', '[key: string]: unknown')
            modified = True
            fix_type = '[key: string]: any'

        # 模式3: : any[] → : unknown[]
        elif re.search(r':\s*any\[\]', target_line):
            target_line = re.sub(r':\s*any\[\]', ': unknown[]', target_line)
            modified = True
            fix_type = ': any[]'

        # 模式4: : any; → : unknown;
        elif re.search(r':\s*any\s*;', target_line):
            target_line = re.sub(r':\s*any\s*;', ': unknown;', target_line)
            modified = True
            fix_type = ': any;'

        # 模式5: : any | → : unknown |
        elif re.search(r':\s*any\s*\|', target_line):
            target_line = re.sub(r':\s*any\s*\|', ': unknown |', target_line)
            modified = True
            fix_type = ': any |'

        if modified:
            lines[line_num - 1] = target_line
            with open(file_path, 'w', encoding='utf-8') as f:
                f.writelines(lines)
            return True, fix_type

        return False, None
    except Exception as e:
        print(f"Error: {file_path}:{line_num} - {e}")
        return False, None

def main():
    print("🔍 修复 types 目录中的 any 类型...")
    lint_output = get_lint_errors()

    print("📝 解析 types 文件中的 any...")
    any_errors = parse_any_in_types(lint_output)

    total_count = sum(len(v) for v in any_errors.values())
    print(f"📊 发现 types 目录中 {total_count} 个 any")

    total_fixed = 0
    fix_stats = {}

    for file_path, line_nums in any_errors.items():
        line_nums.sort(reverse=True)

        file_fixed = 0
        for line_num in line_nums:
            fixed, fix_type = fix_any_in_line(file_path, line_num)
            if fixed:
                file_fixed += 1
                total_fixed += 1
                fix_stats[fix_type] = fix_stats.get(fix_type, 0) + 1

        if file_fixed > 0:
            short_path = file_path.split('project-manager/')[-1]
            print(f"✅ {short_path}: {file_fixed}")

    print(f"\n🎉 总计修复 {total_fixed} 个")

    if fix_stats:
        print("\n📊 修复类型统计:")
        for fix_type, count in sorted(fix_stats.items(), key=lambda x: -x[1]):
            print(f"  - {fix_type}: {count}")

    # 重新检查
    print("\n🔄 重新检查...")
    result = subprocess.run(
        ['npm', 'run', 'lint'],
        capture_output=True,
        text=True,
        cwd='/Users/wangdong/Desktop/项目管理 new/project-manager'
    )

    remaining = result.stdout + result.stderr
    any_count = remaining.count('@typescript-eslint/no-explicit-any')
    unused_count = remaining.count('@typescript-eslint/no-unused-vars')
    total_warnings = remaining.count('warning')

    print(f"📊 剩余:")
    print(f"  - no-explicit-any: {any_count}")
    print(f"  - no-unused-vars: {unused_count}")
    print(f"  - 总 warnings: {total_warnings}")

if __name__ == '__main__':
    main()
