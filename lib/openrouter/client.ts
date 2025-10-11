import { ProjectDecomposition } from "./types";
import { callAIModel, parseAIResponse, generateProjectDecomposePrompt, ModelType } from "@/lib/ai/model-client";

export class OpenRouterClient {
  constructor() {}

  async chat(messages: Array<{ role: string; content: string }>, modelType: ModelType = 'flagship') {
    try {
      const formattedMessages = messages.map(msg => ({
        role: msg.role as 'system' | 'user' | 'assistant',
        content: msg.content
      }));

      const content = await callAIModel(formattedMessages, {
        temperature: 0.7,
        max_tokens: 2000,
        modelType
      });

      return content;
    } catch (error) {
      console.error("OpenRouter API error:", error);
      throw error;
    }
  }

  async decomposeProject(
    projectName: string,
    description: string,
    goals: string,
    estimatedDuration?: string
  ): Promise<ProjectDecomposition> {
    const prompt = generateProjectDecomposePrompt(projectName, description, goals, estimatedDuration);

    const messages = [
      {
        role: "system",
        content: "你是一个专业的项目管理助手，擅长将复杂项目分解为可执行的任务结构。请用中文回答。",
      },
      {
        role: "user",
        content: prompt,
      },
    ];

    try {
      const response = await this.chat(messages, 'reasoning');
      const decomposition = parseAIResponse(response.content);

      if (!decomposition) {
        throw new Error("Failed to parse AI response");
      }

      return decomposition;
    } catch (error) {
      console.error("Failed to decompose project:", error);
      throw error;
    }
  }

  async analyzeProjectRisk(projectData: unknown) {
    const prompt = `
分析以下项目的风险和问题：

项目数据：
${JSON.stringify(projectData, null, 2)}

请识别潜在风险，并提供改进建议。返回JSON格式：
{
  "risk_level": "low/medium/high",
  "risks": [
    {
      "type": "风险类型",
      "description": "风险描述",
      "impact": "影响说明",
      "suggestion": "建议措施"
    }
  ],
  "recommendations": ["建议1", "建议2"]
}
`;

    const messages = [
      {
        role: "system",
        content: "你是一个项目风险分析专家，擅长识别项目潜在风险并提供解决方案。请用中文回答。",
      },
      {
        role: "user",
        content: prompt,
      },
    ];

    try {
      const response = await this.chat(messages, 'reasoning');
      const parsedData = parseAIResponse(response.content);

      if (!parsedData) {
        throw new Error("Failed to parse AI response");
      }

      return parsedData;
    } catch (error) {
      console.error("Failed to analyze project risk:", error);
      throw error;
    }
  }

  async generateReport(projectData: unknown, reportType: "weekly" | "monthly") {
    const prompt = `
根据以下项目数据生成${reportType === "weekly" ? "周报" : "月报"}：

项目数据：
${JSON.stringify(projectData, null, 2)}

请生成一份专业的报告，包含：
1. 项目进展总结
2. 完成的主要任务
3. 遇到的问题和解决方案
4. 下一步计划
5. 需要的支持和资源

请以Markdown格式返回报告内容。
`;

    const messages = [
      {
        role: "system",
        content: "你是一个专业的项目报告撰写专家。请用中文生成报告。",
      },
      {
        role: "user",
        content: prompt,
      },
    ];

    try {
      const response = await this.chat(messages, 'fast');
      return response;
    } catch (error) {
      console.error("Failed to generate report:", error);
      throw error;
    }
  }
}

export const openRouterClient = new OpenRouterClient();

/**
 * 导出的通用 AI 调用函数
 * 用于笔记分析等功能
 */
export async function callOpenRouter(options: {
  messages: Array<{ role: string; content: string }>;
  model?: string;
  temperature?: number;
  max_tokens?: number;
}): Promise<string> {
  const client = new OpenRouterClient();
  const modelType = options.model?.includes('reasoning') ? 'reasoning' : 
                   options.model?.includes('fast') ? 'fast' : 'flagship';
  const response = await client.chat(options.messages, modelType);
  return response.content;
}
