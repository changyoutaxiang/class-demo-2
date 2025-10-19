import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

async function main() {
  const { count, error } = await supabase
    .from('vector_embeddings')
    .select('*', { count: 'exact', head: true })

  if (error) {
    console.error('错误:', error)
    return
  }

  console.log('📊 vector_embeddings 表总记录数:', count)
}

main()
