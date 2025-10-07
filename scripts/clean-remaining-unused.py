#!/usr/bin/env python3
"""
清理剩余的未使用变量 - Day 10 优化
处理特殊场景:
1. 未使用的 UI 组件导入
2. 变量赋值但未使用 (改为 _variableName)
3. 函数参数未使用 (改为 _)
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

def parse_unused_vars_advanced(lint_output):
    """高级解析 - 区分不同类型的未使用变量"""
    unused_imports = {}  # 未使用的导入
    unused_assignments = {}  # 变量赋值未使用
    unused_params = {}  # 函数参数未使用

    lines = lint_output.split('\n')
    current_file = None

    for line in lines:
        if line.startswith('/'):
            current_file = line.strip()
        elif '@typescript-eslint/no-unused-vars' in line and current_file:
            match = re.search(r"(\d+):(\d+)\s+warning\s+'([^']+)' (.+)", line)
            if match:
                line_num = int(match.group(1))
                var_name = match.group(3)
                description = match.group(4)

                # 判断类型
                if 'is defined but never used' in description:
                    # 可能是导入或变量定义
                    if current_file not in unused_imports:
                        unused_imports[current_file] = []
                    unused_imports[current_file].append({
                        'line': line_num,
                        'name': var_name
                    })
                elif 'is assigned a value but never used' in description:
                    # 变量赋值未使用
                    if current_file not in unused_assignments:
                        unused_assignments[current_file] = []
                    unused_assignments[current_file].append({
                        'line': line_num,
                        'name': var_name
                    })

    return unused_imports, unused_assignments

def remove_unused_import_advanced(file_path, var_name, line_num):
    """高级导入移除 - 处理更多边缘情况"""
    try:
        with open(file_path, 'r', encoding='utf-8') as f:
            lines = f.readlines()

        if line_num > len(lines):
            return False

        target_line = lines[line_num - 1]
        modified = False

        # 检查是否是从 UI 组件库导入
        ui_components = ['DropdownMenu', 'DropdownMenuContent', 'DropdownMenuItem',
                        'DropdownMenuTrigger', 'Dialog', 'DialogContent', 'Badge',
                        'Card', 'CardContent', 'CardHeader', 'Avatar', 'AvatarImage']

        # Icons from lucide-react
        icon_pattern = r'^[A-Z][a-zA-Z]+$'  # CamelCase starting with uppercase

        if var_name in ui_components or re.match(icon_pattern, var_name):
            # 这是 UI 组件或图标,可以安全移除

            # 情况1: 单独导入
            if re.search(r'import\s+\{\s*' + re.escape(var_name) + r'\s*\}\s+from', target_line):
                lines[line_num - 1] = ''
                modified = True

            # 情况2: 多个导入中的一个
            elif re.search(r'\{[^}]*' + re.escape(var_name) + r'[^}]*\}', target_line):
                new_line = re.sub(r',?\s*' + re.escape(var_name) + r'\s*,?', '', target_line)
                # 清理多余逗号
                new_line = re.sub(r',\s*,', ',', new_line)
                new_line = re.sub(r'\{\s*,', '{', new_line)
                new_line = re.sub(r',\s*\}', '}', new_line)

                # 如果导入为空,删除整行
                if re.match(r'\s*import\s*\{\s*\}\s*from', new_line):
                    lines[line_num - 1] = ''
                else:
                    lines[line_num - 1] = new_line
                modified = True

        if modified:
            with open(file_path, 'w', encoding='utf-8') as f:
                f.writelines(lines)
            return True

        return False
    except Exception as e:
        print(f"Error: {file_path}:{line_num} - {e}")
        return False

def fix_unused_assignment(file_path, var_name, line_num):
    """修复变量赋值未使用 - 添加 _ 前缀或删除"""
    try:
        with open(file_path, 'r', encoding='utf-8') as f:
            lines = f.readlines()

        if line_num > len(lines):
            return False, None

        target_line = lines[line_num - 1]
        original_line = target_line
        modified = False
        fix_type = None

        # 模式1: const router = useRouter() 但未使用
        # 解决方案: 删除整行或改为 const _router = useRouter()
        if re.search(r'const\s+' + re.escape(var_name) + r'\s*=', target_line):
            # 如果是简单的赋值,可以删除
            if 'useRouter' in target_line or 'useSearchParams' in target_line:
                # 这些 hooks 如果不用可以删除
                lines[line_num - 1] = ''
                modified = True
                fix_type = 'delete hook call'
            else:
                # 其他情况,添加 _ 前缀
                new_line = re.sub(r'const\s+' + re.escape(var_name) + r'\s*=',
                                 f'const _{var_name} =', target_line)
                lines[line_num - 1] = new_line
                modified = True
                fix_type = 'add _ prefix'

        # 模式2: const { user } = useAuth() 但 user 未使用
        elif re.search(r'const\s*\{[^}]*' + re.escape(var_name) + r'[^}]*\}\s*=', target_line):
            # 移除该变量
            new_line = re.sub(r',?\s*' + re.escape(var_name) + r'\s*,?', '', target_line)
            new_line = re.sub(r',\s*,', ',', new_line)
            new_line = re.sub(r'\{\s*,', '{', new_line)
            new_line = re.sub(r',\s*\}', '}', new_line)

            # 如果解构为空,删除整行
            if re.match(r'\s*const\s*\{\s*\}\s*=', new_line):
                lines[line_num - 1] = ''
                modified = True
                fix_type = 'delete empty destructure'
            else:
                lines[line_num - 1] = new_line
                modified = True
                fix_type = 'remove from destructure'

        if modified:
            with open(file_path, 'w', encoding='utf-8') as f:
                f.writelines(lines)
            return True, fix_type

        return False, None
    except Exception as e:
        print(f"Error: {file_path}:{line_num} - {e}")
        return False, None

def main():
    print("🔍 Day 10: 高级清理剩余未使用变量...")
    lint_output = get_lint_errors()

    print("📝 解析错误...")
    unused_imports, unused_assignments = parse_unused_vars_advanced(lint_output)

    # 统计
    import_count = sum(len(v) for v in unused_imports.values())
    assignment_count = sum(len(v) for v in unused_assignments.values())

    print(f"📊 发现:")
    print(f"  - 未使用的导入: {import_count}")
    print(f"  - 未使用的赋值: {assignment_count}")

    total_fixed = 0
    import_fixed = 0
    assignment_fixed = 0
    fix_stats = {}

    # 处理未使用的导入
    print("\n🔧 清理未使用的导入...")
    for file_path, items in unused_imports.items():
        items.sort(key=lambda x: x['line'], reverse=True)
        file_fixed = 0

        for item in items:
            if remove_unused_import_advanced(file_path, item['name'], item['line']):
                file_fixed += 1
                import_fixed += 1
                total_fixed += 1

        if file_fixed > 0:
            short_path = file_path.split('project-manager/')[-1]
            print(f"  ✅ {short_path}: {file_fixed}")

    # 处理未使用的赋值
    print("\n🔧 修复未使用的赋值...")
    for file_path, items in unused_assignments.items():
        items.sort(key=lambda x: x['line'], reverse=True)
        file_fixed = 0

        for item in items:
            fixed, fix_type = fix_unused_assignment(file_path, item['name'], item['line'])
            if fixed:
                file_fixed += 1
                assignment_fixed += 1
                total_fixed += 1
                fix_stats[fix_type] = fix_stats.get(fix_type, 0) + 1

        if file_fixed > 0:
            short_path = file_path.split('project-manager/')[-1]
            print(f"  ✅ {short_path}: {file_fixed}")

    print(f"\n🎉 总计修复 {total_fixed} 个")
    print(f"  - 导入清理: {import_fixed}")
    print(f"  - 赋值修复: {assignment_fixed}")

    if fix_stats:
        print("\n📊 赋值修复类型:")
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
    unused_count = remaining.count('@typescript-eslint/no-unused-vars')
    any_count = remaining.count('@typescript-eslint/no-explicit-any')
    total_warnings = remaining.count('warning')

    print(f"📊 剩余:")
    print(f"  - no-unused-vars: {unused_count}")
    print(f"  - no-explicit-any: {any_count}")
    print(f"  - 总 warnings: {total_warnings}")

if __name__ == '__main__':
    main()
