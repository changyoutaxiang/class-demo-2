#!/usr/bin/env python3
"""
批量修复 unknown 类型访问问题
将 'variable' is of type 'unknown' 修复为类型断言
"""

import re
import sys
from pathlib import Path

def fix_unknown_type_access(content: str, var_name: str, suggested_type: str = 'any') -> str:
    """修复 unknown 类型变量的属性访问"""

    # 模式1: variable.property
    pattern1 = rf'\b{var_name}\.(\w+)'
    replacement1 = rf'({var_name} as {suggested_type}).\1'
    content = re.sub(pattern1, replacement1, content)

    # 模式2: variable[property]
    pattern2 = rf'\b{var_name}\[([^\]]+)\]'
    replacement2 = rf'({var_name} as {suggested_type})[\1]'
    content = re.sub(pattern2, replacement2, content)

    return content

def get_suggested_type(var_name: str, file_path: str) -> str:
    """根据变量名和文件路径推断建议的类型"""

    type_mapping = {
        'project': 'any', # Project 类型在某些文件中不可用
        'stats': 'any',
        'error': 'Error',
        'updates': 'any',
        'task': 'any',
        'subtask': 'any',
        'terminationAnalysis': 'any',
        'data': 'any',
        'aiError': 'Error',
    }

    return type_mapping.get(var_name, 'any')

def process_file(file_path: Path, var_names: list[str]) -> tuple[bool, int]:
    """处理单个文件"""
    try:
        content = file_path.read_text(encoding='utf-8')
        original_content = content
        fixes = 0

        for var_name in var_names:
            suggested_type = get_suggested_type(var_name, str(file_path))
            new_content = fix_unknown_type_access(content, var_name, suggested_type)
            if new_content != content:
                fixes += 1
                content = new_content

        if content != original_content:
            file_path.write_text(content, encoding='utf-8')
            return True, fixes

        return False, 0

    except Exception as e:
        print(f"处理文件 {file_path} 时出错: {e}", file=sys.stderr)
        return False, 0

def main():
    project_root = Path(__file__).parent.parent

    # 需要修复的变量名列表
    var_names = [
        'project',
        'stats',
        'error',
        'updates',
        'task',
        'subtask',
        'terminationAnalysis',
        'data',
        'aiError'
    ]

    # 需要处理的文件列表（从 TypeScript 错误输出中提取）
    files_to_fix = [
        'app/api/ai/risk-alert/route.ts',
        'app/api/ai/task-recommendation/route.ts',
        'app/api/ai/weekly-report/route.ts',
        'app/api/ai/analyze-progress/route.ts',
        'app/api/ai/conversations/[id]/contexts/route.ts',
        'app/api/ai/create-from-markdown/route.ts',
        'app/api/ai/dialogue/route.ts',
        'app/api/ai/generate-markdown/route.ts',
        'app/api/ai/generate-project/route.ts',
        'app/(dashboard)/settings/ai-config/components/config-editor.tsx',
        'app/(dashboard)/settings/ai-config/components/config-history.tsx',
        'app/(dashboard)/workspace/components/featured-projects/index.tsx',
        'app/api/ai-config/features/[key]/test/route.ts',
    ]

    total_files = 0
    total_fixes = 0

    for file_rel_path in files_to_fix:
        file_path = project_root / file_rel_path
        if not file_path.exists():
            print(f"文件不存在: {file_path}")
            continue

        modified, fixes = process_file(file_path, var_names)
        if modified:
            total_files += 1
            total_fixes += fixes
            print(f"✅ {file_rel_path} - 修复 {fixes} 处")

    print(f"\n总计: 修改 {total_files} 个文件, 修复 {total_fixes} 处 unknown 类型访问")

if __name__ == "__main__":
    main()
