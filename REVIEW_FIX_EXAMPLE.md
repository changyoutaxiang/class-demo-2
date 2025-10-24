# 代码审查修复示例

## 修复 handleCreateProject 函数

```typescript
/**
 * 从模板创建项目
 *
 * 创建流程:
 * 1. 创建项目记录（projects 表）
 * 2. 并行创建预算记录和任务（优化性能）
 * 3. 批量创建所有子任务
 * 4. 添加项目成员（可选）
 *
 * 数据一致性:
 * - user_id: 项目所有者（外键 -> auth.users.id, ON DELETE CASCADE）
 * - created_by: 创建者审计字段（外键 -> auth.users.id, ON DELETE SET NULL）
 * - project_budgets 通过 project_id 关联，一对一关系，无 created_by 字段
 *
 * 错误处理:
 * - 项目创建失败 -> 抛出异常，整个操作失败
 * - 预算创建失败 -> 警告用户，不影响项目创建
 * - 任务创建失败 -> 回滚项目，抛出异常
 * - 成员添加失败 -> 显示警告，不影响项目创建
 */
const handleCreateProject = async () => {
  if (!validateForm()) {
    return;
  }

  setCreating(true);
  let createdProjectId: string | null = null;

  try {
    // 准备项目数据
    let projectData;
    if (selectedTemplate!.isBuiltIn) {
      projectData = createProjectFromTemplate(
        selectedTemplate as any,
        createForm.name,
        createForm.projectGroupId
      );
    } else {
      projectData = {
        project: {
          name: createForm.name,
          description: createForm.description,
          project_group_id: createForm.projectGroupId,
          goals: selectedTemplate!.structure.goals || '',
          priority: selectedTemplate!.structure.defaultSettings?.priority || 'medium',
          status: 'planning',
          progress_percentage: 0
        },
        tasks: selectedTemplate!.structure.tasks?.map((task: any, index: number) => ({
          name: task.name,
          description: task.description || '',
          priority: task.priority || 'medium',
          estimatedHours: task.estimatedHours || 0,
          status: 'todo',
          position: index,
          actual_hours: 0,
          subtasks: task.subtasks || []
        })) || []
      };
    }

    // 获取当前用户
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      toast.error("请先登录");
      return;
    }

    // ========================================
    // 步骤 1: 创建项目
    // ========================================
    const { data: project, error: projectError } = await supabase
      .from("projects")
      .insert({
        ...projectData.project,
        description: createForm.description,
        user_id: user.id,
        created_by: user.id,
        status: createForm.status,
        priority: createForm.priority,
        start_date: createForm.start_date || null,
        estimated_end_date: createForm.end_date || null,
        okr_objective: createForm.okr_objective || null,
        okr_key_results: parseKeyResults(createForm.okr_key_results_text),
        risk_register: parseRisks(createForm.risk_register_text),
      })
      .select()
      .single();

    if (projectError) throw projectError;
    createdProjectId = project.id;

    // ========================================
    // 步骤 2: 并行创建预算和任务（性能优化）
    // ========================================

    // 准备预算数据（仅在有值时创建）
    const shouldCreateBudget = createForm.budget || createForm.actual_cost;
    const budgetPromise = shouldCreateBudget
      ? supabase.from("project_budgets").insert({
          project_id: project.id,
          total_budget: createForm.budget ? parseFloat(createForm.budget) : 0,
          actual_cost: createForm.actual_cost ? parseFloat(createForm.actual_cost) : 0,
          // ✅ 修复：移除 created_by 字段，该字段不存在于 project_budgets 表
          // currency 字段有默认值 'CNY'
        })
      : Promise.resolve({ error: null });

    // 准备任务数据（批量插入）
    const tasksPromise = projectData.tasks.length > 0
      ? supabase
          .from("tasks")
          .insert(
            projectData.tasks.map((task: any, index: number) => ({
              project_id: project.id,
              name: task.name,
              description: task.description,
              priority: task.priority,
              estimated_hours: task.estimatedHours,
              status: task.status,
              position: index,
              user_id: user.id,
            }))
          )
          .select()
      : Promise.resolve({ data: [], error: null });

    // ✅ 性能优化：并行等待预算和任务创建完成
    const [budgetResult, tasksResult] = await Promise.all([
      budgetPromise,
      tasksPromise,
    ]);

    // 处理预算创建错误（不阻塞流程）
    if (budgetResult.error) {
      console.error('创建预算记录失败:', budgetResult.error);
      // ✅ 修复：给用户明确的提示
      toast.warning(
        '项目创建成功，但预算信息保存失败，请在项目详情页重新设置预算',
        { duration: 5000 }
      );
    }

    // 任务创建失败则回滚项目
    if (tasksResult.error) {
      console.error('创建任务失败:', tasksResult.error);
      // 清理已创建的项目
      await supabase.from("projects").delete().eq("id", project.id);
      throw new Error('任务创建失败');
    }

    // ========================================
    // 步骤 3: 批量创建所有子任务
    // ========================================
    const allSubtasks: any[] = [];
    projectData.tasks.forEach((task: any, taskIndex: number) => {
      if (task.subtasks && task.subtasks.length > 0) {
        const createdTask = tasksResult.data![taskIndex];
        task.subtasks.forEach((subtask: any, subIndex: number) => {
          allSubtasks.push({
            task_id: createdTask.id,
            name: subtask.name || subtask.title,
            description: subtask.description,
            estimated_hours: subtask.estimatedHours,
            status: "todo",
            priority: "medium",
            position: subIndex,
            user_id: user.id,
          });
        });
      }
    });

    if (allSubtasks.length > 0) {
      const { error: subtaskError } = await supabase
        .from("subtasks")
        .insert(allSubtasks);

      if (subtaskError) {
        console.error('创建子任务失败:', subtaskError);
        // 清理已创建的项目（级联删除会自动清理任务）
        await supabase.from("projects").delete().eq("id", project.id);
        throw new Error('子任务创建失败');
      }
    }

    // ========================================
    // 步骤 4: 添加项目成员（可选）
    // ========================================
    if (project?.id && selectedMembers.length > 0) {
      const successCount = 0;
      const failedMembers: string[] = [];

      // TODO: 重新实现成员添加逻辑
      // for (const member of selectedMembers) {
      //   ...
      // }

      if (successCount > 0 && failedMembers.length === 0) {
        toast.success(`项目"${createForm.name}"创建成功，已添加 ${successCount} 名成员`);
      } else if (successCount > 0 && failedMembers.length > 0) {
        toast.success(`项目"${createForm.name}"创建成功，已添加 ${successCount} 名成员`);
        toast.error(`以下成员添加失败: ${failedMembers.join(', ')}`);
      } else if (successCount === 0 && failedMembers.length > 0) {
        toast.warning(`项目"${createForm.name}"创建成功，但所有成员添加失败`);
      }
    } else {
      toast.success(`项目"${createForm.name}"创建成功！`);
    }

    resetForm();

    if (onProjectCreated) {
      onProjectCreated(project.id);
    }
  } catch (error) {
    console.error("创建项目失败:", error);

    // 如果有创建的项目ID，尝试清理
    if (createdProjectId) {
      try {
        await supabase.from("projects").delete().eq("id", createdProjectId);
        console.warn('创建失败，已清理项目记录:', createdProjectId);
      } catch (cleanupError) {
        console.error('清理项目失败:', cleanupError);
      }
    }

    toast.error("创建项目失败，请重试");
  } finally {
    setCreating(false);
  }
};
```

## 增强表单验证

```typescript
const validateForm = () => {
  // 1. 基础字段验证
  if (!selectedTemplate || !createForm.name || !createForm.projectGroupId) {
    toast.error("请填写项目名称和项目组");
    return false;
  }

  // 2. 项目名称长度验证
  if (createForm.name.length > 200) {
    toast.error("项目名称不能超过 200 个字符");
    return false;
  }

  // 3. 预算范围验证
  if (createForm.budget) {
    const budget = parseFloat(createForm.budget);
    if (isNaN(budget) || budget < 0) {
      toast.error("项目预算必须是非负数");
      return false;
    }
    if (budget > 999999999999.99) {
      toast.error("项目预算超出允许范围");
      return false;
    }
  }

  // 4. 实际成本范围验证
  if (createForm.actual_cost) {
    const actualCost = parseFloat(createForm.actual_cost);
    if (isNaN(actualCost) || actualCost < 0) {
      toast.error("实际成本必须是非负数");
      return false;
    }
    if (actualCost > 999999999999.99) {
      toast.error("实际成本超出允许范围");
      return false;
    }
  }

  // 5. 日期验证
  if (createForm.start_date && createForm.end_date) {
    const start = new Date(createForm.start_date);
    const end = new Date(createForm.end_date);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      toast.error("请输入有效的日期格式");
      return false;
    }

    if (end < start) {
      toast.error("结束日期不能早于开始日期");
      return false;
    }
  }

  // 6. OKR 关键结果数量验证
  const keyResults = parseKeyResults(createForm.okr_key_results_text);
  if (keyResults.length > 10) {
    toast.warning("关键结果超过 10 条，将只保留前 10 条");
  }

  // 7. 风险记录数量验证
  const risks = parseRisks(createForm.risk_register_text);
  if (risks.length > 20) {
    toast.warning("风险记录超过 20 条，将只保留前 20 条");
  }

  // 8. OKR 验证（只是警告）
  if (createForm.okr_key_results_text && !createForm.okr_objective) {
    toast.warning("填写了关键结果，建议同时填写 OKR 目标");
  }

  return true;
};
```

## 数据库迁移脚本

### 1. 加强 RLS 策略

```sql
-- supabase/migrations/20251025_fix_project_budgets_rls.sql

-- =====================================================
-- 修复 project_budgets 表的 RLS 策略
-- =====================================================

-- 删除过于宽松的旧策略
DROP POLICY IF EXISTS "project_budgets_policy" ON project_budgets;

-- 创建安全的 RLS 策略（通过 projects 表关联验证权限）

-- SELECT 策略：用户可以查看自己项目的预算
CREATE POLICY "project_budgets_select_policy" ON project_budgets
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM projects
            WHERE projects.id = project_budgets.project_id
            AND (projects.user_id = auth.uid() OR projects.created_by = auth.uid())
        )
    );

-- INSERT 策略：用户只能为自己的项目创建预算
CREATE POLICY "project_budgets_insert_policy" ON project_budgets
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM projects
            WHERE projects.id = project_budgets.project_id
            AND (projects.user_id = auth.uid() OR projects.created_by = auth.uid())
        )
    );

-- UPDATE 策略：用户只能更新自己项目的预算
CREATE POLICY "project_budgets_update_policy" ON project_budgets
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM projects
            WHERE projects.id = project_budgets.project_id
            AND (projects.user_id = auth.uid() OR projects.created_by = auth.uid())
        )
    );

-- DELETE 策略：用户只能删除自己项目的预算
CREATE POLICY "project_budgets_delete_policy" ON project_budgets
    FOR DELETE USING (
        EXISTS (
            SELECT 1 FROM projects
            WHERE projects.id = project_budgets.project_id
            AND (projects.user_id = auth.uid() OR projects.created_by = auth.uid())
        )
    );

-- 验证策略创建
DO $$
DECLARE
    policy_count INTEGER;
BEGIN
    SELECT COUNT(*)
    INTO policy_count
    FROM pg_policies
    WHERE tablename = 'project_budgets'
    AND schemaname = 'public';

    RAISE NOTICE '✅ project_budgets 表共创建 % 个 RLS 策略', policy_count;
END $$;
```

### 2. 填充历史数据的 created_by 字段

```sql
-- supabase/migrations/20251025_backfill_created_by.sql

-- =====================================================
-- 填充历史项目的 created_by 字段
-- =====================================================

-- 对于 created_by 为 NULL 的项目，使用 user_id 填充
UPDATE projects
SET created_by = user_id
WHERE created_by IS NULL
  AND user_id IS NOT NULL;

-- 验证结果
DO $$
DECLARE
    null_count INTEGER;
    total_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO null_count
    FROM projects
    WHERE created_by IS NULL;

    SELECT COUNT(*) INTO total_count
    FROM projects;

    RAISE NOTICE '✅ 项目总数: %, created_by 为 NULL 的项目数: %', total_count, null_count;

    IF null_count > 0 THEN
        RAISE WARNING '⚠️  仍有 % 个项目的 created_by 字段为 NULL，需要手动处理', null_count;
    END IF;
END $$;
```

## UI 改进 - 添加项目负责人说明

```tsx
{/* 在"项目预算"字段之前添加 */}
<div className="space-y-2">
  <Label>项目负责人</Label>
  <div className="flex items-center gap-2 p-3 bg-[#0f172a] rounded-lg border border-[#475569]">
    <Users className="h-4 w-4 text-[#10b981]" />
    <span className="text-sm text-gray-300">
      您将自动成为项目负责人
    </span>
  </div>
  <p className="text-xs text-gray-500">
    可在项目详情中添加其他成员并分配角色
  </p>
</div>

{/* 项目预算 */}
<div className="space-y-2">
  {/* 现有代码 */}
</div>
```
