#!/usr/bin/env python3
"""
修复 explicit any 类型
将常见的 any 替换为更具体的类型
"""

import re
import subprocess

def get_lint_errors():
    """获取所有 lint 错误"""
    result = subprocess.run(
        ['npm', 'run', 'lint'],
        capture_output=True,
        text=True,
        cwd='/Users/wangdong/Desktop/项目管理 new/project-manager'
    )
    return result.stdout + result.stderr

def parse_explicit_any(lint_output):
    """解析 explicit any 错误"""
    any_errors = {}

    lines = lint_output.split('\n')
    current_file = None

    for line in lines:
        if line.startswith('/'):
            current_file = line.strip()
        elif '@typescript-eslint/no-explicit-any' in line:
            if current_file:
                match = re.search(r"(\d+):(\d+)", line)
                if match:
                    line_num = int(match.group(1))
                    if current_file not in any_errors:
                        any_errors[current_file] = []
                    any_errors[current_file].append(line_num)

    return any_errors

def fix_explicit_any(file_path, line_num):
    """修复 explicit any"""
    try:
        with open(file_path, 'r', encoding='utf-8') as f:
            lines = f.readlines()

        if line_num > len(lines):
            return False, None

        target_line = lines[line_num - 1]
        original_line = target_line
        modified = False
        fix_type = None

        # 模式1: useState<any[]> → useState<Record<string, unknown>[]>
        if re.search(r'useState<any\[\]>', target_line):
            target_line = re.sub(r'useState<any\[\]>', 'useState<Record<string, unknown>[]>', target_line)
            modified = True
            fix_type = 'useState<any[]>'

        # 模式2: as any → as unknown (更安全)
        elif re.search(r'\s+as\s+any(?![a-zA-Z])', target_line):
            target_line = re.sub(r'(\s+as\s+)any(?![a-zA-Z])', r'\1unknown', target_line)
            modified = True
            fix_type = 'as any'

        # 模式3: : any) → : unknown) (函数参数)
        elif re.search(r':\s*any\s*\)', target_line):
            target_line = re.sub(r':\s*any\s*\)', ': unknown)', target_line)
            modified = True
            fix_type = 'param: any'

        # 模式4: : any => → : unknown => (箭头函数参数)
        elif re.search(r':\s*any\s*\)\s*=>', target_line):
            target_line = re.sub(r':\s*any\s*\)\s*=>', ': unknown) =>', target_line)
            modified = True
            fix_type = 'arrow param: any'

        # 模式5: : any, → : unknown, (多个参数中的一个)
        elif re.search(r':\s*any\s*,', target_line):
            target_line = re.sub(r':\s*any\s*,', ': unknown,', target_line)
            modified = True
            fix_type = 'param: any,'

        if modified:
            lines[line_num - 1] = target_line
            with open(file_path, 'w', encoding='utf-8') as f:
                f.writelines(lines)
            return True, fix_type

        return False, None
    except Exception as e:
        print(f"Error processing {file_path}:{line_num}: {e}")
        return False, None

def main():
    print("🔍 分析 explicit any 错误...")
    lint_output = get_lint_errors()

    print("📝 解析错误位置...")
    any_errors = parse_explicit_any(lint_output)

    total_fixed = 0
    fix_stats = {}

    for file_path, line_nums in any_errors.items():
        # 按行号倒序排序,避免修改后行号变化
        line_nums.sort(reverse=True)

        file_fixed = 0
        for line_num in line_nums:
            fixed, fix_type = fix_explicit_any(file_path, line_num)
            if fixed:
                file_fixed += 1
                total_fixed += 1
                fix_stats[fix_type] = fix_stats.get(fix_type, 0) + 1

        if file_fixed > 0:
            short_path = file_path.split('project-manager/')[-1]
            print(f"✅ {short_path}: 修复 {file_fixed} 个")

    print(f"\n🎉 总计修复 {total_fixed} 个 explicit any")
    print("\n📊 修复类型统计:")
    for fix_type, count in sorted(fix_stats.items(), key=lambda x: -x[1]):
        print(f"  - {fix_type}: {count}")

    # 重新运行 lint
    print("\n🔄 重新检查...")
    result = subprocess.run(
        ['npm', 'run', 'lint'],
        capture_output=True,
        text=True,
        cwd='/Users/wangdong/Desktop/项目管理 new/project-manager'
    )

    remaining = result.stdout + result.stderr
    any_count = remaining.count('@typescript-eslint/no-explicit-any')
    total_warnings = remaining.count('warning')

    print(f"📊 剩余 explicit any: {any_count}")
    print(f"📊 总 warnings: {total_warnings}")

if __name__ == '__main__':
    main()
