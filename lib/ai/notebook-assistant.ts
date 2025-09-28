import { OpenRouterClient } from '@/lib/openrouter/client';

const client = new OpenRouterClient();

/**
 * 记事本AI助手服务
 */
export class NotebookAssistant {
  /**
   * 根据内容生成标题
   */
  static async generateTitle(content: string): Promise<string> {
    if (!content || content.trim().length < 10) {
      throw new Error('内容太短，无法生成标题');
    }

    const prompt = `请为以下内容生成简洁准确的标题（不超过20字）：

${content.substring(0, 1000)}

## 标题原则
1. **核心主题**: 提炼最核心的1-2个关键词
2. **简洁性**: 10-20字为宜
3. **可读性**: 无标点、易理解
4. **信息性**: 看标题就能了解内容

## 示例
- 内容: "本周完成了用户登录模块..." → 标题: "用户登录模块开发总结"
- 内容: "产品需求分析..." → 标题: "产品需求分析文档"

直接返回标题，不要其他说明。`;

    try {
      const messages = [
        {
          role: 'user',
          content: prompt
        }
      ];

      const response = await client.chat(messages, 'fast');

      // response is already the content string
      const title = response.trim();
      if (!title) {
        throw new Error('生成标题失败');
      }

      // 清理标题（移除可能的引号等）
      return title.replace(/^["']|["']$/g, '').substring(0, 30);
    } catch (error) {
      console.error('生成标题错误:', error);
      throw new Error('AI生成标题失败，请稍后重试');
    }
  }

  /**
   * 润色文本
   */
  static async polishText(
    text: string,
    style: 'formal' | 'casual' | 'technical' = 'formal'
  ): Promise<string> {
    if (!text || text.trim().length < 10) {
      throw new Error('文本太短，无需润色');
    }

    const styleGuide = {
      formal: '正式书面语，适合专业文档和报告',
      casual: '轻松自然的表达，保持亲和力',
      technical: '技术文档风格，准确专业'
    };

    const prompt = `请将以下文本润色为${styleGuide[style]}：

${text}

## 润色原则
1. **保持原意**: 不改变核心信息
2. **优化表达**: 去除口语化、语气词（如：嗯、啊、那个）
3. **提升流畅度**: 优化句子结构和连贯性
4. **保持结构**: 保留段落和层次
5. **风格统一**: 全文风格一致

## 示例
原文: "嗯，这个项目呢，我觉得可能需要大概3周左右吧"
润色: "该项目预计需要3周时间完成"

直接返回润色后的文本，不要说明。`;

    try {
      const messages = [
        {
          role: 'user',
          content: prompt
        }
      ];

      const response = await client.chat(messages, 'fast');

      // response is already the content string
      const polishedText = response.trim();
      if (!polishedText) {
        throw new Error('润色文本失败');
      }

      return polishedText;
    } catch (error) {
      console.error('润色文本错误:', error);
      throw new Error('AI润色失败，请稍后重试');
    }
  }

  /**
   * 提取文本摘要
   */
  static async generateSummary(content: string, maxLength: number = 200): Promise<string> {
    if (!content || content.trim().length < 50) {
      return content;
    }

    const prompt = `请为以下内容生成一个${maxLength}字以内的摘要：

${content}

要求：
1. 提取关键信息
2. 保持逻辑清晰
3. 使用简洁的语言
4. 直接返回摘要内容`;

    try {
      const messages = [
        {
          role: 'user',
          content: prompt
        }
      ];

      const response = await client.chat(messages, 'fast');

      // response is already the content string
      return response.trim() || content.substring(0, maxLength);
    } catch (error) {
      console.error('生成摘要错误:', error);
      return content.substring(0, maxLength) + '...';
    }
  }
}