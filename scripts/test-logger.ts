#!/usr/bin/env tsx

/**
 * 日志脱敏功能手动测试脚本
 *
 * 使用方法：
 * npx tsx scripts/test-logger.ts
 */

import { logger, configureLogger } from '../lib/utils/logger';

// 配置logger（启用DEBUG）
configureLogger({
  enableDebug: true,
  enableSanitization: true,
  includeTimestamp: true,
  includeLocation: true,
});

console.log('═══════════════════════════════════════════════════');
console.log('  日志脱敏功能测试');
console.log('═══════════════════════════════════════════════════\n');

// 测试1：API密钥脱敏
console.log('【测试1】API密钥脱敏');
console.log('---------------------------------------------------');
logger.info('短API密钥', { apiKey: 'short' });
logger.info('中等API密钥', { api_key: 'sk-1234567890' });
logger.info('长API密钥', {
  OPENROUTER_API_KEY: 'sk-or-v1-abc123def456ghi789jkl012mno345pqr678',
});
logger.info('多种密钥字段', {
  apiKey: 'test-key-123456',
  secret: 'secret-value-123',
  key: 'key-value-456',
});
console.log();

// 测试2：Token脱敏
console.log('【测试2】Token脱敏');
console.log('---------------------------------------------------');
logger.info('JWT Token', {
  token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c',
});
logger.info('访问令牌', {
  accessToken: 'access-token-12345678',
  refreshToken: 'refresh-token-87654321',
});
logger.info('Bearer Token', {
  authorization: 'Bearer sk-abc123def456',
});
console.log();

// 测试3：密码脱敏
console.log('【测试3】密码脱敏');
console.log('---------------------------------------------------');
logger.info('登录信息', {
  username: 'user@example.com',
  password: 'MySecretPass123!',
});
logger.info('密码变体', {
  password: 'pass1',
  passwd: 'pass2',
  pwd: 'pass3',
  pass: 'pass4',
});
console.log();

// 测试4：嵌套对象脱敏
console.log('【测试4】嵌套对象脱敏');
console.log('---------------------------------------------------');
logger.info('复杂对象', {
  user: {
    id: '123',
    name: 'John Doe',
    credentials: {
      apiKey: 'secret-key-123456',
      password: 'user-password-789',
      token: 'jwt-token-abcdefgh',
    },
  },
});
logger.info('深层嵌套', {
  level1: {
    level2: {
      level3: {
        level4: {
          level5: {
            apiKey: 'deep-key-123456',
            normalData: 'should-be-visible',
          },
        },
      },
    },
  },
});
console.log();

// 测试5：数组脱敏
console.log('【测试5】数组脱敏');
console.log('---------------------------------------------------');
logger.info('用户列表', {
  users: [
    { id: '1', name: 'User 1', password: 'pass1' },
    { id: '2', name: 'User 2', password: 'pass2' },
  ],
});
logger.info('混合数组', {
  data: [
    'public-string',
    { secret: 'private-123456', public: 'visible' },
    123,
    true,
    null,
  ],
});
console.log();

// 测试6：Error对象处理
console.log('【测试6】Error对象处理');
console.log('---------------------------------------------------');
const simpleError = new Error('简单错误信息');
logger.error('基本错误', { error: simpleError });

class CustomError extends Error {
  public apiKey: string;
  public token: string;

  constructor(message: string, apiKey: string, token: string) {
    super(message);
    this.apiKey = apiKey;
    this.token = token;
    this.name = 'CustomError';
  }
}

const customError = new CustomError(
  'API调用失败',
  'sk-secret-key-123456',
  'token-abc-123456'
);
logger.error('自定义错误', { error: customError });
console.log();

// 测试7：字符串截断
console.log('【测试7】字符串截断');
console.log('---------------------------------------------------');
const longString = 'a'.repeat(1000);
logger.info('超长字符串', { data: longString });
console.log();

// 测试8：手动脱敏
console.log('【测试8】手动脱敏');
console.log('---------------------------------------------------');
const sensitiveData = {
  apiKey: 'secret-key-123456',
  password: 'my-password',
  publicData: 'visible',
  nested: {
    token: 'nested-token-789',
    normalField: 'normal-value',
  },
};

const sanitized = logger.sanitize(sensitiveData);
console.log('原始数据（不应该打印）：', '[已隐藏]');
console.log('脱敏后数据：', sanitized);
console.log();

// 测试9：带上下文的日志
console.log('【测试9】带上下文的日志');
console.log('---------------------------------------------------');
const contextLogger = logger.withContext({
  userId: 'user-123',
  feature: 'ai-assistant',
  apiKey: 'context-secret-key-123456',
});

contextLogger.info('处理AI请求');
contextLogger.warn('token即将过期');
contextLogger.error('API调用失败');
console.log();

// 测试10：真实场景模拟
console.log('【测试10】真实场景模拟');
console.log('---------------------------------------------------');

// 模拟OpenRouter客户端初始化
logger.debug('OpenRouterClient 初始化', {
  apiKey: 'sk-or-v1-a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0',
  source: 'env-variable',
  model: 'deepseek/deepseek-chat-v3.1',
});

// 模拟AI对话
logger.info('AI对话开始', {
  conversationId: 'conv-abc123',
  userId: 'user-456',
  userMessage: '帮我创建一个项目',
  context: {
    projectCount: 5,
    sessionToken: 'session-token-xyz789',
  },
});

// 模拟API错误
const apiError = new Error('API调用失败: 401 Unauthorized');
logger.error('OpenRouter API错误', {
  endpoint: '/api/v1/chat/completions',
  status: 401,
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    Authorization: 'Bearer sk-secret-key-123456789',
  },
  body: {
    model: 'deepseek/deepseek-chat-v3.1',
    messages: [
      {
        role: 'user',
        content: '这是用户的私密消息',
      },
    ],
  },
  error: apiError,
});

console.log();
console.log('═══════════════════════════════════════════════════');
console.log('  测试完成！');
console.log('  ');
console.log('  验证要点：');
console.log('  1. API密钥应该显示为 ***、ab***yz、abcd***wxyz');
console.log('  2. Token和密码应该完全脱敏');
console.log('  3. 嵌套对象中的敏感字段应该被脱敏');
console.log('  4. 数组中的敏感数据应该被脱敏');
console.log('  5. Error对象应该保留基本信息但脱敏敏感字段');
console.log('  6. 超长字符串应该被截断');
console.log('  7. 普通字段应该正常显示');
console.log('═══════════════════════════════════════════════════');
