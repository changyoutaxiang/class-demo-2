import { ProjectQA } from '@/components/ai/ProjectQA';

export default function AIQAPage() {
  return (
    <div className="container mx-auto p-6 h-full">
      <div className="flex flex-col gap-6 h-full">
        <div className="flex-shrink-0">
          <h1 className="text-3xl font-bold">AI项目问答</h1>
          <p className="text-muted-foreground mt-2">
            基于项目数据和记事本内容的智能问答助手
          </p>
        </div>

        <div className="flex-1 min-h-0">
          <ProjectQA className="h-full" />
        </div>
      </div>
    </div>
  );
}