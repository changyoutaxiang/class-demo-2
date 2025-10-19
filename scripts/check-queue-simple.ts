import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

async function main() {
  const { count: pending } = await supabase
    .from('embedding_jobs')
    .select('*', { count: 'exact', head: true })
    .eq('status', 'pending')

  const { count: processing } = await supabase
    .from('embedding_jobs')
    .select('*', { count: 'exact', head: true })
    .eq('status', 'processing')

  const { count: completed } = await supabase
    .from('embedding_jobs')
    .select('*', { count: 'exact', head: true })
    .eq('status', 'completed')

  const { count: failed } = await supabase
    .from('embedding_jobs')
    .select('*', { count: 'exact', head: true })
    .eq('status', 'failed')

  console.log('📊 任务队列状态:')
  console.log(`  pending: ${pending}`)
  console.log(`  processing: ${processing}`)
  console.log(`  completed: ${completed}`)
  console.log(`  failed: ${failed}`)
  console.log(`  总计: ${(pending || 0) + (processing || 0) + (completed || 0) + (failed || 0)}`)
}

main()
