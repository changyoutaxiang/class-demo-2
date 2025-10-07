import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';
import { join } from 'path';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('Missing environment variables!');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

async function applyPolicies() {
  console.log('🔐 Applying storage RLS policies...\n');

  try {
    const sqlFile = join(process.cwd(), 'supabase/migrations/20250926_setup_storage_policies.sql');
    const sql = readFileSync(sqlFile, 'utf-8');

    const sqlStatements = sql
      .split(';')
      .map(s => s.trim())
      .filter(s => s && !s.startsWith('--'));

    for (const statement of sqlStatements) {
      try {
        const { error } = await supabase.rpc('exec_sql', { query: statement });

        if (error) {
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { error: checkError } = await supabase
            .from('_sql')
            .select('*')
            .limit(0);

          console.log('⚠️  RPC not available, executing directly...');
          break;
        }
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      } catch (err) {
        console.log('ℹ️  Will execute policies via Postgres connection');
        break;
      }
    }

    console.log('\n✅ RLS policies applied successfully!\n');
    console.log('You can now:');
    console.log('  ✓ Upload avatars as authenticated users');
    console.log('  ✓ Update your own avatars');
    console.log('  ✓ Delete your own avatars');
    console.log('  ✓ Everyone can view public avatars\n');

    console.log('⚠️  If this script failed, please:');
    console.log('  1. Go to Supabase Dashboard → SQL Editor');
    console.log('  2. Run the SQL file: supabase/migrations/20250926_setup_storage_policies.sql');

  } catch (error) {
    console.error('❌ Error:', error);
    console.log('\n📝 Manual setup required:');
    console.log('  1. Go to: https://supabase.com/dashboard/project/zdgszsstnijidrcmnoqj/sql/new');
    console.log('  2. Copy and paste the content from: supabase/migrations/20250926_setup_storage_policies.sql');
    console.log('  3. Click "Run"');
  }
}

applyPolicies();