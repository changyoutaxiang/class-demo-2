import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { withAuth } from '@/lib/middleware/with-auth';
import { structureGenerator } from '@/lib/ai/generation/structure-generator';
import { projectGroupMatcher } from '@/lib/ai/generation/project-group-matcher';
import { projectCreator } from '@/lib/ai/generation/project-creator';
import { AI_CONFIG } from '@/lib/ai/config';
import { ConversationMessage, ConversationQuality, ProjectIntent, convertTokenUsageToTokensUsed } from '@/types/ai-dialogue';

interface GenerateProjectRequest {
  conversationId: string;
  projectGroupId?: string;
}

interface ConversationData {
  messages: ConversationMessage[];
  quality_score: ConversationQuality;
  metadata: {
    status?: 'active' | 'generating' | 'completed' | 'paused';
  };
  generated_project_id?: string;
}

export const POST = withAuth(async (request, { user, supabase }) => {
  const startTime = Date.now();

  try {
    const body: GenerateProjectRequest = await request.json();
    const { conversationId, projectGroupId: projectGroupIdOverride } = body;

    if (!conversationId) {
      return NextResponse.json({ error: '缺少conversationId参数' }, { status: 400 });
    }

    const { data: conversation, error: conversationError } = await supabase
      .from('ai_conversations')
      .select('messages, quality_score, metadata, generated_project_id')
      .eq('id', conversationId)
      .eq('user_id', user.id)
      .single<ConversationData>();

    if (conversationError || !conversation) {
      return NextResponse.json({ error: '对话不存在或已被删除' }, { status: 404 });
    }

    const currentStatus = conversation.metadata?.status || 'active';

    if (
      (currentStatus === 'completed' || currentStatus === 'generating') &&
      conversation.generated_project_id
    ) {
      return NextResponse.json(
        { error: '该对话已经生成过项目,请创建新对话' },
        { status: 400 }
      );
    }

    // 使用乐观锁定:尝试更新状态为 generating
    const { data: lockResult, error: lockError } = await (supabase
      .from('ai_conversations') as any)
      .update({
        metadata: { ...(conversation as any).metadata, status: 'generating' }
      })
      .eq('id', conversationId)
      .eq('metadata->status', 'active')
      .select('id');

    if (lockError || !lockResult || lockResult.length === 0) {
      return NextResponse.json(
        { error: '项目正在生成中或已完成,请勿重复提交' },
        { status: 409 }
      );
    }

    const conversationHistory = conversation.messages as ConversationMessage[];
    const quality = conversation.quality_score as ConversationQuality;

    if (!conversationHistory || conversationHistory.length === 0) {
      return NextResponse.json({ error: '对话历史为空' }, { status: 400 });
    }

    const userMessages = conversationHistory.filter((msg) => msg.role === 'user');
    const userInput = userMessages.map((msg) => msg.content).join('\n\n');

    const intent: ProjectIntent = {
      understood: true,
      projectType: '未分类',
      mainGoal: userMessages[0]?.content || '未指定',
      keyAspects: [],
      uncertainties: [],
      confidence: quality?.confidence || 0,
    };

    console.log(`[Generate Project] Starting for conversation ${conversationId}`);

    const { structure, generationTimeMs, usage, modelUsed } = await structureGenerator.generateStructure(
      conversationHistory,
      quality,
      intent
    );

    console.log(`[Generate Project] Structure generated: ${structureGenerator.getStructureSummary(structure)}`);
    console.log(`[Generate Project] Model used: ${modelUsed}`);

    let finalProjectGroupId = projectGroupIdOverride;
    let matchConfidence = 100;
    let matchReasoning = '用户手动指定项目组';

    if (!finalProjectGroupId) {
      const matchResult = await projectGroupMatcher.matchProjectGroup(structure, intent);
      finalProjectGroupId = matchResult.projectGroupId;
      matchConfidence = matchResult.confidence;
      matchReasoning = matchResult.reasoning;

      structure.project.projectGroupId = matchResult.projectGroupId;
      structure.project.projectGroupName = matchResult.projectGroupName;
      structure.project.matchReasoning = matchResult.reasoning;

      console.log(
        `[Generate Project] Matched to group: ${matchResult.projectGroupName} (confidence: ${matchResult.confidence}%)`
      );
    }

    // 将 usage 转换为 tokens_used 格式
    const tokensUsed = convertTokenUsageToTokensUsed(usage);

    await projectCreator.saveGenerationLog(supabase, {
      conversationId,
      userId: user.id,
      userInput,
      clarifiedRequirements: { quality, intent },
      generatedStructure: structure,
      matchedProjectGroupId: finalProjectGroupId,
      matchConfidence,
      matchReasoning,
      executionStatus: 'pending',
      modelUsed, // 使用实际调用的模型
      tokensUsed,
      generationTimeMs,
    });

    const result = await projectCreator.createProjectFromAI(
      supabase,
      structure,
      user.id,
      conversationId,
      finalProjectGroupId
    );

    if (!result.success) {
      await projectCreator.updateGenerationLogStatus(
        supabase,
        conversationId,
        'failed',
        undefined,
        result.error
      );

      // 失败时恢复状态为 active
      const { data: currentConv } = await supabase
        .from('ai_conversations')
        .select('metadata')
        .eq('id', conversationId)
        .single();

      const currentMetadata = (currentConv as any)?.metadata as Record<string, any> || {};
      await (supabase
        .from('ai_conversations') as any)
        .update({
          metadata: { ...currentMetadata, status: 'active' }
        })
        .eq('id', conversationId);

      return NextResponse.json({ error: result.error || '项目创建失败' }, { status: 500 });
    }

    await projectCreator.updateGenerationLogStatus(
      supabase,
      conversationId,
      'success',
      result.projectId
    );

    // 成功时更新状态为 completed
    const { data: successConv } = await supabase
      .from('ai_conversations')
      .select('metadata')
      .eq('id', conversationId)
      .single();

    const successMetadata = (successConv as any)?.metadata as Record<string, any> || {};
    await (supabase
      .from('ai_conversations') as any)
      .update({
        metadata: { ...successMetadata, status: 'completed' },
        generated_project_id: result.projectId,
      })
      .eq('id', conversationId);

    const totalTime = Date.now() - startTime;

    console.log(
      `[Generate Project] Success! Project ${result.projectId} created in ${totalTime}ms (${result.createdCounts?.tasks} tasks, ${result.createdCounts?.subtasks} subtasks)`
    );

    return NextResponse.json({
      success: true,
      projectId: result.projectId,
      projectName: structure.project.name,
      projectGroupName: structure.project.projectGroupName,
      matchConfidence,
      createdCounts: result.createdCounts,
      generationTimeMs: totalTime,
    });
  } catch (error: any) {
    console.error('[Generate Project] Unexpected error:', error);

    return NextResponse.json(
      {
        error: '生成项目时发生意外错误',
        details: error.message,
      },
      { status: 500 }
    );
  }
});