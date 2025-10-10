/**
 * 测试阿里云 DashScope Embedding API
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

const apiKey = envVars.DASHSCOPE_API_KEY;

async function testEmbedding() {
  console.log('测试文本:', '这是一个测试笔记，包含中文内容');
  console.log('API Key:', apiKey ? `${apiKey.substring(0, 15)}...` : 'Missing');
  console.log('模型: text-embedding-v4\n');
  
  try {
    const response = await fetch('https://dashscope.aliyuncs.com/api/v1/services/embeddings/text-embedding/text-embedding', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'text-embedding-v4',
        input: {
          texts: ['这是一个测试笔记，包含中文内容']
        },
        parameters: {
          text_type: 'document'
        }
      }),
    });

    console.log('Status:', response.status);
    console.log('Status Text:', response.statusText);
    
    const responseText = await response.text();
    console.log('\nResponse (first 2000 chars):');
    console.log(responseText.substring(0, 2000));
    
    if (response.ok) {
      const data = JSON.parse(responseText);
      console.log('\n✅ Success!');
      console.log('Output:', JSON.stringify(data.output, null, 2).substring(0, 500));
      
      if (data.output && data.output.embeddings && data.output.embeddings[0]) {
        console.log('Embedding dimensions:', data.output.embeddings[0].embedding.length);
        console.log('Text index:', data.output.embeddings[0].text_index);
      }
      
      if (data.usage) {
        console.log('Tokens used:', data.usage.total_tokens);
      }
    } else {
      console.log('\n❌ Error response');
    }
  } catch (error) {
    console.error('\n❌ Error:', error);
  }
}

testEmbedding();
