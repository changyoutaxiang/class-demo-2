import { describe, it, expect, beforeEach } from 'vitest';
import {
  APIError,
  ErrorCode,
  createAPIError,
  handleAPIError,
} from './api-errors';

describe('APIError', () => {
  describe('基础错误创建', () => {
    it('应该创建带有默认消息的错误', () => {
      const error = new APIError(ErrorCode.UNAUTHORIZED);
      
      expect(error.code).toBe(ErrorCode.UNAUTHORIZED);
      expect(error.statusCode).toBe(401);
      expect(error.message).toBe('未授权，请先登录');
      expect(error.requestId).toBeDefined();
      expect(error.timestamp).toBeDefined();
    });

    it('应该创建带有自定义消息的错误', () => {
      const customMessage = '自定义错误信息';
      const error = new APIError(ErrorCode.FORBIDDEN, customMessage);
      
      expect(error.message).toBe(customMessage);
      expect(error.code).toBe(ErrorCode.FORBIDDEN);
    });

    it('应该包含详细信息', () => {
      const details = { field: 'email', reason: '格式不正确' };
      const error = new APIError(ErrorCode.INVALID_INPUT, undefined, details);
      
      expect(error.details).toEqual(details);
    });

    it('每个错误应该有唯一的requestId', () => {
      const error1 = new APIError(ErrorCode.UNAUTHORIZED);
      const error2 = new APIError(ErrorCode.UNAUTHORIZED);
      
      expect(error1.requestId).not.toBe(error2.requestId);
    });

    it('时间戳应该是有效的ISO格式', () => {
      const error = new APIError(ErrorCode.INTERNAL_SERVER_ERROR);
      const date = new Date(error.timestamp);
      
      expect(date.toString()).not.toBe('Invalid Date');
    });
  });

  describe('状态码映射', () => {
    it('认证错误应该返回401', () => {
      expect(new APIError(ErrorCode.UNAUTHORIZED).statusCode).toBe(401);
      expect(new APIError(ErrorCode.INVALID_TOKEN).statusCode).toBe(401);
      expect(new APIError(ErrorCode.SESSION_EXPIRED).statusCode).toBe(401);
    });

    it('权限错误应该返回403', () => {
      expect(new APIError(ErrorCode.FORBIDDEN).statusCode).toBe(403);
      expect(new APIError(ErrorCode.INSUFFICIENT_PERMISSIONS).statusCode).toBe(403);
    });

    it('资源不存在应该返回404', () => {
      expect(new APIError(ErrorCode.RESOURCE_NOT_FOUND).statusCode).toBe(404);
      expect(new APIError(ErrorCode.PROJECT_NOT_FOUND).statusCode).toBe(404);
      expect(new APIError(ErrorCode.TASK_NOT_FOUND).statusCode).toBe(404);
    });

    it('验证错误应该返回400', () => {
      expect(new APIError(ErrorCode.VALIDATION_ERROR).statusCode).toBe(400);
      expect(new APIError(ErrorCode.INVALID_INPUT).statusCode).toBe(400);
      expect(new APIError(ErrorCode.MISSING_REQUIRED_FIELD).statusCode).toBe(400);
    });

    it('业务逻辑错误应该返回422', () => {
      expect(new APIError(ErrorCode.DUPLICATE_RESOURCE).statusCode).toBe(422);
      expect(new APIError(ErrorCode.CONSTRAINT_VIOLATION).statusCode).toBe(422);
    });

    it('服务器错误应该返回500', () => {
      expect(new APIError(ErrorCode.INTERNAL_SERVER_ERROR).statusCode).toBe(500);
      expect(new APIError(ErrorCode.DATABASE_ERROR).statusCode).toBe(500);
    });

    it('外部API错误应该返回502', () => {
      expect(new APIError(ErrorCode.EXTERNAL_API_ERROR).statusCode).toBe(502);
    });

    it('服务不可用应该返回503', () => {
      expect(new APIError(ErrorCode.SERVICE_UNAVAILABLE).statusCode).toBe(503);
    });
  });

  describe('toJSON 序列化', () => {
    it('应该返回正确的JSON结构', () => {
      const error = new APIError(
        ErrorCode.VALIDATION_ERROR,
        '验证失败',
        { field: 'name' }
      );
      
      const json = error.toJSON();
      
      expect(json).toHaveProperty('code');
      expect(json).toHaveProperty('message');
      expect(json).toHaveProperty('details');
      expect(json).toHaveProperty('timestamp');
      expect(json).toHaveProperty('requestId');
      
      expect(json.code).toBe(ErrorCode.VALIDATION_ERROR);
      expect(json.message).toBe('验证失败');
      expect(json.details).toEqual({ field: 'name' });
    });

    it('没有details时应该是undefined', () => {
      const error = new APIError(ErrorCode.UNAUTHORIZED);
      const json = error.toJSON();
      
      expect(json.details).toBeUndefined();
    });
  });

  describe('toResponse NextResponse创建', () => {
    it('应该创建正确的NextResponse', async () => {
      const error = new APIError(ErrorCode.FORBIDDEN, '无权访问');
      const response = error.toResponse();
      
      expect(response.status).toBe(403);
      
      const body = await response.json();
      expect(body.success).toBe(false);
      expect(body.error).toHaveProperty('code');
      expect(body.error.code).toBe(ErrorCode.FORBIDDEN);
    });

    it('响应体应该包含完整错误信息', async () => {
      const error = new APIError(
        ErrorCode.INVALID_INPUT,
        '输入无效',
        { field: 'email' }
      );
      const response = error.toResponse();
      const body = await response.json();
      
      expect(body.error.message).toBe('输入无效');
      expect(body.error.details).toEqual({ field: 'email' });
      expect(body.error.requestId).toBeDefined();
    });
  });
});

describe('createAPIError 工厂函数', () => {
  describe('unauthorized', () => {
    it('应该创建未授权错误', () => {
      const error = createAPIError.unauthorized();
      
      expect(error.code).toBe(ErrorCode.UNAUTHORIZED);
      expect(error.statusCode).toBe(401);
    });

    it('应该接受自定义消息', () => {
      const error = createAPIError.unauthorized('Token已过期');
      
      expect(error.message).toBe('Token已过期');
    });
  });

  describe('forbidden', () => {
    it('应该创建禁止访问错误', () => {
      const error = createAPIError.forbidden('权限不足');
      
      expect(error.code).toBe(ErrorCode.FORBIDDEN);
      expect(error.message).toBe('权限不足');
    });
  });

  describe('notFound', () => {
    it('应该根据资源类型创建404错误', () => {
      const projectError = createAPIError.notFound('project', 'proj-123');
      expect(projectError.code).toBe(ErrorCode.PROJECT_NOT_FOUND);
      expect(projectError.details?.id).toBe('proj-123');
      
      const taskError = createAPIError.notFound('task', 'task-456');
      expect(taskError.code).toBe(ErrorCode.TASK_NOT_FOUND);
      
      const notebookError = createAPIError.notFound('notebook');
      expect(notebookError.code).toBe(ErrorCode.NOTEBOOK_NOT_FOUND);
    });
  });

  describe('validation', () => {
    it('应该创建验证错误', () => {
      const error = createAPIError.validation('数据格式错误', {
        fields: ['name', 'email'],
      });
      
      expect(error.code).toBe(ErrorCode.VALIDATION_ERROR);
      expect(error.message).toBe('数据格式错误');
      expect(error.details?.fields).toEqual(['name', 'email']);
    });
  });

  describe('invalidInput', () => {
    it('应该创建包含字段信息的错误', () => {
      const error = createAPIError.invalidInput('email', '格式不正确');
      
      expect(error.code).toBe(ErrorCode.INVALID_INPUT);
      expect(error.message).toContain('email');
      expect(error.message).toContain('格式不正确');
      expect(error.details?.field).toBe('email');
      expect(error.details?.reason).toBe('格式不正确');
    });
  });

  describe('missingField', () => {
    it('应该创建缺少字段错误', () => {
      const error = createAPIError.missingField('name');
      
      expect(error.code).toBe(ErrorCode.MISSING_REQUIRED_FIELD);
      expect(error.message).toContain('name');
      expect(error.details?.field).toBe('name');
    });
  });

  describe('duplicate', () => {
    it('应该创建重复资源错误', () => {
      const error = createAPIError.duplicate('项目', 'name');
      
      expect(error.code).toBe(ErrorCode.DUPLICATE_RESOURCE);
      expect(error.message).toContain('项目');
      expect(error.details?.resource).toBe('项目');
      expect(error.details?.field).toBe('name');
    });
  });

  describe('database', () => {
    it('应该创建数据库错误', () => {
      const error = createAPIError.database('连接失败', { host: 'localhost' });
      
      expect(error.code).toBe(ErrorCode.DATABASE_ERROR);
      expect(error.message).toBe('连接失败');
      expect(error.details?.host).toBe('localhost');
    });
  });

  describe('internal', () => {
    it('应该创建内部服务器错误', () => {
      const error = createAPIError.internal('未知错误');
      
      expect(error.code).toBe(ErrorCode.INTERNAL_SERVER_ERROR);
      expect(error.statusCode).toBe(500);
    });
  });

  describe('externalAPI', () => {
    it('应该创建外部API错误', () => {
      const error = createAPIError.externalAPI('OpenAI', '连接超时');
      
      expect(error.code).toBe(ErrorCode.EXTERNAL_API_ERROR);
      expect(error.message).toContain('OpenAI');
      expect(error.message).toContain('连接超时');
      expect(error.details?.service).toBe('OpenAI');
    });
  });
});

describe('handleAPIError 错误处理中间件', () => {
  it('应该直接返回APIError', async () => {
    const error = createAPIError.unauthorized();
    const response = handleAPIError(error);
    
    expect(response.status).toBe(401);
    
    const body = await response.json();
    expect(body.success).toBe(false);
    expect(body.error.code).toBe(ErrorCode.UNAUTHORIZED);
  });

  it('应该处理Supabase unique_violation错误', async () => {
    const supabaseError = {
      code: '23505',
      message: 'duplicate key value',
      details: 'Key (email) already exists',
    };
    
    const response = handleAPIError(supabaseError);
    expect(response.status).toBe(422);
    
    const body = await response.json();
    expect(body.error.code).toBe(ErrorCode.DUPLICATE_RESOURCE);
  });

  it('应该处理Supabase foreign_key_violation错误', async () => {
    const supabaseError = {
      code: '23503',
      message: 'foreign key violation',
    };
    
    const response = handleAPIError(supabaseError);
    expect(response.status).toBe(400);
    
    const body = await response.json();
    expect(body.error.code).toBe(ErrorCode.VALIDATION_ERROR);
  });

  it('应该处理Supabase undefined_table错误', async () => {
    const supabaseError = {
      code: '42P01',
      message: 'relation does not exist',
    };
    
    const response = handleAPIError(supabaseError);
    expect(response.status).toBe(500);
    
    const body = await response.json();
    expect(body.error.code).toBe(ErrorCode.DATABASE_ERROR);
  });

  it('应该处理其他Supabase错误', async () => {
    const supabaseError = {
      code: '22P02',
      message: 'invalid text representation',
      details: 'invalid input syntax',
    };
    
    const response = handleAPIError(supabaseError);
    expect(response.status).toBe(500);
  });

  it('应该处理标准Error对象', async () => {
    const error = new Error('Something went wrong');
    const response = handleAPIError(error);
    
    expect(response.status).toBe(500);
    
    const body = await response.json();
    expect(body.error.code).toBe(ErrorCode.INTERNAL_SERVER_ERROR);
    expect(body.error.message).toContain('Something went wrong');
  });

  it('应该处理未知错误类型', async () => {
    const response = handleAPIError('string error');
    
    expect(response.status).toBe(500);
    
    const body = await response.json();
    expect(body.error.code).toBe(ErrorCode.INTERNAL_SERVER_ERROR);
  });

  it('应该处理null/undefined错误', async () => {
    const response1 = handleAPIError(null);
    const response2 = handleAPIError(undefined);
    
    expect(response1.status).toBe(500);
    expect(response2.status).toBe(500);
  });
});

describe('错误消息本地化', () => {
  it('所有错误码都应该有中文消息', () => {
    const errorCodes = Object.values(ErrorCode);
    
    errorCodes.forEach((code) => {
      const error = new APIError(code as ErrorCode);
      expect(error.message).toBeTruthy();
      expect(error.message.length).toBeGreaterThan(0);
    });
  });
});
