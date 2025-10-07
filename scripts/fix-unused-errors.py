#!/usr/bin/env python3
"""
修复未使用的 error 参数
将 catch (error) 改为 catch (_error) 或 catch (_)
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

def parse_unused_errors(lint_output):
    """解析未使用的 error 变量"""
    unused_errors = {}

    lines = lint_output.split('\n')
    current_file = None

    for line in lines:
        if line.startswith('/'):
            current_file = line.strip()
        elif "'error' is defined but never used" in line and '@typescript-eslint/no-unused-vars' in line:
            if current_file:
                match = re.search(r"(\d+):(\d+)", line)
                if match:
                    line_num = int(match.group(1))
                    if current_file not in unused_errors:
                        unused_errors[current_file] = []
                    unused_errors[current_file].append(line_num)

    return unused_errors

def fix_unused_error(file_path, line_num):
    """修复未使用的 error 参数"""
    try:
        with open(file_path, 'r', encoding='utf-8') as f:
            lines = f.readlines()

        if line_num > len(lines):
            return False

        target_line = lines[line_num - 1]

        # 替换 catch (error) 为 catch (_)
        # 或 .catch((error) => ...) 为 .catch((_error) => ...)
        patterns = [
            (r'catch\s*\(\s*error\s*\)', 'catch (_)'),
            (r'\.catch\(\s*\(\s*error\s*\)', '.catch((_)'),
            (r'\.catch\(\s*error\s*=>', '.catch((_error) =>'),
        ]

        modified = False
        for pattern, replacement in patterns:
            if re.search(pattern, target_line):
                lines[line_num - 1] = re.sub(pattern, replacement, target_line)
                modified = True
                break

        if modified:
            with open(file_path, 'w', encoding='utf-8') as f:
                f.writelines(lines)
            return True

        return False
    except Exception as e:
        print(f"Error processing {file_path}:{line_num}: {e}")
        return False

def main():
    print("🔍 分析未使用的 error 参数...")
    lint_output = get_lint_errors()

    print("📝 解析错误位置...")
    unused_errors = parse_unused_errors(lint_output)

    total_fixed = 0
    for file_path, line_nums in unused_errors.items():
        # 按行号倒序排序,避免修改后行号变化
        line_nums.sort(reverse=True)

        file_fixed = 0
        for line_num in line_nums:
            if fix_unused_error(file_path, line_num):
                file_fixed += 1
                total_fixed += 1

        if file_fixed > 0:
            short_path = file_path.split('project-manager/')[-1]
            print(f"✅ {short_path}: 修复 {file_fixed} 个")

    print(f"\n🎉 总计修复 {total_fixed} 个未使用的 error 参数")

    # 重新运行 lint
    print("\n🔄 重新检查...")
    result = subprocess.run(
        ['npm', 'run', 'lint'],
        capture_output=True,
        text=True,
        cwd='/Users/wangdong/Desktop/项目管理 new/project-manager'
    )

    remaining = result.stdout + result.stderr
    unused_count = remaining.count("'error' is defined but never used")
    total_warnings = remaining.count('warning')

    print(f"📊 剩余未使用的 error: {unused_count}")
    print(f"📊 总 warnings: {total_warnings}")

if __name__ == '__main__':
    main()
