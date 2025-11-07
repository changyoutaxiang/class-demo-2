#!/usr/bin/env python3
"""
专门清理未使用的 UI 组件和图标导入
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

def parse_unused_imports(lint_output):
    """解析未使用的导入"""
    unused_imports = {}

    lines = lint_output.split('\n')
    current_file = None

    for line in lines:
        if line.startswith('/'):
            current_file = line.strip()
        elif "is defined but never used" in line and '@typescript-eslint/no-unused-vars' in line:
            if current_file:
                match = re.search(r"(\d+):(\d+)\s+warning\s+'([^']+)'", line)
                if match:
                    line_num = int(match.group(1))
                    var_name = match.group(3)

                    if current_file not in unused_imports:
                        unused_imports[current_file] = []
                    unused_imports[current_file].append({
                        'line': line_num,
                        'name': var_name
                    })

    return unused_imports

def is_removable_import(var_name):
    """判断是否可以安全移除的导入"""
    # UI 组件库
    ui_components = [
        'DropdownMenu', 'DropdownMenuContent', 'DropdownMenuItem', 'DropdownMenuTrigger',
        'DropdownMenuSeparator', 'DropdownMenuLabel', 'DropdownMenuGroup',
        'Dialog', 'DialogContent', 'DialogHeader', 'DialogTitle', 'DialogTrigger',
        'DialogFooter', 'DialogDescription',
        'Badge', 'Card', 'CardContent', 'CardHeader', 'CardTitle', 'CardDescription',
        'Avatar', 'AvatarImage', 'AvatarFallback',
        'Select', 'SelectContent', 'SelectItem', 'SelectTrigger', 'SelectValue',
        'Sheet', 'SheetContent', 'SheetHeader', 'SheetTitle', 'SheetTrigger',
        'Popover', 'PopoverContent', 'PopoverTrigger',
        'Tooltip', 'TooltipContent', 'TooltipProvider', 'TooltipTrigger',
        'Alert', 'AlertTitle', 'AlertDescription',
        'Progress', 'Skeleton', 'Separator', 'ScrollArea',
    ]

    # 常见的 Next.js hooks (如果未使用可以删除)
    next_hooks = ['useRouter', 'useSearchParams', 'usePathname', 'useParams']

    # 常见的未使用但可删除的工具函数
    utils = ['cn', 'formatDate', 'formatCurrency']

    # Lucide icons (CamelCase starting with uppercase, 通常是图标)
    # 如果是大写字母开头的 CamelCase,很可能是 Icon
    is_icon = re.match(r'^[A-Z][a-zA-Z]+$', var_name) and var_name not in ui_components

    return var_name in ui_components or var_name in next_hooks or var_name in utils or is_icon

def remove_import(file_path, var_name, line_num):
    """移除导入"""
    try:
        with open(file_path, 'r', encoding='utf-8') as f:
            lines = f.readlines()

        if line_num > len(lines):
            return False

        target_line = lines[line_num - 1]

        # 情况1: 单独导入 - import { X } from 'y'
        if re.search(r'import\s+\{\s*' + re.escape(var_name) + r'\s*\}\s+from', target_line):
            lines[line_num - 1] = ''

        # 情况2: 多个导入中的一个
        elif re.search(r'\{[^}]*' + re.escape(var_name) + r'[^}]*\}', target_line):
            new_line = re.sub(r',?\s*' + re.escape(var_name) + r'\s*,?', '', target_line)
            # 清理多余的逗号和空格
            new_line = re.sub(r',\s*,', ',', new_line)
            new_line = re.sub(r'\{\s*,\s*', '{ ', new_line)
            new_line = re.sub(r',\s*\}', ' }', new_line)
            new_line = re.sub(r'\{\s+\}', '{}', new_line)

            # 如果导入为空,删除整行
            if re.match(r'\s*import\s*\{\s*\}\s*from', new_line) or '{}' in new_line:
                lines[line_num - 1] = ''
            else:
                lines[line_num - 1] = new_line

        else:
            return False

        with open(file_path, 'w', encoding='utf-8') as f:
            f.writelines(lines)

        return True
    except Exception as e:
        print(f"Error: {file_path}:{line_num} - {e}")
        return False

def main():
    print("🔍 清理未使用的 UI 组件和图标导入...")
    lint_output = get_lint_errors()

    print("📝 解析未使用的导入...")
    unused_imports = parse_unused_imports(lint_output)

    total_count = sum(len(v) for v in unused_imports.values())
    print(f"📊 发现 {total_count} 个未使用的导入")

    # 过滤可移除的
    removable_count = 0
    for file_path, items in unused_imports.items():
        removable_in_file = [item for item in items if is_removable_import(item['name'])]
        removable_count += len(removable_in_file)

    print(f"📊 其中可安全移除: {removable_count}")

    total_fixed = 0
    skipped = 0

    for file_path, items in unused_imports.items():
        # 按行号倒序排序
        items.sort(key=lambda x: x['line'], reverse=True)

        file_fixed = 0
        file_skipped = 0

        for item in items:
            if is_removable_import(item['name']):
                if remove_import(file_path, item['name'], item['line']):
                    file_fixed += 1
                    total_fixed += 1
            else:
                file_skipped += 1
                skipped += 1

        if file_fixed > 0:
            short_path = file_path.split('project-manager/')[-1]
            print(f"✅ {short_path}: 移除 {file_fixed}, 跳过 {file_skipped}")

    print(f"\n🎉 总计:")
    print(f"  - 移除: {total_fixed}")
    print(f"  - 跳过 (需手动检查): {skipped}")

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
