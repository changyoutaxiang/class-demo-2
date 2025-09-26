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

    const bucketExists = existingBuckets.some(b => b.name === 'user-files');

    if (bucketExists) {
      console.log('✅ Bucket "user-files" already exists!');
    } else {
      console.log('📝 Creating bucket "user-files"...');

      const { data: newBucket, error: createError } = await supabase
        .storage
        .createBucket('user-files', {
          public: true,
          fileSizeLimit: 2097152,
          allowedMimeTypes: ['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp']
        });

      if (createError) {
        console.error('❌ Failed to create bucket:', createError);
        return;
      }

      console.log('✅ Bucket "user-files" created successfully!');
    }

    console.log('\n🎉 Storage setup completed!\n');
    console.log('📁 You can now upload files to the "user-files" bucket.');
    console.log('🔗 Files will be publicly accessible at:');
    console.log(`   ${supabaseUrl}/storage/v1/object/public/user-files/[path]`);

  } catch (error) {
    console.error('❌ Unexpected error:', error);
  }
}

setupStorage();