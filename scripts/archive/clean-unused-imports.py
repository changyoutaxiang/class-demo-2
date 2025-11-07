#!/usr/bin/env python3
"""
自动清理未使用的导入和变量
"""

import re
import subprocess
import os

def get_lint_errors():
    """获取所有 lint 错误"""
    result = subprocess.run(
        ['npm', 'run', 'lint'],
        capture_output=True,
        text=True,
        cwd='/Users/wangdong/Desktop/项目管理 new/project-manager'
    )
    return result.stdout + result.stderr

def parse_unused_vars(lint_output):
    """解析未使用的变量"""
    unused_vars = {}

    lines = lint_output.split('\n')
    current_file = None

    for line in lines:
        # 检查是否是文件路径
        if line.startswith('/'):
            current_file = line.strip()
        # 检查是否是未使用变量的警告
        elif '@typescript-eslint/no-unused-vars' in line and current_file:
            match = re.search(r"(\d+):(\d+)\s+warning\s+'([^']+)' is (defined but never used|assigned a value but never used)", line)
            if match:
                line_num = int(match.group(1))
                var_name = match.group(3)

                if current_file not in unused_vars:
                    unused_vars[current_file] = []
                unused_vars[current_file].append({
                    'line': line_num,
                    'name': var_name
                })

    return unused_vars

def remove_unused_import(file_path, var_name, line_num):
    """移除未使用的导入"""
    try:
        with open(file_path, 'r', encoding='utf-8') as f:
            lines = f.readlines()

        if line_num > len(lines):
            return False

        target_line = lines[line_num - 1]

        # 情况1: 单独一行的导入 (import { X } from 'y')
        if re.search(r"import\s+\{\s*" + re.escape(var_name) + r"\s*\}\s+from", target_line):
            lines[line_num - 1] = ''

        # 情况2: 多个导入中的一个
        elif re.search(r"\{[^}]*" + re.escape(var_name) + r"[^}]*\}", target_line):
            # 移除该变量
            new_line = re.sub(r',?\s*' + re.escape(var_name) + r'\s*,?', '', target_line)
            # 清理多余的逗号
            new_line = re.sub(r',\s*,', ',', new_line)
            new_line = re.sub(r'\{\s*,', '{', new_line)
            new_line = re.sub(r',\s*\}', '}', new_line)
            # 如果导入为空,删除整行
            if re.match(r'import\s*\{\s*\}\s*from', new_line):
                lines[line_num - 1] = ''
            else:
                lines[line_num - 1] = new_line

        # 情况3: 未使用的变量赋值
        elif '=' in target_line and var_name in target_line:
            # 如果是 const { x, y } = ... 的形式,需要移除该变量
            if re.search(r"const\s+\{[^}]*" + re.escape(var_name) + r"[^}]*\}\s*=", target_line):
                new_line = re.sub(r',?\s*' + re.escape(var_name) + r'\s*,?', '', target_line)
                new_line = re.sub(r',\s*,', ',', new_line)
                new_line = re.sub(r'\{\s*,', '{', new_line)
                new_line = re.sub(r',\s*\}', '}', new_line)
                # 如果解构为空,删除整行
                if re.match(r'\s*const\s*\{\s*\}\s*=', new_line):
                    lines[line_num - 1] = ''
                else:
                    lines[line_num - 1] = new_line

        with open(file_path, 'w', encoding='utf-8') as f:
            f.writelines(lines)

        return True
    except Exception as e:
        print(f"Error processing {file_path}:{line_num} ({var_name}): {e}")
        return False

def main():
    print("🔍 分析 lint 错误...")
    lint_output = get_lint_errors()

    print("📝 解析未使用的变量...")
    unused_vars = parse_unused_vars(lint_output)

    total_removed = 0
    for file_path, vars_list in unused_vars.items():
        # 按行号倒序排序,避免修改后行号变化
        vars_list.sort(key=lambda x: x['line'], reverse=True)

        file_removed = 0
        for var_info in vars_list:
            if remove_unused_import(file_path, var_info['name'], var_info['line']):
                file_removed += 1
                total_removed += 1

        if file_removed > 0:
            print(f"✅ {file_path}: 移除 {file_removed} 个未使用的变量")

    print(f"\n🎉 总计移除 {total_removed} 个未使用的变量/导入")

    # 重新运行 lint 检查
    print("\n🔄 重新检查...")
    result = subprocess.run(
        ['npm', 'run', 'lint'],
        capture_output=True,
        text=True,
        cwd='/Users/wangdong/Desktop/项目管理 new/project-manager'
    )

    # 统计剩余错误
    remaining = result.stdout + result.stderr
    unused_count = remaining.count('@typescript-eslint/no-unused-vars')
    print(f"📊 剩余 no-unused-vars: {unused_count}")

if __name__ == '__main__':
    main()
