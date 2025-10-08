/**
 * OpenRouter 客户端单元测试
 * 
 * 测试覆盖：
 * - chat 方法调用
 * - 项目分解 (decomposeProject)
 * - 风险分析 (analyzeProjectRisk)
 * - 报告生成 (generateReport)
 * - 错误处理
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { OpenRouterClient } from './client';
import * as modelClient from '@/lib/ai/model-client';

// Mock model-client 模块
vi.mock('@/lib/ai/model-client', () => ({
  callAIModel: vi.fn(),
  parseAIResponse: vi.fn(),
  generateProjectDecomposePrompt: vi.fn(),
}));

describe('OpenRouterClient', () => {
  let client: OpenRouterClient;
  let mockCallAIModel: ReturnType<typeof vi.fn>;
  let mockParseAIResponse: ReturnType<typeof vi.fn>;
  let mockGeneratePrompt: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    client = new OpenRouterClient();
    
    // 获取 mock 函数引用
    mockCallAIModel = vi.mocked(modelClient.callAIModel);
    mockParseAIResponse = vi.mocked(modelClient.parseAIResponse);
    mockGeneratePrompt = vi.mocked(modelClient.generateProjectDecomposePrompt);
    
    // 清除之前的调用记录
    mockCallAIModel.mockClear();
    mockParseAIResponse.mockClear();
    mockGeneratePrompt.mockClear();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('chat 方法', () => {
    it('应该成功调用AI模型并返回内容', async () => {
      const mockResponse = '这是AI的回复内容';
      mockCallAIModel.mockResolvedValue(mockResponse);

      const messages = [
        { role: 'user', content: '你好' }
      ];

      const result = await client.chat(messages);

      expect(mockCallAIModel).toHaveBeenCalledTimes(1);
      expect(mockCallAIModel).toHaveBeenCalledWith(
        messages,
        expect.objectContaining({
          temperature: 0.7,
          max_tokens: 2000,
          modelType: 'flagship'
        })
      );
      expect(result).toBe(mockResponse);
    });

    it('应该支持自定义模型类型', async () => {
      const mockResponse = '快速响应';
      mockCallAIModel.mockResolvedValue(mockResponse);

      const messages = [
        { role: 'user', content: '简单问题' }
      ];

      await client.chat(messages, 'fast');

      expect(mockCallAIModel).toHaveBeenCalledWith(
        messages,
        expect.objectContaining({
          modelType: 'fast'
        })
      );
    });

    it('应该正确格式化消息', async () => {
      mockCallAIModel.mockResolvedValue('响应');

      const messages = [
        { role: 'system', content: '系统提示' },
        { role: 'user', content: '用户消息' }
      ];

      await client.chat(messages);

      const calledMessages = mockCallAIModel.mock.calls[0][0];
      expect(calledMessages).toHaveLength(2);
      expect(calledMessages[0]).toMatchObject({
        role: 'system',
        content: '系统提示'
      });
      expect(calledMessages[1]).toMatchObject({
        role: 'user',
        content: '用户消息'
      });
    });

    it('应该处理API错误', async () => {
      const mockError = new Error('API调用失败');
      mockCallAIModel.mockRejectedValue(mockError);

      const messages = [
        { role: 'user', content: '测试' }
      ];

      await expect(client.chat(messages)).rejects.toThrow('API调用失败');
    });

    it('应该记录错误日志', async () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const mockError = new Error('网络错误');
      mockCallAIModel.mockRejectedValue(mockError);

      const messages = [{ role: 'user', content: '测试' }];

      try {
        await client.chat(messages);
      } catch (error) {
        // 预期会抛出错误
      }

      expect(consoleErrorSpy).toHaveBeenCalled();
      consoleErrorSpy.mockRestore();
    });
  });

  describe('decomposeProject 方法', () => {
    it('应该成功分解项目并返回结构化数据', async () => {
      const mockDecomposition = {
        project_name: '测试项目',
        description: '项目描述',
        tasks: [
          {
            title: '任务1',
            description: '任务描述',
            estimated_duration: '3天',
            priority: '高'
          }
        ],
        milestones: [
          {
            name: '里程碑1',
            date: '2024-12-31',
            deliverables: ['交付物1']
          }
        ]
      };

      mockGeneratePrompt.mockReturnValue('生成的提示词');
      mockCallAIModel.mockResolvedValue('AI响应内容');
      mockParseAIResponse.mockReturnValue(mockDecomposition);

      const result = await client.decomposeProject(
        '测试项目',
        '这是一个测试项目',
        '完成所有功能',
        '2个月'
      );

      // 验证调用流程
      expect(mockGeneratePrompt).toHaveBeenCalledWith(
        '测试项目',
        '这是一个测试项目',
        '完成所有功能',
        '2个月'
      );

      expect(mockCallAIModel).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            role: 'system',
            content: expect.stringContaining('项目管理助手')
          }),
          expect.objectContaining({
            role: 'user',
            content: '生成的提示词'
          })
        ]),
        expect.objectContaining({
          modelType: 'reasoning'
        })
      );

      expect(mockParseAIResponse).toHaveBeenCalledWith('AI响应内容');
      expect(result).toEqual(mockDecomposition);
    });

    it('应该处理AI响应解析失败', async () => {
      mockGeneratePrompt.mockReturnValue('提示词');
      mockCallAIModel.mockResolvedValue('AI响应');
      mockParseAIResponse.mockReturnValue(null);

      await expect(
        client.decomposeProject('项目', '描述', '目标')
      ).rejects.toThrow('Failed to parse AI response');
    });

    it('应该支持不提供估计时长', async () => {
      const mockDecomposition = { tasks: [] };
      mockGeneratePrompt.mockReturnValue('提示词');
      mockCallAIModel.mockResolvedValue('响应');
      mockParseAIResponse.mockReturnValue(mockDecomposition);

      await client.decomposeProject('项目', '描述', '目标');

      expect(mockGeneratePrompt).toHaveBeenCalledWith(
        '项目',
        '描述',
        '目标',
        undefined
      );
    });

    it('应该在失败时记录错误', async () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const mockError = new Error('分解失败');
      mockGeneratePrompt.mockReturnValue('提示词');
      mockCallAIModel.mockRejectedValue(mockError);

      try {
        await client.decomposeProject('项目', '描述', '目标');
      } catch (error) {
        // 预期会抛出错误
      }

      expect(consoleErrorSpy).toHaveBeenCalled();
      consoleErrorSpy.mockRestore();
    });
  });

  describe('analyzeProjectRisk 方法', () => {
    it('应该成功分析项目风险', async () => {
      const mockRiskAnalysis = {
        risk_level: 'medium',
        risks: [
          {
            type: '进度风险',
            description: '时间紧迫',
            impact: '可能延期',
            suggestion: '增加资源'
          }
        ],
        recommendations: ['建议1', '建议2']
      };

      mockCallAIModel.mockResolvedValue('AI风险分析响应');
      mockParseAIResponse.mockReturnValue(mockRiskAnalysis);

      const projectData = {
        name: '测试项目',
        deadline: '2024-12-31',
        progress: 0.3
      };

      const result = await client.analyzeProjectRisk(projectData);

      // 验证调用
      expect(mockCallAIModel).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            role: 'system',
            content: expect.stringContaining('风险分析专家')
          }),
          expect.objectContaining({
            role: 'user',
            content: expect.stringContaining(JSON.stringify(projectData, null, 2))
          })
        ]),
        expect.objectContaining({
          modelType: 'reasoning'
        })
      );

      expect(result).toEqual(mockRiskAnalysis);
    });

    it('应该处理空的项目数据', async () => {
      mockCallAIModel.mockResolvedValue('响应');
      mockParseAIResponse.mockReturnValue({ risk_level: 'low', risks: [] });

      await client.analyzeProjectRisk({});

      expect(mockCallAIModel).toHaveBeenCalled();
    });

    it('应该处理解析失败', async () => {
      mockCallAIModel.mockResolvedValue('响应');
      mockParseAIResponse.mockReturnValue(null);

      await expect(
        client.analyzeProjectRisk({ name: '项目' })
      ).rejects.toThrow('Failed to parse AI response');
    });

    it('应该在调用失败时抛出错误', async () => {
      const mockError = new Error('API错误');
      mockCallAIModel.mockRejectedValue(mockError);

      await expect(
        client.analyzeProjectRisk({ name: '项目' })
      ).rejects.toThrow('API错误');
    });
  });

  describe('generateReport 方法', () => {
    it('应该成功生成周报', async () => {
      const mockReport = `# 项目周报\n\n## 本周完成\n- 任务1\n- 任务2\n\n## 下周计划\n- 任务3`;
      mockCallAIModel.mockResolvedValue(mockReport);

      const projectData = {
        name: '测试项目',
        tasks: [
          { title: '任务1', status: '完成' },
          { title: '任务2', status: '进行中' }
        ]
      };

      const result = await client.generateReport(projectData, 'weekly');

      expect(mockCallAIModel).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            role: 'system',
            content: expect.stringContaining('报告撰写专家')
          }),
          expect.objectContaining({
            role: 'user',
            content: expect.stringContaining('周报')
          })
        ]),
        expect.objectContaining({
          modelType: 'fast'
        })
      );

      expect(result).toBe(mockReport);
    });

    it('应该成功生成月报', async () => {
      const mockReport = `# 项目月报\n\n## 本月总结\n...`;
      mockCallAIModel.mockResolvedValue(mockReport);

      const result = await client.generateReport({ name: '项目' }, 'monthly');

      expect(mockCallAIModel).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            role: 'user',
            content: expect.stringContaining('月报')
          })
        ]),
        expect.objectContaining({
          modelType: 'fast'
        })
      );

      expect(result).toBe(mockReport);
    });

    it('应该在提示词中包含项目数据', async () => {
      mockCallAIModel.mockResolvedValue('报告内容');

      const projectData = {
        name: '重要项目',
        progress: 0.75,
        budget: 100000
      };

      await client.generateReport(projectData, 'weekly');

      const userMessage = mockCallAIModel.mock.calls[0][0][1];
      expect(userMessage.content).toContain('重要项目');
      expect(userMessage.content).toContain('0.75');
      expect(userMessage.content).toContain('100000');
    });

    it('应该处理API调用失败', async () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const mockError = new Error('生成报告失败');
      mockCallAIModel.mockRejectedValue(mockError);

      await expect(
        client.generateReport({ name: '项目' }, 'weekly')
      ).rejects.toThrow('生成报告失败');

      expect(consoleErrorSpy).toHaveBeenCalled();
      consoleErrorSpy.mockRestore();
    });

    it('应该返回Markdown格式的报告', async () => {
      const markdownReport = `# 报告标题\n\n## 章节\n\n- 列表项`;
      mockCallAIModel.mockResolvedValue(markdownReport);

      const result = await client.generateReport({ name: '项目' }, 'weekly');

      expect(result).toContain('#');
      expect(result).toContain('##');
      expect(result).toContain('-');
    });
  });

  describe('错误处理和边界情况', () => {
    it('应该处理空消息数组', async () => {
      mockCallAIModel.mockResolvedValue('响应');

      await client.chat([]);

      expect(mockCallAIModel).toHaveBeenCalledWith(
        [],
        expect.any(Object)
      );
    });

    it('应该处理非常长的项目描述', async () => {
      const longDescription = 'a'.repeat(10000);
      mockGeneratePrompt.mockReturnValue('提示词');
      mockCallAIModel.mockResolvedValue('响应');
      mockParseAIResponse.mockReturnValue({ tasks: [] });

      await client.decomposeProject('项目', longDescription, '目标');

      expect(mockGeneratePrompt).toHaveBeenCalledWith(
        '项目',
        longDescription,
        '目标',
        undefined
      );
    });

    it('应该处理特殊字符', async () => {
      const specialChars = '项目 "引号" \'单引号\' & < > \n\t';
      mockGeneratePrompt.mockReturnValue('提示词');
      mockCallAIModel.mockResolvedValue('响应');
      mockParseAIResponse.mockReturnValue({ tasks: [] });

      await expect(
        client.decomposeProject(specialChars, specialChars, specialChars)
      ).resolves.toBeDefined();
    });

    it('应该处理网络超时', async () => {
      const timeoutError = new Error('Request timeout');
      mockCallAIModel.mockRejectedValue(timeoutError);

      await expect(
        client.chat([{ role: 'user', content: '测试' }])
      ).rejects.toThrow('Request timeout');
    });

    it('应该处理JSON解析异常', async () => {
      mockCallAIModel.mockResolvedValue('无效的JSON响应');
      mockParseAIResponse.mockImplementation(() => {
        throw new Error('JSON parse error');
      });

      await expect(
        client.analyzeProjectRisk({ name: '项目' })
      ).rejects.toThrow();
    });
  });

  describe('消息格式和参数', () => {
    it('chat方法应该使用正确的默认参数', async () => {
      mockCallAIModel.mockResolvedValue('响应');

      await client.chat([{ role: 'user', content: '测试' }]);

      expect(mockCallAIModel).toHaveBeenCalledWith(
        expect.any(Array),
        expect.objectContaining({
          temperature: 0.7,
          max_tokens: 2000,
          modelType: 'flagship'
        })
      );
    });

    it('decomposeProject应该使用reasoning模型', async () => {
      mockGeneratePrompt.mockReturnValue('提示词');
      mockCallAIModel.mockResolvedValue('响应');
      mockParseAIResponse.mockReturnValue({ tasks: [] });

      await client.decomposeProject('项目', '描述', '目标');

      const options = mockCallAIModel.mock.calls[0][1];
      expect(options.modelType).toBe('reasoning');
    });

    it('analyzeProjectRisk应该使用reasoning模型', async () => {
      mockCallAIModel.mockResolvedValue('响应');
      mockParseAIResponse.mockReturnValue({ risk_level: 'low' });

      await client.analyzeProjectRisk({});

      const options = mockCallAIModel.mock.calls[0][1];
      expect(options.modelType).toBe('reasoning');
    });

    it('generateReport应该使用fast模型', async () => {
      mockCallAIModel.mockResolvedValue('报告内容');

      await client.generateReport({}, 'weekly');

      const options = mockCallAIModel.mock.calls[0][1];
      expect(options.modelType).toBe('fast');
    });

    it('应该正确设置系统提示词', async () => {
      mockCallAIModel.mockResolvedValue('响应');

      await client.chat([{ role: 'user', content: '测试' }]);

      const messages = mockCallAIModel.mock.calls[0][0];
      expect(messages[0]).toMatchObject({
        role: 'user',
        content: '测试'
      });
    });
  });
});
