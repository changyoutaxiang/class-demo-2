#!/usr/bin/env tsx

/**
 * 临时脚本: 应用数据库迁移
 */

import { createClient } from '@supabase/supabase-js'
import fs from 'fs'
import path from 'path'

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error('❌ 缺少环境变量')
  process.exit(1)
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY)

async function applyMigration(migrationFile: string) {
  console.log(`\n📄 读取迁移文件: ${migrationFile}`)

  const migrationPath = path.join(
    process.cwd(),
    'supabase',
    'migrations',
    migrationFile
  )

  const sql = fs.readFileSync(migrationPath, 'utf-8')

  console.log(`📊 SQL 长度: ${sql.length} 字符`)
  console.log(`\n🚀 执行迁移...`)

  try {
    // 使用 rpc 执行原始 SQL (Supabase 不直接支持,需要分段执行)
    // 这里我们使用一个技巧: 通过 Edge Function 或直接在 Supabase Dashboard 执行

    console.log(`\n⚠️  请手动在 Supabase Dashboard 执行此迁移:`)
    console.log(`\n1. 打开: https://supabase.com/dashboard/project/zdgszsstnijidrcmnoqj/sql/new`)
    console.log(`2. 复制以下 SQL 内容:`)
    console.log(`\n${'='.repeat(80)}`)
    console.log(sql)
    console.log(`${'='.repeat(80)}\n`)
    console.log(`3. 点击 "Run" 执行`)
    console.log(`\n或者复制到剪贴板:\n`)
    console.log(`   pbcopy < supabase/migrations/${migrationFile}`)

  } catch (error) {
    console.error('❌ 迁移执行失败:', error)
    process.exit(1)
  }
}

applyMigration('20251019_fix_service_role_access.sql')
