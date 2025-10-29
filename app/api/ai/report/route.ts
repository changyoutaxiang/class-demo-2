import { logger } from '@/lib/utils/logger';
import { NextRequest, NextResponse } from "next/server";

import { openRouterService } from "@/lib/openrouter/service";

export async function POST(req: NextRequest) {
  try {
    const { type, data } = await req.json();

    if (!type || !data) {
      return NextResponse.json(
        { error: "报告类型和数据是必需的" },
        { status: 400 }
      );
    }

    // 调用AI生成报告
    const report = await openRouterService.generateReport(type, data);

    return NextResponse.json(report);
  } catch (error) {
    logger.error("Report generation error:", error);
    return NextResponse.json(
      { error: "生成报告失败，请稍后重试" },
      { status: 500 }
    );
  }
}