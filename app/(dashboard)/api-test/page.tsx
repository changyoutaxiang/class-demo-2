'use client';

import { useState } from 'react';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckCircle2, XCircle, Loader2 } from 'lucide-react';

type TestStatus = 'idle' | 'loading' | 'success' | 'error';

interface TestResult {
  name: string;
  status: TestStatus;
  message?: string;
  error?: string;
}

export default function APITestPage() {
  const [results, setResults] = useState<TestResult[]>([]);
  const [isRunning, setIsRunning] = useState(false);

  const tests = [
    {
      name: 'AI 生成标题',
      endpoint: '/api/ai/generate-title',
      method: 'POST',
      body: { content: '这是一个测试内容，用于测试AI生成标题功能是否正常工作。' },
    },
    {
      name: 'AI 生成标签',
      endpoint: '/api/ai/generate-tags',
      method: 'POST',
      body: { content: '这是一个关于项目管理和软件开发的测试内容。', title: '测试标题' },
    },
    {
      name: 'AI 文本润色',
      endpoint: '/api/ai/polish',
      method: 'POST',
      body: { content: '这个文本需要润色一下。', context: '正式文档' },
    },
    {
      name: '语义搜索',
      endpoint: '/api/search/semantic',
      method: 'POST',
      body: { query: '项目管理', mode: 'semantic', limit: 5 },
    },
    {
      name: '智能标签推荐',
      endpoint: '/api/ai/suggest-tags',
      method: 'POST',
      body: { 
        notebookId: 'test-id',
        content: '这是测试内容',
        currentTags: [],
        projectId: null
      },
    },
    {
      name: '知识图谱',
      endpoint: '/api/knowledge-graph',
      method: 'GET',
    },
  ];

  const runTest = async (test: typeof tests[0]): Promise<TestResult> => {
    try {
      const options: RequestInit = {
        method: test.method,
        headers: {
          'Content-Type': 'application/json',
        },
      };

      if (test.body) {
        options.body = JSON.stringify(test.body);
      }

      const response = await fetch(test.endpoint, options);
      const data = await response.json();

      if (!response.ok) {
        return {
          name: test.name,
          status: 'error',
          error: data.error || `HTTP ${response.status}`,
          message: data.details || JSON.stringify(data),
        };
      }

      return {
        name: test.name,
        status: 'success',
        message: JSON.stringify(data, null, 2).substring(0, 200) + '...',
      };
    } catch (error: any) {
      return {
        name: test.name,
        status: 'error',
        error: getErrorMessage(error),
      };
    }
  };

  const runAllTests = async () => {
    setIsRunning(true);
    setResults([]);

    for (const test of tests) {
      // 显示加载状态
      setResults(prev => [...prev, { name: test.name, status: 'loading' }]);
      
      // 运行测试
      const result = await runTest(test);
      
      // 更新结果
      setResults(prev => prev.map(r => r.name === test.name ? result : r));
      
      // 等待一下再运行下一个测试
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    setIsRunning(false);
  };

  const getStatusIcon = (status: TestStatus) => {
    switch (status) {
      case 'loading':
        return <Loader2 className="h-5 w-5 animate-spin text-blue-500" />;
      case 'success':
        return <CheckCircle2 className="h-5 w-5 text-green-500" />;
      case 'error':
        return <XCircle className="h-5 w-5 text-red-500" />;
      default:
        return null;
    }
  };

  return (
    <div className="container mx-auto py-8 max-w-4xl">
      <Card>
        <CardHeader>
          <CardTitle>API 功能测试</CardTitle>
          <CardDescription>
            测试所有 AI 和向量功能的 API 端点是否正常工作
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button 
            onClick={runAllTests} 
            disabled={isRunning}
            className="mb-6"
          >
            {isRunning ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                测试中...
              </>
            ) : (
              '开始测试'
            )}
          </Button>

          <div className="space-y-4">
            {results.map((result, index) => (
              <Card key={index}>
                <CardContent className="pt-6">
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5">
                      {getStatusIcon(result.status)}
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold mb-2">{result.name}</h3>
                      {result.status === 'success' && result.message && (
                        <pre className="text-xs bg-green-50 dark:bg-green-950 p-3 rounded overflow-auto max-h-40">
                          {result.message}
                        </pre>
                      )}
                      {result.status === 'error' && (
                        <div className="text-sm">
                          <p className="text-red-600 font-medium mb-1">{result.error}</p>
                          {result.message && (
                            <pre className="text-xs bg-red-50 dark:bg-red-950 p-3 rounded overflow-auto max-h-40">
                              {result.message}
                            </pre>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {results.length === 0 && !isRunning && (
            <div className="text-center text-muted-foreground py-8">
              点击&ldquo;开始测试&rdquo;按钮运行所有 API 测试
            </div>
          )}

          {results.length > 0 && !isRunning && (
            <div className="mt-6 p-4 bg-muted rounded-lg">
              <h4 className="font-semibold mb-2">测试摘要</h4>
              <div className="flex gap-4 text-sm">
                <span className="text-green-600">
                  ✓ 成功: {results.filter(r => r.status === 'success').length}
                </span>
                <span className="text-red-600">
                  ✗ 失败: {results.filter(r => r.status === 'error').length}
                </span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>环境变量检查</CardTitle>
          <CardDescription>
            确认必要的环境变量是否已配置
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between items-center">
              <span>NEXT_PUBLIC_SUPABASE_URL</span>
              <span className={process.env.NEXT_PUBLIC_SUPABASE_URL ? 'text-green-600' : 'text-red-600'}>
                {process.env.NEXT_PUBLIC_SUPABASE_URL ? '✓ 已配置' : '✗ 未配置'}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span>NEXT_PUBLIC_SUPABASE_ANON_KEY</span>
              <span className={process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ? 'text-green-600' : 'text-red-600'}>
                {process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ? '✓ 已配置' : '✗ 未配置'}
              </span>
            </div>
            <p className="text-muted-foreground mt-4">
              注意：服务器端环境变量（如 DASHSCOPE_API_KEY）只能通过 API 测试来验证
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
