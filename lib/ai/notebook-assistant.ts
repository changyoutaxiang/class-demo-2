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
      const title = response.content.trim();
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
      const polishedText = response.content.trim();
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
      return response.content.trim() || content.substring(0, maxLength);
    } catch (error) {
      console.error('生成摘要错误:', error);
      return content.substring(0, maxLength) + '...';
    }
  }

  /**
   * 生成智能标签
   */
  static async generateTags(
    content: string,
    title?: string,
    notebookType?: string
  ): Promise<string[]> {
    if (!content || content.trim().length < 20) {
      throw new Error('内容太短，无法生成标签');
    }

    const typeContext = notebookType ? `文档类型：${notebookType}\n` : '';
    const titleContext = title ? `标题：${title}\n` : '';

    const prompt = `请为以下笔记内容生成3-5个相关标签：

${titleContext}${typeContext}
内容：
${content.substring(0, 2000)}

## 标签生成原则
1. **精准性**: 标签应准确反映内容主题
2. **简洁性**: 每个标签2-6个字，避免过长
3. **实用性**: 选择有助于分类和检索的标签
4. **多样性**: 覆盖不同维度（技术、领域、阶段等）
5. **专业性**: 使用常见的专业术语

## 示例
- 技术文档 → ["React", "前端架构", "组件化", "性能优化"]
- 会议纪要 → ["需求评审", "产品设计", "进度同步"]
- 问题解决 → ["数据库", "SQL优化", "性能问题"]

**直接返回标签列表，用逗号分隔，不要其他说明。**
格式示例：标签1,标签2,标签3`;

    try {
      const messages = [
        {
          role: 'user',
          content: prompt
        }
      ];

      const response = await client.chat(messages, 'fast');

      // 解析返回的标签
      const tagsText = response.content.trim();
      if (!tagsText) {
        throw new Error('生成标签失败');
      }

      // 处理各种可能的格式：逗号、顿号、换行等
      let tags: string[] = [];
      
      // 尝试不同的分隔符
      if (tagsText.includes(',')) {
        tags = tagsText.split(',');
      } else if (tagsText.includes('、')) {
        tags = tagsText.split('、');
      } else if (tagsText.includes('\n')) {
        tags = tagsText.split('\n');
      } else {
        // 如果没有明确的分隔符，尝试按空格分割
        tags = tagsText.split(/\s+/);
      }

      // 清理标签：去除空格、特殊字符、限制长度
      tags = tags
        .map(tag => tag.trim())
        .map(tag => tag.replace(/^[\[\]"'\-•*]|[\[\]"'\-•*]$/g, '')) // 移除开头和结尾的特殊字符
        .filter(tag => tag.length >= 2 && tag.length <= 15) // 长度2-15字符
        .filter(tag => !/^\d+$/.test(tag)) // 排除纯数字
        .slice(0, 8); // 最多8个标签

      // 去重
      tags = Array.from(new Set(tags));

      if (tags.length === 0) {
        throw new Error('未能生成有效标签');
      }

      return tags;
    } catch (error) {
      console.error('生成标签错误:', error);
      throw new Error('AI生成标签失败，请稍后重试');
    }
  }
}
