import { createClient } from '@supabase/supabase-js';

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

async function setupStorage() {
  console.log('🚀 Setting up storage buckets...\n');

  try {
    const { data: existingBuckets, error: listError } = await supabase
      .storage
      .listBuckets();

    if (listError) {
      console.error('❌ Failed to list buckets:', listError);
      return;
    }

    console.log('📦 Existing buckets:', existingBuckets.map(b => b.name).join(', '));

    const bucketExists = existingBuckets.some(b => b.name === 'project-files');

    if (bucketExists) {
      console.log('✅ Bucket "project-files" already exists!');
    } else {
      console.log('📝 Creating bucket "project-files"...');

      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { data, error: createError } = await supabase
        .storage
        .createBucket('project-files', {
          public: true,
          fileSizeLimit: 52428800, // 50MB
          allowedMimeTypes: [
            // Images
            'image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp', 'image/svg+xml',
            // Documents
            'application/pdf',
            'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/vnd.ms-excel',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'application/vnd.ms-powerpoint',
            'application/vnd.openxmlformats-officedocument.presentationml.presentation',
            // Text & Code
            'text/plain',
            'text/markdown',
            'text/csv',
            'application/json',
            'application/xml',
            'text/html',
            'text/css',
            'text/javascript',
            'application/javascript',
            // Archives
            'application/zip',
            'application/x-rar-compressed',
            'application/x-7z-compressed'
          ]
        });

      if (createError) {
        console.error('❌ Failed to create bucket:', createError);
        return;
      }

      console.log('✅ Bucket "project-files" created successfully!');
    }

    console.log('\n📝 Setting up RLS policies...');

    const policies = [
      {
        name: 'Allow authenticated users to upload their own files',
        sql: `
          CREATE POLICY "Allow authenticated users to upload their own files"
          ON storage.objects
          FOR INSERT
          TO authenticated
          WITH CHECK (
            bucket_id = 'project-files' AND
            (storage.foldername(name))[1] = auth.uid()::text
          );
        `
      },
      {
        name: 'Allow users to update their own files',
        sql: `
          CREATE POLICY "Allow users to update their own files"
          ON storage.objects
          FOR UPDATE
          TO authenticated
          USING (
            bucket_id = 'project-files' AND
            (storage.foldername(name))[1] = auth.uid()::text
          )
          WITH CHECK (
            bucket_id = 'project-files' AND
            (storage.foldername(name))[1] = auth.uid()::text
          );
        `
      },
      {
        name: 'Allow users to delete their own files',
        sql: `
          CREATE POLICY "Allow users to delete their own files"
          ON storage.objects
          FOR DELETE
          TO authenticated
          USING (
            bucket_id = 'project-files' AND
            (storage.foldername(name))[1] = auth.uid()::text
          );
        `
      },
      {
        name: 'Allow public read access to all project files',
        sql: `
          CREATE POLICY "Allow public read access to all project files"
          ON storage.objects
          FOR SELECT
          TO public
          USING (
            bucket_id = 'project-files'
          );
        `
      }
    ];

    for (const policy of policies) {
      try {
        const { error } = await supabase.rpc('exec_sql', {
          sql_query: policy.sql
        }).single();

        if (error && !error.message?.includes('already exists')) {
          console.log(`⚠️  Policy "${policy.name}": ${error.message}`);
        } else if (!error) {
          console.log(`✅ Created policy: ${policy.name}`);
        } else {
          console.log(`✓  Policy "${policy.name}" already exists`);
        }
      } catch (err: any) {
        if (!err.message?.includes('already exists')) {
          console.log(`⚠️  Policy "${policy.name}": May need manual setup`);
        } else {
          console.log(`✓  Policy "${policy.name}" already exists`);
        }
      }
    }

    console.log('\n🎉 Storage setup completed!\n');
    console.log('📁 You can now upload files to the "project-files" bucket.');
    console.log('🔗 Files will be publicly accessible at:');
    console.log(`   ${supabaseUrl}/storage/v1/object/public/project-files/[path]`);
    console.log('\n📝 File path structure: {user_id}/{project_id|notebooks}/{filename}');
    console.log('💾 Max file size: 50MB');
    console.log('\n⚠️  Note: If RLS policies failed to create, please run them manually in Supabase SQL Editor.');

  } catch (error) {
    console.error('❌ Unexpected error:', error);
  }
}

setupStorage();