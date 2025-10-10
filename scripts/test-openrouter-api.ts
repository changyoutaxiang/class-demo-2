/**
 * 测试 OpenRouter API embedding 调用
 */

import { readFileSync } from 'fs';
import { resolve } from 'path';

// 加载环境变量
const envPath = resolve(__dirname, '../.env.local');
const envFile = readFileSync(envPath, 'utf-8');
const envVars: Record<string, string> = {};

envFile.split('\n').forEach(line => {
  const trimmed = line.trim();
  if (trimmed && !trimmed.startsWith('#')) {
    const [key, ...valueParts] = trimmed.split('=');
    if (key && valueParts.length > 0) {
      envVars[key] = valueParts.join('=');
    }
  }
});

const openrouterKey = envVars.OPENROUTER_API_KEY;

async function testEmbedding() {
  console.log('测试文本:', '这是一个测试笔记\n\n包含中文内容');
  console.log('API Key:', openrouterKey ? `${openrouterKey.substring(0, 10)}...` : 'Missing');
  
  try {
    const response = await fetch('https://openrouter.ai/api/v1/embeddings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${openrouterKey}`,
        'HTTP-Referer': 'http://localhost:3000',
        'X-Title': 'Project Management System',
      },
      body: JSON.stringify({
        model: 'openai/text-embedding-3-large',
        input: '这是一个测试笔记\n\n包含中文内容',
        encoding_format: 'float',
      }),
    });

    console.log('\nStatus:', response.status);
    console.log('Headers:', Object.fromEntries(response.headers.entries()));
    
    const responseText = await response.text();
    console.log('\nResponse (first 1000 chars):');
    console.log(responseText.substring(0, 1000));
    
    if (response.ok) {
      const data = JSON.parse(responseText);
      console.log('\n✅ Success!');
      console.log('Embedding dimensions:', data.data[0].embedding.length);
      console.log('Tokens used:', data.usage?.total_tokens);
    } else {
      console.log('\n❌ Error response');
    }
  } catch (error) {
    console.error('\n❌ Error:', error);
  }
}

testEmbedding();
