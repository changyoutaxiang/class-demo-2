/**
 * Logger 工具单元测试
 * 
 * 测试覆盖：
 * - 敏感信息脱敏（API密钥、密码、邮箱、手机等）
 * - 日志级别（DEBUG, INFO, WARN, ERROR）
 * - 配置选项（enableDebug, enableSanitization等）
 * - 上下文日志器
 * - 长字符串截断
 * - 循环引用处理
 * - Error对象处理
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { logger, configureLogger, LogLevel } from './logger';

describe('Logger 工具', () => {
  // 保存原始console方法
  const originalConsole = {
    log: console.log,
    warn: console.warn,
    error: console.error,
  };

  // Mock console方法
  let consoleLogSpy: ReturnType<typeof vi.spyOn>;
  let consoleWarnSpy: ReturnType<typeof vi.spyOn>;
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    // 创建spy但不改变行为
    consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    // 重置配置为默认值
    configureLogger({
      enableDebug: true,
      enableSanitization: true,
      maxStringLength: 500,
      includeTimestamp: false, // 关闭时间戳以便测试
      includeLocation: false, // 关闭位置以便测试
    });
  });

  afterEach(() => {
    // 恢复spy
    consoleLogSpy.mockRestore();
    consoleWarnSpy.mockRestore();
    consoleErrorSpy.mockRestore();
  });

  describe('敏感信息脱敏', () => {
    describe('API密钥脱敏', () => {
      it('应该脱敏apiKey字段', () => {
        const data = { apiKey: 'sk-1234567890abcdef' };
        logger.info('测试', data);

        expect(consoleLogSpy).toHaveBeenCalled();
        const args = consoleLogSpy.mock.calls[0];
        const loggedData = JSON.stringify(args);
        
        // 不应该包含原始密钥
        expect(loggedData).not.toContain('sk-1234567890abcdef');
        // 应该包含脱敏标记
        expect(loggedData).toContain('***');
      });

      it('应该脱敏api_key字段', () => {
        const data = { api_key: 'secret-key-12345' };
        logger.info('测试', data);

        const args = consoleLogSpy.mock.calls[0];
        const loggedData = JSON.stringify(args);
        
        expect(loggedData).not.toContain('secret-key-12345');
        expect(loggedData).toContain('***');
      });

      it('应该脱敏secret字段', () => {
        const data = { secret: 'my-secret-value' };
        logger.info('测试', data);

        const args = consoleLogSpy.mock.calls[0];
        const loggedData = JSON.stringify(args);
        
        expect(loggedData).not.toContain('my-secret-value');
        expect(loggedData).toContain('***');
      });
    });

    describe('Token脱敏', () => {
      it('应该脱敏token字段', () => {
        const data = { token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9' };
        logger.info('测试', data);

        const args = consoleLogSpy.mock.calls[0];
        const loggedData = JSON.stringify(args);
        
        expect(loggedData).not.toContain('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9');
        expect(loggedData).toContain('***');
      });

      it('应该脱敏accessToken字段', () => {
        const data = { accessToken: 'access-token-value' };
        logger.info('测试', data);

        const args = consoleLogSpy.mock.calls[0];
        const loggedData = JSON.stringify(args);
        
        expect(loggedData).not.toContain('access-token-value');
      });

      it('应该脱敏authorization字段', () => {
        const data = { authorization: 'Bearer token-12345' };
        logger.info('测试', data);

        const args = consoleLogSpy.mock.calls[0];
        const loggedData = JSON.stringify(args);
        
        expect(loggedData).not.toContain('Bearer token-12345');
      });
    });

    describe('密码脱敏', () => {
      it('应该脱敏password字段', () => {
        const data = { password: 'my-password-123' };
        logger.info('测试', data);

        const args = consoleLogSpy.mock.calls[0];
        const loggedData = JSON.stringify(args);
        
        expect(loggedData).not.toContain('my-password-123');
        expect(loggedData).toContain('***');
      });

      it('应该脱敏短密码', () => {
        const data = { password: '123456' };
        logger.info('测试', data);

        const args = consoleLogSpy.mock.calls[0];
        const loggedData = JSON.stringify(args);
        
        expect(loggedData).not.toContain('123456');
        expect(loggedData).toContain('***');
      });
    });

    describe('邮箱脱敏', () => {
      it('应该脱敏邮箱地址但保留域名', () => {
        const data = { email: 'test@example.com' };
        logger.info('测试', data);

        const args = consoleLogSpy.mock.calls[0];
        const loggedData = JSON.stringify(args);
        
        // 不应该包含完整邮箱
        expect(loggedData).not.toContain('test@example.com');
        // 应该保留域名
        expect(loggedData).toContain('example.com');
        // 应该有脱敏标记
        expect(loggedData).toContain('***');
      });

      it('应该处理无效邮箱', () => {
        const data = { email: 'invalid-email' };
        logger.info('测试', data);

        const args = consoleLogSpy.mock.calls[0];
        const loggedData = JSON.stringify(args);
        
        expect(loggedData).toContain('***');
      });
    });

    describe('手机号脱敏', () => {
      it('应该脱敏手机号但保留前后几位', () => {
        const data = { phone: '13812345678' };
        logger.info('测试', data);

        const args = consoleLogSpy.mock.calls[0];
        const loggedData = JSON.stringify(args);
        
        // 不应该包含完整手机号
        expect(loggedData).not.toContain('13812345678');
        // 应该有脱敏标记
        expect(loggedData).toContain('***');
      });

      it('应该处理带格式的手机号', () => {
        const data = { phoneNumber: '+86 138-1234-5678' };
        logger.info('测试', data);

        const args = consoleLogSpy.mock.calls[0];
        const loggedData = JSON.stringify(args);
        
        expect(loggedData).toContain('***');
      });
    });

    describe('嵌套对象脱敏', () => {
      it('应该脱敏嵌套对象中的敏感字段', () => {
        const data = {
          user: {
            name: 'Test User',
            password: 'secret123',
            profile: {
              email: 'user@example.com',
              apiKey: 'sk-test-key'
            }
          }
        };
        logger.info('测试', data);

        const args = consoleLogSpy.mock.calls[0];
        const loggedData = JSON.stringify(args);
        
        // 非敏感信息应该保留
        expect(loggedData).toContain('Test User');
        // 敏感信息应该被脱敏
        expect(loggedData).not.toContain('secret123');
        expect(loggedData).not.toContain('sk-test-key');
        expect(loggedData).not.toContain('user@example.com');
      });

      it('应该脱敏数组中的敏感字段', () => {
        const data = {
          users: [
            { name: 'User1', token: 'token-1' },
            { name: 'User2', token: 'token-2' }
          ]
        };
        logger.info('测试', data);

        const args = consoleLogSpy.mock.calls[0];
        const loggedData = JSON.stringify(args);
        
        expect(loggedData).toContain('User1');
        expect(loggedData).toContain('User2');
        expect(loggedData).not.toContain('token-1');
        expect(loggedData).not.toContain('token-2');
      });
    });
  });

  describe('日志级别', () => {
    it('DEBUG级别应该在启用时输出', () => {
      configureLogger({ enableDebug: true });
      logger.debug('调试信息');

      expect(consoleLogSpy).toHaveBeenCalled();
      const args = consoleLogSpy.mock.calls[0];
      expect(args.join(' ')).toContain('DEBUG');
    });

    it('DEBUG级别应该在禁用时不输出', () => {
      configureLogger({ enableDebug: false });
      logger.debug('调试信息');

      expect(consoleLogSpy).not.toHaveBeenCalled();
    });

    it('INFO级别应该正常输出', () => {
      logger.info('信息日志');

      expect(consoleLogSpy).toHaveBeenCalled();
      const args = consoleLogSpy.mock.calls[0];
      expect(args.join(' ')).toContain('INFO');
    });

    it('WARN级别应该使用console.warn', () => {
      logger.warn('警告信息');

      expect(consoleWarnSpy).toHaveBeenCalled();
      const args = consoleWarnSpy.mock.calls[0];
      expect(args.join(' ')).toContain('WARN');
    });

    it('ERROR级别应该使用console.error', () => {
      logger.error('错误信息');

      expect(consoleErrorSpy).toHaveBeenCalled();
      const args = consoleErrorSpy.mock.calls[0];
      expect(args.join(' ')).toContain('ERROR');
    });
  });

  describe('配置选项', () => {
    it('应该支持禁用脱敏（测试环境）', () => {
      configureLogger({ enableSanitization: false });
      
      const data = { apiKey: 'sk-test-key' };
      logger.info('测试', data);

      const args = consoleLogSpy.mock.calls[0];
      const loggedData = JSON.stringify(args);
      
      // 禁用脱敏时应该看到原始值
      expect(loggedData).toContain('sk-test-key');
    });

    it('应该支持配置最大字符串长度', () => {
      configureLogger({ maxStringLength: 50 });
      
      const longString = 'a'.repeat(100);
      logger.info('测试', { data: longString });

      const args = consoleLogSpy.mock.calls[0];
      const loggedData = JSON.stringify(args);
      
      // 应该被截断
      expect(loggedData).toContain('截断');
      expect(loggedData).toContain('hash:');
    });

    it('应该支持启用时间戳', () => {
      configureLogger({ includeTimestamp: true });
      
      logger.info('测试');

      const args = consoleLogSpy.mock.calls[0];
      const loggedString = args.join(' ');
      
      // 应该包含ISO时间戳格式
      expect(loggedString).toMatch(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
    });
  });

  describe('特殊值处理', () => {
    it('应该处理null和undefined', () => {
      logger.info('测试', { a: null, b: undefined });

      expect(consoleLogSpy).toHaveBeenCalled();
      const args = consoleLogSpy.mock.calls[0];
      const loggedData = JSON.stringify(args);
      
      expect(loggedData).toContain('null');
    });

    it('应该处理循环引用', () => {
      const obj: any = { name: 'test' };
      obj.self = obj; // 创建循环引用
      
      logger.info('测试', obj);

      expect(consoleLogSpy).toHaveBeenCalled();
      const args = consoleLogSpy.mock.calls[0];
      const loggedData = JSON.stringify(args);
      
      expect(loggedData).toContain('循环引用');
    });

    it('应该处理深层嵌套（防止堆栈溢出）', () => {
      let deepObj: any = { level: 0 };
      for (let i = 1; i <= 15; i++) {
        deepObj = { level: i, nested: deepObj };
      }
      
      logger.info('测试', deepObj);

      expect(consoleLogSpy).toHaveBeenCalled();
      const args = consoleLogSpy.mock.calls[0];
      const loggedData = JSON.stringify(args);
      
      expect(loggedData).toContain('深度超限');
    });

    it('应该正确处理Error对象', () => {
      const error = new Error('测试错误');
      error.name = 'TestError';
      
      logger.error('发生错误', error);

      expect(consoleErrorSpy).toHaveBeenCalled();
      const args = consoleErrorSpy.mock.calls[0];
      const loggedData = JSON.stringify(args);
      
      expect(loggedData).toContain('TestError');
      expect(loggedData).toContain('测试错误');
    });

    it('应该脱敏Error对象中的敏感字段', () => {
      const error: any = new Error('API错误');
      error.apiKey = 'sk-secret-key';
      error.token = 'bearer-token';
      
      logger.error('API调用失败', error);

      expect(consoleErrorSpy).toHaveBeenCalled();
      const args = consoleErrorSpy.mock.calls[0];
      const loggedData = JSON.stringify(args);
      
      expect(loggedData).not.toContain('sk-secret-key');
      expect(loggedData).not.toContain('bearer-token');
      expect(loggedData).toContain('***');
    });

    it('应该处理Date对象', () => {
      const date = new Date('2024-01-01T00:00:00Z');
      logger.info('测试', { timestamp: date });

      expect(consoleLogSpy).toHaveBeenCalled();
      // Date对象应该被保留
    });

    it('应该处理RegExp对象', () => {
      const regex = /test/gi;
      logger.info('测试', { pattern: regex });

      expect(consoleLogSpy).toHaveBeenCalled();
      // RegExp对象应该被保留
    });
  });

  describe('上下文日志器', () => {
    it('应该创建带上下文的日志器', () => {
      const contextLogger = logger.withContext({ userId: '123', feature: 'test' });
      contextLogger.info('操作日志');

      expect(consoleLogSpy).toHaveBeenCalled();
      const args = consoleLogSpy.mock.calls[0];
      const loggedData = JSON.stringify(args);
      
      expect(loggedData).toContain('123');
      expect(loggedData).toContain('test');
      expect(loggedData).toContain('操作日志');
    });

    it('上下文日志器应该脱敏敏感信息', () => {
      const contextLogger = logger.withContext({ 
        userId: '123', 
        apiKey: 'sk-secret' 
      });
      contextLogger.info('操作日志');

      expect(consoleLogSpy).toHaveBeenCalled();
      const args = consoleLogSpy.mock.calls[0];
      const loggedData = JSON.stringify(args);
      
      expect(loggedData).toContain('123');
      expect(loggedData).not.toContain('sk-secret');
      expect(loggedData).toContain('***');
    });

    it('上下文日志器应该支持所有日志级别', () => {
      const contextLogger = logger.withContext({ feature: 'test' });
      
      configureLogger({ enableDebug: true });
      contextLogger.debug('调试');
      expect(consoleLogSpy).toHaveBeenCalled();
      consoleLogSpy.mockClear();
      
      contextLogger.info('信息');
      expect(consoleLogSpy).toHaveBeenCalled();
      consoleLogSpy.mockClear();
      
      contextLogger.warn('警告');
      expect(consoleWarnSpy).toHaveBeenCalled();
      consoleWarnSpy.mockClear();
      
      contextLogger.error('错误');
      expect(consoleErrorSpy).toHaveBeenCalled();
    });
  });

  describe('手动脱敏方法', () => {
    it('应该提供手动脱敏方法', () => {
      const data = {
        username: 'testuser',
        password: 'secret123',
        apiKey: 'sk-test-key'
      };
      
      const sanitized = logger.sanitize(data);
      
      expect(sanitized.username).toBe('testuser');
      expect(sanitized.password).not.toBe('secret123');
      expect(sanitized.apiKey).not.toBe('sk-test-key');
      expect(sanitized.password).toContain('***');
      expect(sanitized.apiKey).toContain('***');
    });

    it('手动脱敏应该处理复杂对象', () => {
      const data = {
        user: {
          email: 'test@example.com',
          profile: {
            phone: '13812345678',
            settings: {
              token: 'bearer-token'
            }
          }
        }
      };
      
      const sanitized = logger.sanitize(data);
      
      expect(sanitized.user.email).not.toBe('test@example.com');
      expect(sanitized.user.profile.phone).not.toBe('13812345678');
      expect(sanitized.user.profile.settings.token).not.toBe('bearer-token');
    });
  });

  describe('性能和边界情况', () => {
    it('应该能处理大量数据', () => {
      const largeArray = Array(1000).fill({ name: 'test', value: 123 });
      
      expect(() => {
        logger.info('大数据', largeArray);
      }).not.toThrow();
      
      expect(consoleLogSpy).toHaveBeenCalled();
    });

    it('应该能处理空对象', () => {
      logger.info('空对象', {});
      
      expect(consoleLogSpy).toHaveBeenCalled();
    });

    it('应该能处理空数组', () => {
      logger.info('空数组', []);
      
      expect(consoleLogSpy).toHaveBeenCalled();
    });

    it('应该能处理混合类型参数', () => {
      logger.info('混合参数', 'string', 123, true, null, undefined, { key: 'value' }, ['a', 'b']);
      
      expect(consoleLogSpy).toHaveBeenCalled();
      const args = consoleLogSpy.mock.calls[0];
      expect(args.length).toBeGreaterThan(5);
    });
  });
});
