#!/usr/bin/env python3
"""
修复 _ 参数未使用问题
将 catch (_) 改为不带参数的 catch {} 或 .catch(() => ...)
"""

import re
import subprocess

def get_lint_errors():
    result = subprocess.run(
        ['npm', 'run', 'lint'],
        capture_output=True,
        text=True,
        cwd='/Users/wangdong/Desktop/项目管理 new/project-manager'
    )
    return result.stdout + result.stderr

def parse_underscore_errors(lint_output):
    """解析 _ 未使用错误"""
    underscore_errors = {}

    lines = lint_output.split('\n')
    current_file = None

    for line in lines:
        if line.startswith('/'):
            current_file = line.strip()
        elif "'_' is defined but never used" in line and '@typescript-eslint/no-unused-vars' in line:
            if current_file:
                match = re.search(r"(\d+):(\d+)", line)
                if match:
                    line_num = int(match.group(1))
                    if current_file not in underscore_errors:
                        underscore_errors[current_file] = []
                    underscore_errors[current_file].append(line_num)

    return underscore_errors

def fix_underscore(file_path, line_num):
    """修复 _ 参数"""
    try:
        with open(file_path, 'r', encoding='utf-8') as f:
            lines = f.readlines()

        if line_num > len(lines):
            return False

        target_line = lines[line_num - 1]

        # 模式1: catch (_) → catch
        # 注意: JavaScript/TypeScript 中 catch 可以不带参数
        if re.search(r'catch\s*\(\s*_\s*\)', target_line):
            lines[line_num - 1] = re.sub(r'catch\s*\(\s*_\s*\)', 'catch', target_line)

            with open(file_path, 'w', encoding='utf-8') as f:
                f.writelines(lines)
            return True

        # 模式2: .catch((_) => ...) → .catch(() => ...)
        elif re.search(r'\.catch\(\s*\(\s*_\s*\)', target_line):
            lines[line_num - 1] = re.sub(r'\.catch\(\s*\(\s*_\s*\)', '.catch(()', target_line)

            with open(file_path, 'w', encoding='utf-8') as f:
                f.writelines(lines)
            return True

        # 模式3: .catch(_error => ...) → .catch(() => ...)
        elif re.search(r'\.catch\(\s*_\w*\s*=>', target_line):
            lines[line_num - 1] = re.sub(r'\.catch\(\s*_\w*\s*=>', '.catch(() =>', target_line)

            with open(file_path, 'w', encoding='utf-8') as f:
                f.writelines(lines)
            return True

        return False
    except Exception as e:
        print(f"Error: {file_path}:{line_num} - {e}")
        return False

def main():
    print("🔍 修复 _ 参数未使用问题...")
    lint_output = get_lint_errors()

    print("📝 解析错误...")
    underscore_errors = parse_underscore_errors(lint_output)

    total_count = sum(len(v) for v in underscore_errors.values())
    print(f"📊 发现 {total_count} 个 _ 参数未使用")

    total_fixed = 0
    for file_path, line_nums in underscore_errors.items():
        line_nums.sort(reverse=True)

        file_fixed = 0
        for line_num in line_nums:
            if fix_underscore(file_path, line_num):
                file_fixed += 1
                total_fixed += 1

        if file_fixed > 0:
            short_path = file_path.split('project-manager/')[-1]
            print(f"✅ {short_path}: {file_fixed}")

    print(f"\n🎉 总计修复 {total_fixed} 个")

    # 重新检查
    print("\n🔄 重新检查...")
    result = subprocess.run(
        ['npm', 'run', 'lint'],
        capture_output=True,
        text=True,
        cwd='/Users/wangdong/Desktop/项目管理 new/project-manager'
    )

    remaining = result.stdout + result.stderr
    underscore_count = remaining.count("'_' is defined but never used")
    unused_count = remaining.count('@typescript-eslint/no-unused-vars')
    total_warnings = remaining.count('warning')

    print(f"📊 剩余:")
    print(f"  - _ 参数: {underscore_count}")
    print(f"  - no-unused-vars: {unused_count}")
    print(f"  - 总 warnings: {total_warnings}")

if __name__ == '__main__':
    main()
