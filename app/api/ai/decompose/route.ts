import { NextRequest, NextResponse } from "next/server";
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { openRouterService } from "@/lib/openrouter/service";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { projectName, description, goals, estimatedDuration } = body;

    if (!projectName || !description) {
      return NextResponse.json(
        { error: "项目名称和描述是必需的" },
        { status: 400 }
      );
    }

    // 调用OpenRouter服务进行项目分解
    const decomposition = await openRouterService.decomposeProject({
      projectName,
      description,
      goals,
      estimatedDuration,
    });

    return NextResponse.json(decomposition);
  } catch (error) {
    console.error("Project decomposition error:", error);
    return NextResponse.json(
      { error: "项目分解失败，请稍后重试" },
      { status: 500 }
    );
  }
}