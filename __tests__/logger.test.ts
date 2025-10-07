/**
 * 日志脱敏功能测试
 *
 * 测试场景：
 * 1. API密钥脱敏
 * 2. Token脱敏
 * 3. 密码脱敏
 * 4. 嵌套对象脱敏
 * 5. 数组脱敏
 * 6. 错误对象处理
 */

import { logger, configureLogger } from '../lib/utils/logger';

describe('Logger 脱敏功能测试', () => {
  // 保存原始console方法
  const originalConsole = {
    log: console.log,
    error: console.error,
    warn: console.warn,
  };

  // 模拟console输出
  let mockOutput: string[] = [];

  beforeEach(() => {
    // 重置mock输出
    mockOutput = [];

    // 替换console方法
    console.log = (...args: any[]) => {
      mockOutput.push(JSON.stringify(args));
    };
    console.error = (...args: any[]) => {
      mockOutput.push(JSON.stringify(args));
    };
    console.warn = (...args: any[]) => {
      mockOutput.push(JSON.stringify(args));
    };

    // 配置logger（启用DEBUG）
    configureLogger({
      enableDebug: true,
      enableSanitization: true,
      includeTimestamp: false,
      includeLocation: false,
    });
  });

  afterEach(() => {
    // 恢复console
    console.log = originalConsole.log;
    console.error = originalConsole.error;
    console.warn = originalConsole.warn;
  });

  describe('API密钥脱敏', () => {
    it('应该脱敏短API密钥（<8字符）', () => {
      logger.info('测试', { apiKey: 'short' });
      const output = mockOutput[0];
      expect(output).not.toContain('short');
      expect(output).toContain('***');
    });

    it('应该脱敏中等长度API密钥（8-20字符）', () => {
      logger.info('测试', { api_key: 'sk-1234567890' });
      const output = mockOutput[0];
      expect(output).not.toContain('sk-1234567890');
      expect(output).toMatch(/sk\*\*\*90/); // 前2后2
    });

    it('应该脱敏长API密钥（>20字符）', () => {
      const longKey = 'sk-or-v1-abc123def456ghi789jkl012mno345pqr678';
      logger.info('测试', { OPENROUTER_API_KEY: longKey });
      const output = mockOutput[0];
      expect(output).not.toContain(longKey);
      expect(output).toMatch(/sk-o\*\*\*r678/); // 前4后4
    });

    it('应该脱敏多种API密钥字段名', () => {
      logger.info('测试', {
        apiKey: 'test-key-123456',
        api_key: 'test-key-789012',
        apikey: 'test-key-345678',
        secret: 'secret-value-123',
      });
      const output = mockOutput[0];
      expect(output).not.toContain('test-key-123456');
      expect(output).not.toContain('test-key-789012');
      expect(output).not.toContain('test-key-345678');
      expect(output).not.toContain('secret-value-123');
    });
  });

  describe('Token脱敏', () => {
    it('应该脱敏JWT token', () => {
      const jwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';
      logger.info('认证', { token: jwt });
      const output = mockOutput[0];
      expect(output).not.toContain(jwt);
      expect(output).toContain('***');
    });

    it('应该脱敏accessToken和refreshToken', () => {
      logger.info('会话', {
        accessToken: 'access-token-12345678',
        refreshToken: 'refresh-token-87654321',
      });
      const output = mockOutput[0];
      expect(output).not.toContain('access-token-12345678');
      expect(output).not.toContain('refresh-token-87654321');
    });

    it('应该脱敏bearer token', () => {
      logger.info('请求', {
        authorization: 'Bearer sk-abc123def456',
      });
      const output = mockOutput[0];
      expect(output).not.toContain('sk-abc123def456');
    });
  });

  describe('密码脱敏', () => {
    it('应该脱敏password字段', () => {
      logger.info('登录', {
        username: 'user@example.com',
        password: 'MySecretPass123!',
      });
      const output = mockOutput[0];
      expect(output).toContain('user@example.com'); // email应该保留（后续可能需要脱敏）
      expect(output).not.toContain('MySecretPass123!');
      expect(output).toContain('***');
    });

    it('应该脱敏各种密码字段变体', () => {
      logger.info('密码测试', {
        password: 'pass1',
        passwd: 'pass2',
        pwd: 'pass3',
        pass: 'pass4',
      });
      const output = mockOutput[0];
      expect(output).not.toContain('pass1');
      expect(output).not.toContain('pass2');
      expect(output).not.toContain('pass3');
      expect(output).not.toContain('pass4');
    });
  });

  describe('嵌套对象脱敏', () => {
    it('应该脱敏嵌套对象中的敏感字段', () => {
      logger.info('复杂对象', {
        user: {
          id: '123',
          credentials: {
            apiKey: 'secret-key-123456',
            password: 'user-password-789',
          },
        },
      });
      const output = mockOutput[0];
      expect(output).toContain('123'); // ID应该保留
      expect(output).not.toContain('secret-key-123456');
      expect(output).not.toContain('user-password-789');
    });

    it('应该处理深层嵌套（>5层）', () => {
      logger.info('深层嵌套', {
        level1: {
          level2: {
            level3: {
              level4: {
                level5: {
                  apiKey: 'deep-key-123456',
                },
              },
            },
          },
        },
      });
      const output = mockOutput[0];
      expect(output).not.toContain('deep-key-123456');
    });
  });

  describe('数组脱敏', () => {
    it('应该脱敏数组中的敏感对象', () => {
      logger.info('用户列表', {
        users: [
          { id: '1', password: 'pass1' },
          { id: '2', password: 'pass2' },
        ],
      });
      const output = mockOutput[0];
      expect(output).not.toContain('pass1');
      expect(output).not.toContain('pass2');
    });

    it('应该处理混合数组', () => {
      logger.info('混合数据', {
        data: ['public', { secret: 'private-123456' }, 123, true],
      });
      const output = mockOutput[0];
      expect(output).toContain('public');
      expect(output).not.toContain('private-123456');
      expect(output).toContain('123');
      expect(output).toContain('true');
    });
  });

  describe('错误对象处理', () => {
    it('应该保留Error的基本信息', () => {
      const error = new Error('测试错误');
      error.stack = 'Error: 测试错误\n  at test.ts:10:15';

      logger.error('错误发生', { error });
      const output = mockOutput[0];
      expect(output).toContain('测试错误');
      expect(output).toContain('Error');
    });

    it('应该在生产环境隐藏stack trace', () => {
      const originalEnv = process.env.NODE_ENV;
      // 使用 Object.defineProperty 临时修改 NODE_ENV
      Object.defineProperty(process.env, 'NODE_ENV', {
        value: 'production',
        writable: true,
        configurable: true,
      });

      configureLogger({
        enableDebug: false,
        enableSanitization: true,
        includeTimestamp: false,
        includeLocation: false,
      });

      const error = new Error('生产错误');
      logger.error('生产环境错误', { error });
      const output = mockOutput[0];
      expect(output).toContain('[已隐藏]');

      // 恢复原始值
      Object.defineProperty(process.env, 'NODE_ENV', {
        value: originalEnv,
        writable: true,
        configurable: true,
      });
    });

    it('应该脱敏Error对象中的敏感信息', () => {
      class CustomError extends Error {
        public apiKey: string;
        public token: string;

        constructor(message: string, apiKey: string, token: string) {
          super(message);
          this.apiKey = apiKey;
          this.token = token;
        }
      }

      const error = new CustomError('API调用失败', 'sk-secret-key-123456', 'token-abc-123456');
      logger.error('自定义错误', { error });
      const output = mockOutput[0];
      expect(output).not.toContain('sk-secret-key-123456');
      expect(output).not.toContain('token-abc-123456');
    });
  });

  describe('字符串截断', () => {
    it('应该截断超长字符串', () => {
      const longString = 'a'.repeat(1000);
      logger.info('长字符串', { data: longString });
      const output = mockOutput[0];
      expect(output).toContain('[截断');
      expect(output).toContain('500 字符]');
    });
  });

  describe('手动脱敏', () => {
    it('应该提供手动脱敏方法', () => {
      const sensitiveData = {
        apiKey: 'secret-key-123456',
        password: 'my-password',
        publicData: 'visible',
      };

      const sanitized = logger.sanitize(sensitiveData);
      expect(sanitized.apiKey).not.toBe('secret-key-123456');
      expect(sanitized.apiKey).toContain('***');
      expect(sanitized.password).toBe('***');
      expect(sanitized.publicData).toBe('visible');
    });
  });

  describe('带上下文的日志', () => {
    it('应该创建带上下文的日志器', () => {
      const contextLogger = logger.withContext({
        userId: '123',
        apiKey: 'secret-key-123456',
      });

      contextLogger.info('操作完成');
      const output = mockOutput[0];
      expect(output).toContain('123');
      expect(output).not.toContain('secret-key-123456');
    });
  });

  describe('日志级别', () => {
    it('DEBUG日志仅在开发环境显示', () => {
      const originalEnv = process.env.NODE_ENV;
      // 使用 Object.defineProperty 临时修改 NODE_ENV
      Object.defineProperty(process.env, 'NODE_ENV', {
        value: 'production',
        writable: true,
        configurable: true,
      });

      configureLogger({
        enableDebug: false,
        enableSanitization: true,
      });

      mockOutput = [];
      logger.debug('调试信息');
      expect(mockOutput.length).toBe(0);

      // 恢复原始值
      Object.defineProperty(process.env, 'NODE_ENV', {
        value: originalEnv,
        writable: true,
        configurable: true,
      });
    });

    it('INFO、WARN、ERROR日志总是显示', () => {
      mockOutput = [];
      logger.info('信息');
      logger.warn('警告');
      logger.error('错误');
      expect(mockOutput.length).toBe(3);
    });
  });

  describe('真实场景模拟', () => {
    it('模拟OpenRouter客户端初始化', () => {
      const apiKey = 'sk-or-v1-a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0';
      logger.debug('OpenRouterClient 初始化', {
        apiKey,
        source: 'env-variable',
      });
      const output = mockOutput[0];
      expect(output).not.toContain(apiKey);
      expect(output).toContain('***');
    });

    it('模拟AI对话日志', () => {
      logger.info('AI对话', {
        conversationId: 'conv-123',
        userMessage: '帮我创建一个项目',
        context: {
          userId: 'user-456',
          token: 'jwt-token-abcdefgh',
        },
      });
      const output = mockOutput[0];
      expect(output).toContain('conv-123');
      expect(output).toContain('帮我创建一个项目');
      expect(output).toContain('user-456');
      expect(output).not.toContain('jwt-token-abcdefgh');
    });

    it('模拟API错误日志', () => {
      const error = new Error('API调用失败: 401 Unauthorized');
      logger.error('OpenRouter API错误', {
        endpoint: '/api/v1/chat/completions',
        status: 401,
        headers: {
          authorization: 'Bearer sk-secret-key-123456',
        },
        error,
      });
      const output = mockOutput[0];
      expect(output).toContain('401');
      expect(output).toContain('/api/v1/chat/completions');
      expect(output).not.toContain('sk-secret-key-123456');
    });
  });
});
