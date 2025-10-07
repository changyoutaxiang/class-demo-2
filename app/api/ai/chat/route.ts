import { NextRequest, NextResponse } from "next/server";
import { openRouterService } from "@/lib/openrouter/service";
import { aiChatSchema } from '@/lib/validations/api';
import { withValidation, createSuccessResponse, createErrorResponse } from '@/lib/validations/middleware';

export const POST = withValidation(
  async (req: NextRequest, { body }: { body?: any }) => {
    try {
      const { message, context, model_type } = body;

      // 处理自然语言
      const result = await openRouterService.processNaturalLanguage(message);

      // 根据意图生成响应
      let response = "";
      let action = null;

      switch (result.intent) {
        case "create_task":
          response = "我帮你创建任务。请提供任务的详细信息，包括名称、描述和优先级。";
          action = result.action;
          break;

        case "update_task":
          response = "我将帮你更新任务。请告诉我要更新哪个任务的哪些信息。";
          action = result.action;
          break;

        case "query_status":
          response = "我正在查询项目状态...";
          action = result.action;
          break;

        case "generate_report":
          response = "我将为你生成报告。正在分析项目数据...";
          action = result.action;
          break;

        default:
          if (result.clarification_needed) {
            response = result.clarification_question || "请提供更多信息，以便我能更好地帮助你。";
          } else {
            response = "我理解你的请求。让我来帮你处理。";
          }
      }

      return createSuccessResponse({
        response,
        action,
        intent: result.intent,
        confidence: result.confidence,
        model_type
      });
    } catch (error) {
      console.error("Chat API error:", error);
      return createErrorResponse("处理请求时出现错误", 500);
    }
  },
  {
    body: aiChatSchema
  }
);