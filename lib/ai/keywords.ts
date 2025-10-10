/**
 * AI 关键词和标签提取客户端
 * 使用 GPT-5-nano 提供高质量的关键词提取
 */

import { callOpenRouter } from '@/lib/openrouter/client';

export interface KeywordExtractionResult {
  keywords: string[];
  categories: string[];
  entities?: {
    people?: string[];
    technologies?: string[];
    concepts?: string[];
  };
  confidence: number;
}

/**
 * 从文档中提取关键词
 * 使用 GPT-5-nano 模型（轻量高效）
 * 
 * @param title 文档标题
 * @param content 文档内容
 * @param maxKeywords 最多返回的关键词数量
 * @returns 提取的关键词列表
 */
export async function extractKeywords(
  title: string,
  content: string,
  maxKeywords: number = 10
): Promise<string[]> {
  const useGPT5 = process.env.USE_GPT5_FOR_KEYWORDS === 'true';
  const model = useGPT5
    ? 'openai/gpt-5-nano'
    : 'google/gemini-2.5-flash-preview-09-2025';

  // 限制内容长度以控制成本
  const truncatedContent = content.substring(0, 2000);

  const prompt = `请从以下文档中提取最重要的关键词（${maxKeywords}个以内）：

# 标题
${title}

# 内容
${truncatedContent}

## 提取要求
1. **核心主题**: 提取最能代表文档主题的关键词
2. **专业术语**: 优先提取专有名词、技术术语、行业概念
3. **检索价值**: 关键词应具有检索和分类价值
4. **语义丰富**: 避免过于宽泛的词汇（如"文档"、"内容"）
5. **中文规范**: 使用规范的中文词汇，避免口语化

## 示例
输入: "用户认证系统设计文档 - 本文档描述了基于JWT的用户认证方案..."
输出: ["用户认证", "JWT", "身份验证", "令牌管理", "安全设计"]

## 输出格式
返回 JSON 数组，只包含关键词，不要其他说明。
格式: ["关键词1", "关键词2", "关键词3"]`;

  try {
    console.log(`[Keywords] Extracting using ${model}...`);
    const startTime = Date.now();
    
    const response = await callOpenRouter({
      messages: [
        {
          role: 'system',
          content: '你是一个专业的文档分析专家，擅长从技术文档中提取高质量的关键词和标签。你的提取结果应该准确、专业、具有检索价值。',
        },
        { role: 'user', content: prompt },
      ],
      model,
      max_tokens: 300,
      temperature: 0.2, // 降低温度以提高一致性
    });

    const duration = Date.now() - startTime;
    console.log(`[Keywords] Extracted in ${duration}ms`);

    // 解析响应
    const keywords = parseKeywordsResponse(response);
    
    // 后处理：去重、排序、限制数量
    const uniqueKeywords = [...new Set(keywords)]
      .filter(k => k.length > 1 && k.length < 20) // 过滤无效关键词
      .slice(0, maxKeywords);

    console.log(`[Keywords] Extracted ${uniqueKeywords.length} keywords:`, uniqueKeywords);
    
    return uniqueKeywords;
  } catch (error: any) {
    console.error('[Keywords] Extraction failed:', error.message);
    // 降级：尝试简单提取
    return fallbackKeywordExtraction(title, content, maxKeywords);
  }
}

/**
 * 增强的关键词提取（包含实体识别）
 * 
 * @param title 文档标题
 * @param content 文档内容
 * @param options 选项
 * @returns 详细的提取结果
 */
export async function extractKeywordsEnhanced(
  title: string,
  content: string,
  options: {
    maxKeywords?: number;
    includeEntities?: boolean;
    includeCategories?: boolean;
  } = {}
): Promise<KeywordExtractionResult> {
  const {
    maxKeywords = 10,
    includeEntities = true,
    includeCategories = true,
  } = options;

  const model = process.env.USE_GPT5_FOR_KEYWORDS === 'true'
    ? 'openai/gpt-5-nano'
    : 'google/gemini-2.5-flash-preview-09-2025';

  const truncatedContent = content.substring(0, 2000);

  const prompt = `请分析以下文档，提取关键信息：

# 标题
${title}

# 内容
${truncatedContent}

## 分析要求
1. **关键词**: 提取 ${maxKeywords} 个最核心的关键词
${includeCategories ? '2. **分类标签**: 识别文档所属的分类（如：技术文档、需求分析、会议纪要等）' : ''}
${includeEntities ? '3. **实体识别**: 识别文档中提到的人员、技术栈、重要概念' : ''}

## 输出格式
返回 JSON 格式，不要其他说明：
\`\`\`json
{
  "keywords": ["关键词1", "关键词2"],
  ${includeCategories ? '"categories": ["分类1", "分类2"],' : ''}
  ${includeEntities ? '"entities": { "people": ["人员1"], "technologies": ["技术1"], "concepts": ["概念1"] },' : ''}
  "confidence": 0.85
}
\`\`\``;

  try {
    const response = await callOpenRouter({
      messages: [
        {
          role: 'system',
          content: '你是一个专业的NLP分析专家，擅长从文档中提取结构化信息。',
        },
        { role: 'user', content: prompt },
      ],
      model,
      max_tokens: 500,
      temperature: 0.2,
    });

    const result = parseEnhancedResponse(response);
    return result;
  } catch (error: any) {
    console.error('[Keywords Enhanced] Extraction failed:', error.message);
    // 降级到简单提取
    const keywords = await extractKeywords(title, content, maxKeywords);
    return {
      keywords,
      categories: [],
      confidence: 0.5,
    };
  }
}

/**
 * 从现有关键词生成标签建议
 * 
 * @param keywords AI 提取的关键词
 * @param existingTags 现有标签
 * @param popularTags 热门标签
 * @returns 建议的标签列表
 */
export function generateTagSuggestions(
  keywords: string[],
  existingTags: string[] = [],
  popularTags: string[] = []
): string[] {
  // 合并和去重
  const allSuggestions = [
    ...keywords,
    ...popularTags,
  ];

  // 去重并过滤已有标签
  const uniqueSuggestions = [...new Set(allSuggestions)]
    .filter(tag => !existingTags.includes(tag))
    .filter(tag => tag.length > 1 && tag.length < 20);

  // 优先级排序
  const scored = uniqueSuggestions.map(tag => ({
    tag,
    score: calculateTagRelevance(tag, keywords, popularTags),
  }));

  scored.sort((a, b) => b.score - a.score);

  return scored.slice(0, 10).map(item => item.tag);
}

/**
 * 计算标签相关性得分
 */
function calculateTagRelevance(
  tag: string,
  keywords: string[],
  popularTags: string[]
): number {
  let score = 0;

  // 在关键词中 +10
  if (keywords.includes(tag)) {
    score += 10;
  }

  // 在热门标签中 +5
  if (popularTags.includes(tag)) {
    score += 5;
  }

  // 长度适中 +2
  if (tag.length >= 3 && tag.length <= 8) {
    score += 2;
  }

  return score;
}

/**
 * 解析关键词响应
 */
function parseKeywordsResponse(response: string): string[] {
  try {
    // 尝试直接解析 JSON
    const keywords = JSON.parse(response);
    if (Array.isArray(keywords)) {
      return keywords;
    }
  } catch {
    // JSON 解析失败，尝试其他方式
  }

  // 尝试提取 JSON 代码块
  const jsonMatch = response.match(/```(?:json)?\s*(\[[\s\S]*?\])\s*```/);
  if (jsonMatch) {
    try {
      return JSON.parse(jsonMatch[1]);
    } catch {
      // 继续尝试其他方法
    }
  }

  // 尝试提取数组
  const arrayMatch = response.match(/\[[\s\S]*?\]/);
  if (arrayMatch) {
    try {
      return JSON.parse(arrayMatch[0]);
    } catch {
      // 继续尝试其他方法
    }
  }

  // 最后尝试：按行分割
  const lines = response
    .split('\n')
    .map(line => line.trim())
    .filter(line => line && !line.startsWith('#') && !line.startsWith('//'))
    .map(line => line.replace(/^[-*]\s*/, '').replace(/["""]/g, '').trim())
    .filter(line => line.length > 1);

  return lines.slice(0, 10);
}

/**
 * 解析增强响应
 */
function parseEnhancedResponse(response: string): KeywordExtractionResult {
  try {
    // 尝试直接解析 JSON
    const result = JSON.parse(response);
    return {
      keywords: result.keywords || [],
      categories: result.categories || [],
      entities: result.entities || {},
      confidence: result.confidence || 0.5,
    };
  } catch {
    // 尝试提取 JSON 代码块
    const jsonMatch = response.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/);
    if (jsonMatch) {
      try {
        const result = JSON.parse(jsonMatch[1]);
        return {
          keywords: result.keywords || [],
          categories: result.categories || [],
          entities: result.entities || {},
          confidence: result.confidence || 0.5,
        };
      } catch {
        // 解析失败
      }
    }
  }

  // 降级返回
  return {
    keywords: [],
    categories: [],
    confidence: 0,
  };
}

/**
 * 降级方案：简单的关键词提取
 * 基于词频和位置的启发式算法
 */
function fallbackKeywordExtraction(
  title: string,
  content: string,
  maxKeywords: number
): string[] {
  console.log('[Keywords] Using fallback extraction method');

  const text = `${title} ${content}`.substring(0, 2000);

  // 移除标点和特殊字符
  const cleanText = text.replace(/[^\u4e00-\u9fa5a-zA-Z0-9\s]/g, ' ');

  // 分词（简单按空格和长度）
  const words = cleanText
    .split(/\s+/)
    .filter(word => {
      // 中文词：2-10个字
      if (/[\u4e00-\u9fa5]/.test(word)) {
        return word.length >= 2 && word.length <= 10;
      }
      // 英文词：3-15个字母
      return word.length >= 3 && word.length <= 15;
    });

  // 统计词频
  const freq = new Map<string, number>();
  words.forEach(word => {
    freq.set(word, (freq.get(word) || 0) + 1);
  });

  // 排序并返回
  const sorted = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([word]) => word)
    .slice(0, maxKeywords);

  return sorted;
}

/**
 * 批量提取关键词
 * 
 * @param documents 文档列表
 * @param options 选项
 * @returns 提取结果列表
 */
export async function batchExtractKeywords(
  documents: Array<{ title: string; content: string }>,
  options: {
    maxKeywords?: number;
    concurrency?: number;
  } = {}
): Promise<Array<string[] | Error>> {
  const { maxKeywords = 10, concurrency = 3 } = options;
  const results: Array<string[] | Error> = [];

  // 分批处理
  for (let i = 0; i < documents.length; i += concurrency) {
    const batch = documents.slice(i, i + concurrency);

    const batchResults = await Promise.allSettled(
      batch.map(doc => extractKeywords(doc.title, doc.content, maxKeywords))
    );

    for (const result of batchResults) {
      if (result.status === 'fulfilled') {
        results.push(result.value);
      } else {
        results.push(new Error(result.reason?.message || 'Unknown error'));
      }
    }

    // 批次间延迟
    if (i + concurrency < documents.length) {
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }

  return results;
}
