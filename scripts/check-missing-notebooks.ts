import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

async function main() {
  const { data: allNotebooks } = await supabase
    .from('notebooks')
    .select('id, title')
    .order('created_at', { ascending: false })

  const { data: withVectors } = await supabase
    .from('vector_embeddings')
    .select('entity_id')
    .eq('entity_type', 'notebook')

  const vectorIds = new Set(withVectors?.map(v => v.entity_id) || [])

  console.log('缺失向量的 notebooks:')
  allNotebooks?.forEach(nb => {
    if (!vectorIds.has(nb.id)) {
      console.log(`  - ${nb.id}: ${nb.title || '(无标题)'}`)
    }
  })

  console.log(`\n总计: ${allNotebooks?.length} 个notebooks`)
  console.log(`有向量: ${withVectors?.length} 个`)
  console.log(`缺失: ${(allNotebooks?.length || 0) - (withVectors?.length || 0)} 个`)
}

main()
