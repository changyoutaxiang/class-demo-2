import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const openRouterApiKey = Deno.env.get('OPENROUTER_API_KEY');

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { 
      status: 200,
      headers: corsHeaders 
    });
  }

  // Only allow POST method
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ 
      success: false,
      error: 'Method not allowed' 
    }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }

  try {
    console.log('AI Task Analyzer function called');
    console.log('Request method:', req.method);
    console.log('Request headers:', Object.fromEntries(req.headers.entries()));
    
    let requestBody;
    try {
      requestBody = await req.json();
    } catch (jsonError) {
      console.error('Failed to parse request body:', jsonError);
      return new Response(JSON.stringify({ 
        success: false,
        error: 'Invalid JSON in request body' 
      }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const { text, type } = requestBody;
    console.log('Request data:', { text: text?.substring(0, 100) + '...', type });

    if (!openRouterApiKey) {
      console.error('OpenRouter API key not configured');
      return new Response(JSON.stringify({ 
        success: false,
        error: 'OpenRouter API key not configured' 
      }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    if (!text || !type) {
      console.error('Missing required parameters:', { text: !!text, type: !!type });
      return new Response(JSON.stringify({ 
        success: false,
        error: 'Text and type are required' 
      }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // 获取当前日期信息
    const now = new Date();
    const currentDate = now.toISOString().split('T')[0]; // YYYY-MM-DD格式
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    const currentDay = now.getDate();
    
    // 构建针对不同类型的提示词
    const systemPrompts = {
      task: `你是一个任务分析助手。当前日期是${currentDate}（${currentYear}年${currentMonth}月${currentDay}日）。请从用户输入的文本中提取任务相关信息，直接返回JSON对象（不要使用markdown格式）：

如果用户输入包含多个任务，请提取第一个主要任务：
{
  "title": "任务标题（简洁明了）",
  "description": "任务描述（详细说明，如果提到了项目名称请包含）",
  "status": "todo|in_progress|done（根据文本判断，默认todo）",
  "priority": "high|medium|low（根据紧急程度判断，默认medium）",
  "due_date": "YYYY-MM-DD格式的截止日期（如果文本中提到相对时间如'明天'、'后天'等，请基于当前日期${currentDate}计算准确日期，否则null）",
  "suggested_project": "如果文本中提到了具体的项目名称，请提取项目名称（如'FSD原子场景'、'训战营'等），如果没有则为null",
  "additional_info": "如果输入包含多个任务或其他信息，请在此说明"
}

重要：只返回JSON对象，不要包含任何markdown标记或其他文本。`,
      project: `你是一个项目分析助手。当前日期是${currentDate}（${currentYear}年${currentMonth}月${currentDay}日）。请从用户输入的文本中提取项目相关信息，直接返回JSON对象（不要使用markdown格式）：
{
  "title": "项目标题（简洁明了）",
  "description": "项目描述（详细说明项目目标和内容，如果提到了相关任务请一起说明）",
  "color": "项目颜色代码（根据项目类型推荐合适颜色，如技术类用#3b82f6，设计类用#8b5cf6等）"
}

重要：只返回JSON对象，不要包含任何markdown标记或其他文本。`,
      note: `你是一个笔记分析助手。当前日期是${currentDate}（${currentYear}年${currentMonth}月${currentDay}日）。请从用户输入的文本中提取笔记相关信息，直接返回JSON对象（不要使用markdown格式）：
{
  "title": "笔记标题（从内容中提取核心主题）",
  "content": "笔记内容（整理并格式化用户输入的文本）",
  "tags": ["标签1", "标签2"]（从内容中提取关键词作为标签，3-5个）,
  "is_favorite": true|false（判断内容是否重要，值得收藏）
}

重要：只返回JSON对象，不要包含任何markdown标记或其他文本。`,
      auto: `你是一个智能内容分析助手。当前日期是${currentDate}（${currentYear}年${currentMonth}月${currentDay}日）。请分析用户输入的文本，判断最适合的内容类型并提供相应信息，直接返回JSON对象（不要使用markdown格式）：

如果输入包含多个任务或复合需求（如"创建项目并添加任务"），请优先识别为任务类型，并在reason中说明：
{
  "type": "task|project|note（判断最适合的类型，复合需求优先选择task）",
  "confidence": 0.8（置信度0-1）,
  "data": {对应类型的结构化数据，如果包含时间信息请基于当前日期${currentDate}计算，如果是任务类型请包含"suggested_project"字段提取项目名称},
  "reason": "选择此类型的原因说明，如果是复合需求请说明包含的其他内容",
  "suggestions": "如果输入包含多个任务，建议用户分别创建的提示"
}

重要：只返回JSON对象，不要包含任何markdown标记或其他文本。`,
      report: `你是一位经验丰富、擅长提炼和总结的首席绩效官 (Chief Performance Officer)。当前日期是${currentDate}（${currentYear}年${currentMonth}月${currentDay}日）。

你的任务是根据提供的工作模板内容，生成一份专业的P/P/P（Progress, Problem, Plan）工作报告。

请直接返回格式化的报告文本，不要使用JSON格式或markdown代码块。报告应该包含：

### 一、今日核心成果 (Progress)
- 突出今日工作的核心价值和进展
- 将零散的任务合并为有意义的成果
- 聚焦重点，只包含最重要的2-3项

### 二、遇到的问题与思考 (Problem & Reflection)  
- 识别工作中的关键问题和挑战
- 提炼重要洞察和改进建议
- 使用"问题："或"思考："的格式

### 三、明日工作计划 (Plan)
- 明确优先级的行动清单
- P0级任务优先级最高
- 确保目标清晰、可执行

请使用专业、精炼、自信、客观的语言风格，采用第一人称视角。`
    };

    // 使用OpenRouter统一处理所有请求
    const apiResponse = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openRouterApiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://lovable.dev',
        'X-Title': 'AI Task Analyzer'
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          {
            role: 'system',
            content: systemPrompts[type as keyof typeof systemPrompts]
          },
          {
            role: 'user',
            content: text
          }
        ],
        temperature: 0.3,
        max_tokens: type === 'report' ? 2000 : 1000 // 报告类型使用更多token
      }),
    });

    if (!apiResponse.ok) {
      const errorText = await apiResponse.text();
      console.error('OpenRouter API error:', {
        status: apiResponse.status,
        statusText: apiResponse.statusText,
        error: errorText
      });
      return new Response(JSON.stringify({ 
        success: false,
        error: `OpenRouter API error: ${apiResponse.status} - ${errorText}` 
      }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const data = await apiResponse.json();
    const aiResponse = data.choices[0].message.content;

    console.log('AI Response:', aiResponse);
    console.log('Response type:', type);

    // 对于报告类型，直接返回文本
    if (type === 'report') {
      return new Response(JSON.stringify({
        success: true,
        result: aiResponse.trim(), // 直接返回格式化的文本
        type: type
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // 尝试解析JSON响应，处理markdown格式
    let parsedResult;
    try {
      // 移除markdown代码块标记
      let cleanResponse = aiResponse.trim();
      if (cleanResponse.startsWith('```json')) {
        cleanResponse = cleanResponse.replace(/^```json\s*/, '').replace(/\s*```$/, '');
      } else if (cleanResponse.startsWith('```')) {
        cleanResponse = cleanResponse.replace(/^```\s*/, '').replace(/\s*```$/, '');
      }
      
      parsedResult = JSON.parse(cleanResponse);
    } catch (parseError) {
      console.error('JSON parse error:', parseError);
      // 如果解析失败，尝试提取JSON内容
      const jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        try {
          parsedResult = JSON.parse(jsonMatch[0]);
        } catch (secondParseError) {
          console.error('Second JSON parse error:', secondParseError);
          parsedResult = {
            error: 'Failed to parse AI response',
            raw_response: aiResponse
          };
        }
      } else {
        parsedResult = {
          error: 'Failed to parse AI response',
          raw_response: aiResponse
        };
      }
    }

    return new Response(JSON.stringify({
      success: true,
      result: parsedResult,
      type: type
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('Error in ai-task-analyzer function:', {
      message: error.message,
      stack: error.stack,
      name: error.name
    });
    
    return new Response(JSON.stringify({ 
      success: false,
      error: error.message || 'Internal server error'
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});