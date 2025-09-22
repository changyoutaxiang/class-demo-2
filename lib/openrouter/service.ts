import {
  ProjectDecomposition,
  TaskDecomposition,
  RiskAnalysis,
  SmartReport
} from "./types";

class OpenRouterService {
  private apiKey: string;
  private baseUrl = "https://openrouter.ai/api/v1";

  // 模型配置
  private models = {
    flagship: "anthropic/claude-3.5-sonnet",  // 主力旗舰模型
    backup: "openai/gpt-4-turbo",             // 备用模型
    fast: "google/gemini-2.0-flash-exp",      // 快速模型
  };

  constructor() {
    this.apiKey = process.env.OPENROUTER_API_KEY || "";
    if (!this.apiKey) {
      console.warn("OpenRouter API key not configured");
    }
  }

  private async callAI(prompt: string, model?: string): Promise<any> {
    if (!this.apiKey) {
      throw new Error("OpenRouter API key not configured");
    }

    const selectedModel = model || this.models.flagship;

    try {
      const response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
          "X-Title": "Project Manager AI",
        },
        body: JSON.stringify({
          model: selectedModel,
          messages: [
            {
              role: "system",
              content: "你是一个专业的项目管理助手，帮助用户分解项目、分析风险、生成报告。请用中文回答，提供结构化的JSON响应。"
            },
            {
              role: "user",
              content: prompt
            }
          ],
          temperature: 0.7,
          max_tokens: 2000,
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        console.error("OpenRouter API error:", error);

        // 如果主模型失败，尝试备用模型
        if (selectedModel === this.models.flagship) {
          console.log("Trying backup model...");
          return this.callAI(prompt, this.models.backup);
        }
        throw new Error(`API request failed: ${response.status}`);
      }

      const data = await response.json();
      const content = data.choices[0]?.message?.content;

      // 尝试解析JSON响应
      try {
        return JSON.parse(content);
      } catch {
        // 如果不是JSON，返回原始文本
        return content;
      }
    } catch (error) {
      console.error("Error calling OpenRouter API:", error);
      throw error;
    }
  }

  async decomposeProject(input: {
    projectName: string;
    description: string;
    goals?: string;
    estimatedDuration?: string;
  }): Promise<ProjectDecomposition> {
    const prompt = `
请将以下项目分解为具体的任务和子任务结构。

项目名称：${input.projectName}
项目描述：${input.description}
项目目标：${input.goals || "未指定"}
预计工期：${input.estimatedDuration || "未指定"}

请返回以下格式的JSON对象：
{
  "summary": "项目分解摘要（100字以内）",
  "total_estimated_hours": 总预估工时（数字）,
  "suggested_team_size": 建议团队规模（数字）,
  "risk_factors": ["风险1", "风险2"],
  "tasks": [
    {
      "name": "任务名称",
      "description": "任务描述",
      "priority": "urgent/high/medium/low",
      "estimated_hours": 预估工时（数字）,
      "status": "planning/todo",
      "subtasks": [
        {
          "name": "子任务名称",
          "description": "子任务描述",
          "priority": "urgent/high/medium/low",
          "estimated_hours": 预估工时（数字）,
          "status": "todo"
        }
      ]
    }
  ]
}

请根据项目的复杂度合理分解，通常包含3-8个主要任务，每个任务可包含2-5个子任务。
`;

    try {
      const result = await this.callAI(prompt);

      // 验证返回的数据结构
      if (!result.tasks || !Array.isArray(result.tasks)) {
        throw new Error("Invalid decomposition result");
      }

      return result as ProjectDecomposition;
    } catch (error) {
      console.error("Project decomposition error:", error);

      // 返回默认结构
      return {
        summary: "项目分解失败，请手动创建任务",
        total_estimated_hours: 0,
        suggested_team_size: 1,
        risk_factors: ["AI分解失败"],
        tasks: []
      };
    }
  }

  async analyzeRisks(projectData: any): Promise<RiskAnalysis> {
    const prompt = `
分析以下项目的潜在风险和改进建议：

项目数据：${JSON.stringify(projectData, null, 2)}

请返回以下格式的JSON对象：
{
  "risk_level": "low/medium/high",
  "delay_probability": 延期概率（0-100）,
  "critical_paths": ["关键路径1", "关键路径2"],
  "risk_factors": [
    {
      "factor": "风险因素",
      "impact": "low/medium/high",
      "probability": "low/medium/high",
      "mitigation": "缓解措施"
    }
  ],
  "recommendations": [
    {
      "priority": "urgent/high/medium/low",
      "action": "建议的行动",
      "expected_impact": "预期效果"
    }
  ],
  "estimated_completion_date": "预计完成日期",
  "confidence_level": 置信度（0-100）
}
`;

    try {
      const result = await this.callAI(prompt, this.models.fast);
      return result as RiskAnalysis;
    } catch (error) {
      console.error("Risk analysis error:", error);

      return {
        risk_level: "medium",
        delay_probability: 50,
        critical_paths: [],
        risk_factors: [],
        recommendations: [],
        estimated_completion_date: new Date().toISOString(),
        confidence_level: 0
      };
    }
  }

  async generateReport(
    type: "daily" | "weekly" | "monthly",
    data: any
  ): Promise<SmartReport> {
    const prompt = `
生成${type === "daily" ? "日报" : type === "weekly" ? "周报" : "月报"}

项目数据：${JSON.stringify(data, null, 2)}

请返回以下格式的JSON对象：
{
  "title": "报告标题",
  "period": "报告周期（如：2025年1月第3周）",
  "summary": "整体摘要（200字以内）",
  "highlights": ["亮点1", "亮点2", "亮点3"],
  "achievements": [
    {
      "task": "完成的任务",
      "impact": "产生的影响",
      "completion_date": "完成日期"
    }
  ],
  "in_progress": [
    {
      "task": "进行中的任务",
      "progress": 进度百分比,
      "expected_completion": "预计完成日期"
    }
  ],
  "blockers": [
    {
      "issue": "阻塞问题",
      "impact": "影响范围",
      "proposed_solution": "建议解决方案"
    }
  ],
  "next_steps": ["下一步计划1", "下一步计划2"],
  "metrics": {
    "tasks_completed": 完成任务数,
    "tasks_in_progress": 进行中任务数,
    "overall_progress": 整体进度百分比,
    "efficiency_score": 效率评分（0-100）
  }
}
`;

    try {
      const result = await this.callAI(prompt, this.models.fast);
      return result as SmartReport;
    } catch (error) {
      console.error("Report generation error:", error);

      return {
        title: `${type === "daily" ? "日" : type === "weekly" ? "周" : "月"}报告`,
        period: new Date().toLocaleDateString(),
        summary: "报告生成失败",
        highlights: [],
        achievements: [],
        in_progress: [],
        blockers: [],
        next_steps: [],
        metrics: {
          tasks_completed: 0,
          tasks_in_progress: 0,
          overall_progress: 0,
          efficiency_score: 0
        }
      };
    }
  }

  async processNaturalLanguage(input: string): Promise<any> {
    const prompt = `
将用户的自然语言指令转换为项目管理操作：

用户输入：${input}

识别用户意图并返回以下格式的JSON对象：
{
  "intent": "create_task/update_task/query_status/generate_report/other",
  "action": {
    "type": "具体操作类型",
    "params": {
      // 操作参数
    }
  },
  "confidence": 置信度（0-100）,
  "clarification_needed": 是否需要澄清（true/false）,
  "clarification_question": "如果需要澄清，提出的问题"
}

示例：
- "创建一个登录功能的任务" -> intent: "create_task"
- "把用户注册任务的优先级改为紧急" -> intent: "update_task"
- "显示本周完成的任务" -> intent: "query_status"
`;

    try {
      const result = await this.callAI(prompt, this.models.fast);
      return result;
    } catch (error) {
      console.error("Natural language processing error:", error);

      return {
        intent: "other",
        action: null,
        confidence: 0,
        clarification_needed: true,
        clarification_question: "抱歉，我无法理解您的指令，请重新表述。"
      };
    }
  }
}

export const openRouterService = new OpenRouterService();