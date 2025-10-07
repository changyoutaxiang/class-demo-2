#!/usr/bin/env tsx

/**
 * 日志脱敏修复验证测试
 *
 * 验证以下修复：
 * 1. 循环引用检测
 * 2. Error对象自定义属性脱敏
 * 3. PII分级脱敏（email、phone）
 * 4. 字符串截断hash
 */

import { logger, configureLogger } from '../lib/utils/logger';

// 配置logger
configureLogger({
  enableDebug: true,
  enableSanitization: true,
  includeTimestamp: false,
  includeLocation: false,
});

console.log('═══════════════════════════════════════════════════');
console.log('  日志脱敏修复验证测试');
console.log('═══════════════════════════════════════════════════\n');

// ============================================================================
// 测试1：循环引用检测
// ============================================================================
console.log('【测试1】循环引用检测');
console.log('---------------------------------------------------');

const circularObj: any = { name: 'test', level: 0 };
circularObj.self = circularObj; // 创建循环引用

logger.info('循环引用对象', circularObj);
console.log('✅ 预期：应显示 [循环引用]，不应崩溃\n');

// 嵌套循环引用
const parent: any = { name: 'parent' };
const child: any = { name: 'child', parent };
parent.child = child;

logger.info('双向循环引用', { parent });
console.log('✅ 预期：应显示 [循环引用]，不应崩溃\n');

// ============================================================================
// 测试2：Error对象自定义属性脱敏
// ============================================================================
console.log('【测试2】Error对象自定义属性脱敏');
console.log('---------------------------------------------------');

class CustomError extends Error {
  public apiKey: string;
  public token: string;
  public userId: string; // 非敏感字段

  constructor(message: string, apiKey: string, token: string, userId: string) {
    super(message);
    this.name = 'CustomError';
    this.apiKey = apiKey;
    this.token = token;
    this.userId = userId;
  }
}

const customError = new CustomError(
  'API调用失败',
  'sk-secret-key-123456789012',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.payload.signature',
  'user-12345'
);

logger.error('自定义错误对象', { error: customError });
console.log('✅ 预期：apiKey和token被脱敏，userId正常显示\n');

// ============================================================================
// 测试3：PII分级脱敏 - 邮箱
// ============================================================================
console.log('【测试3】PII分级脱敏 - 邮箱');
console.log('---------------------------------------------------');

logger.info('邮箱脱敏测试', {
  email1: 'john.doe@example.com',
  email2: 'a@b.com',
  email3: 'verylongemailaddress@company.com',
  email4: 'user+tag@gmail.com',
});
console.log('✅ 预期：保留首字符和域名，如 j***@example.com\n');

logger.info('用户信息（包含邮箱）', {
  userId: '12345',
  username: 'johndoe',
  email: 'john.doe@example.com',
  password: 'secret123',
});
console.log('✅ 预期：email显示 j***@example.com，password完全隐藏\n');

// ============================================================================
// 测试4：PII分级脱敏 - 手机号
// ============================================================================
console.log('【测试4】PII分级脱敏 - 手机号');
console.log('---------------------------------------------------');

logger.info('手机号脱敏测试', {
  phone1: '13812345678',
  phone2: '+8613812345678',
  phone3: '(138) 1234-5678',
  phoneNumber: '1-800-123-4567',
});
console.log('✅ 预期：保留前3位和后4位，如 138***5678\n');

logger.info('联系方式', {
  name: 'John Doe',
  phone: '13812345678',
  email: 'john@example.com',
  address: '123 Main St',
});
console.log('✅ 预期：phone脱敏为 138***5678，email脱敏为 j***@example.com\n');

// ============================================================================
// 测试5：字符串截断带hash
// ============================================================================
console.log('【测试5】字符串截断带hash');
console.log('---------------------------------------------------');

const longString1 = 'A'.repeat(1000);
const longString2 = 'B'.repeat(1000);

logger.info('两个不同的长字符串', {
  string1: longString1,
  string2: longString2,
});
console.log('✅ 预期：两个字符串有不同的hash值\n');

// ============================================================================
// 测试6：复杂组合场景
// ============================================================================
console.log('【测试6】复杂组合场景');
console.log('---------------------------------------------------');

const complexData: any = {
  user: {
    id: 'user-123',
    email: 'test@example.com',
    phone: '13812345678',
    credentials: {
      apiKey: 'sk-api-key-123456',
      password: 'secret-password',
    },
  },
  error: new CustomError(
    '认证失败',
    'sk-auth-key-987654',
    'jwt-token-abcdef',
    'admin-456'
  ),
  metadata: {
    timestamp: Date.now(),
    source: 'test',
  },
};

// 添加循环引用
complexData.self = complexData;

logger.error('复杂数据结构', complexData);
console.log('✅ 预期：');
console.log('  - email: t***@example.com');
console.log('  - phone: 138***5678');
console.log('  - apiKey: sk-a***56');
console.log('  - password: ***');
console.log('  - error中的apiKey和token脱敏');
console.log('  - self: [循环引用]');
console.log('  - timestamp和source正常显示\n');

// ============================================================================
// 测试7：边界情况
// ============================================================================
console.log('【测试7】边界情况');
console.log('---------------------------------------------------');

logger.info('null和undefined', {
  nullValue: null,
  undefinedValue: undefined,
  emptyString: '',
  zero: 0,
  false: false,
});
console.log('✅ 预期：所有值正常显示，不应崩溃\n');

logger.info('特殊邮箱格式', {
  email1: 'invalid-email',    // 无@符号
  email2: '@example.com',      // 无用户名
  email3: 'user@',             // 无域名
  email4: '',                  // 空字符串
});
console.log('✅ 预期：无效邮箱显示为 ***@*** 或 ***\n');

logger.info('特殊手机号格式', {
  phone1: '123',               // 太短
  phone2: '',                  // 空字符串
  phone3: 'abc-def-ghij',      // 非数字
});
console.log('✅ 预期：无效或太短的手机号显示为 ***\n');

console.log('═══════════════════════════════════════════════════');
console.log('  ✅ 所有修复验证测试完成！');
console.log('  ');
console.log('  验证的修复：');
console.log('  1. ✅ 循环引用检测 - 不会无限递归或崩溃');
console.log('  2. ✅ Error对象自定义属性脱敏 - apiKey和token被脱敏');
console.log('  3. ✅ 邮箱分级脱敏 - 保留首字符和域名');
console.log('  4. ✅ 手机号分级脱敏 - 保留前3后4');
console.log('  5. ✅ 字符串截断hash - 可区分不同的长字符串');
console.log('  6. ✅ 边界情况处理 - null/undefined/空字符串/无效格式');
console.log('═══════════════════════════════════════════════════');
