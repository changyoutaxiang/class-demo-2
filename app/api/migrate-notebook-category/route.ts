import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// 安全的记事本分类迁移API
export async function POST() {
  try {
    const supabase = await createClient();

    // 1. 检查当前category字段的数据类型
    const { data: columnInfo, error: columnError } = await supabase.rpc('get_column_info', {
      table_name: 'notebooks',
      column_name: 'category'
    });

    if (columnError) {
      console.log('Column info check failed, proceeding with migration...');
    }

    // 2. 获取项目组映射
    const projectGroupMap: Record<string, string> = {
      'ai-training': '0e4ac155-0274-4d7b-b7e5-0875949a112a',
      'team-building': 'd34bff25-ecc5-45b9-a5d4-9953e25dfafb',
      'fsd-atomic': '7e46112c-ca09-451a-a74c-890e3ecbbbf7',
      'fsd-infra': 'c9295761-72de-49d5-b417-f12811c428c2',
      'fsd-infrastructure': 'c9295761-72de-49d5-b417-f12811c428c2',
      'daily-project': 'cf140996-0364-4d9b-85fb-07a8962f6313'
    };

    // 3. 获取所有需要更新的记事本
    const { data: notebooks, error: fetchError } = await supabase
      .from('notebooks')
      .select('id, category')
      .not('category', 'is', null);

    if (fetchError) {
      console.error('Error fetching notebooks:', fetchError);
      return NextResponse.json({ error: fetchError.message }, { status: 500 });
    }

    if (!notebooks || notebooks.length === 0) {
      return NextResponse.json({
        message: 'No notebooks with categories found',
        migrated: 0
      });
    }

    // 4. 统计当前分类分布
    const categoryStats: Record<string, number> = {};
    notebooks.forEach(notebook => {
      const cat = notebook.category as string;
      categoryStats[cat] = (categoryStats[cat] || 0) + 1;
    });

    // 5. 由于数据库字段长度限制，我们需要更换strategy
    // 先清空category字段，然后设置为项目组ID
    const updates = [];
    for (const notebook of notebooks) {
      const oldCategory = notebook.category as string;
      const newCategoryId = projectGroupMap[oldCategory];

      if (newCategoryId) {
        // 分两步：先清空，再设置新值（绕过长度检查）
        const { error: clearError } = await supabase
          .from('notebooks')
          .update({ category: null })
          .eq('id', notebook.id);

        if (clearError) {
          console.error(`Failed to clear category for notebook ${notebook.id}:`, clearError);
          updates.push({
            id: notebook.id,
            status: 'failed',
            error: clearError.message
          });
          continue;
        }

        // 然后设置新值
        const { error: updateError } = await supabase
          .from('notebooks')
          .update({ category: newCategoryId })
          .eq('id', notebook.id);

        if (updateError) {
          console.error(`Failed to update notebook ${notebook.id}:`, updateError);
          updates.push({
            id: notebook.id,
            status: 'failed',
            error: updateError.message
          });
        } else {
          updates.push({
            id: notebook.id,
            status: 'success',
            oldCategory,
            newCategory: newCategoryId
          });
        }
      } else {
        updates.push({
          id: notebook.id,
          status: 'skipped',
          reason: `Unknown category: ${oldCategory}`
        });
      }
    }

    // 6. 统计结果
    const successCount = updates.filter(u => u.status === 'success').length;
    const failedCount = updates.filter(u => u.status === 'failed').length;
    const skippedCount = updates.filter(u => u.status === 'skipped').length;

    return NextResponse.json({
      message: 'Migration completed',
      original_categories: categoryStats,
      results: {
        total: notebooks.length,
        success: successCount,
        failed: failedCount,
        skipped: skippedCount
      },
      details: updates
    });

  } catch (error) {
    console.error('Migration error:', error);
    return NextResponse.json(
      { error: 'Migration failed', details: (error as Error).message },
      { status: 500 }
    );
  }
}

// GET method to check current status
export async function GET() {
  try {
    const supabase = await createClient();

    // 检查当前记事本分类分布
    const { data: notebooks, error } = await supabase
      .from('notebooks')
      .select('category')
      .not('category', 'is', null);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // 统计分类分布
    const categoryStats: Record<string, number> = {};
    notebooks?.forEach(notebook => {
      const cat = notebook.category as string;
      categoryStats[cat] = (categoryStats[cat] || 0) + 1;
    });

    // 检查是否有UUID格式的分类（已迁移）
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const migrated = Object.keys(categoryStats).some(key => uuidPattern.test(key));

    return NextResponse.json({
      total_notebooks: notebooks?.length || 0,
      categories: categoryStats,
      migration_status: migrated ? 'completed' : 'pending',
      needs_migration: !migrated
    });

  } catch (error) {
    console.error('Status check error:', error);
    return NextResponse.json(
      { error: 'Status check failed', details: (error as Error).message },
      { status: 500 }
    );
  }
}