'use client';

import React, { useState, useEffect } from 'react';
import { createSupabaseClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { CheckCircle, XCircle, AlertCircle, Database, Key} from 'lucide-react';

interface ConnectionTest {
  name: string;
  status: 'pending' | 'success' | 'error';
  message: string;
  details?: any;
}

export function SupabaseConnectionTest() {
  const [tests, setTests] = useState<ConnectionTest[]>([
    { name: '环境变量检查', status: 'pending', message: '检查中...' },
    { name: 'Supabase连接', status: 'pending', message: '检查中...' },
    { name: '数据库访问', status: 'pending', message: '检查中...' },
    { name: 'RLS策略检查', status: 'pending', message: '检查中...' },
  ]);

  const [isRunning, setIsRunning] = useState(false);

  const updateTest = (index: number, updates: Partial<ConnectionTest>) => {
    setTests(prev => prev.map((test, i) =>
      i === index ? { ...test, ...updates } : test
    ));
  };

  const runDiagnostics = async () => {
    setIsRunning(true);

    // 1. 环境变量检查
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseKey) {
      updateTest(0, {
        status: 'error',
        message: '缺少必要的环境变量',
        details: {
          url: !!supabaseUrl,
          key: !!supabaseKey,
          urlValue: supabaseUrl ? supabaseUrl.substring(0, 30) + '...' : 'undefined',
          keyValue: supabaseKey ? supabaseKey.substring(0, 20) + '...' : 'undefined'
        }
      });
    } else {
      updateTest(0, {
        status: 'success',
        message: '环境变量配置正确',
        details: {
          url: supabaseUrl.substring(0, 30) + '...',
          key: supabaseKey.substring(0, 20) + '...'
        }
      });
    }

    await new Promise(resolve => setTimeout(resolve, 500));

    // 2. Supabase连接测试
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const _supabase = createSupabaseClient();
      updateTest(1, {
        status: 'success',
        message: 'Supabase客户端创建成功'
      });
    } catch (error) {
      updateTest(1, {
        status: 'error',
        message: 'Supabase客户端创建失败',
        details: error
      });
      setIsRunning(false);
      return;
    }

    await new Promise(resolve => setTimeout(resolve, 500));

    // 3. 数据库访问测试
    try {
      const supabase = createSupabaseClient();
      const { data, error } = await supabase
        .from('project_groups')
        .select('id, name')
        .limit(1);

      if (error) {
        updateTest(2, {
          status: 'error',
          message: '数据库查询失败',
          details: {
            error: error.message,
            code: (error as any).code,
            hint: (error as any).hint
          }
        });
      } else {
        updateTest(2, {
          status: 'success',
          message: `数据库访问成功，找到 ${data?.length || 0} 条记录`,
          details: data
        });
      }
    } catch (error) {
      updateTest(2, {
        status: 'error',
        message: '数据库连接异常',
        details: error
      });
    }

    await new Promise(resolve => setTimeout(resolve, 500));

    // 4. RLS策略检查
    try {
      const supabase = createSupabaseClient();

      // 检查所有表的数据
      const tables = ['project_groups', 'projects', 'tasks'];
      const results: Record<string, any> = {};

      for (const table of tables) {
        try {
          const { data, error, count } = await supabase
            .from(table as any)
            .select('*', { count: 'exact' })
            .limit(5);

          results[table] = {
            success: !error,
            count: count || 0,
            data: data?.length || 0,
            error: error?.message
          };
        } catch (err) {
          results[table] = {
            success: false,
            error: (err as Error).message
          };
        }
      }

      const hasErrors = Object.values(results).some((r: any) => !r.success);

      updateTest(3, {
        status: hasErrors ? 'error' : 'success',
        message: hasErrors ? '部分表访问受限' : '所有表访问正常',
        details: results
      });

    } catch (error) {
      updateTest(3, {
        status: 'error',
        message: 'RLS策略检查失败',
        details: error
      });
    }

    setIsRunning(false);
  };

  useEffect(() => {
    runDiagnostics();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const getIcon = (status: string) => {
    switch (status) {
      case 'success': return <CheckCircle className="h-5 w-5 text-green-500" />;
      case 'error': return <XCircle className="h-5 w-5 text-red-500" />;
      default: return <AlertCircle className="h-5 w-5 text-yellow-500 animate-pulse" />;
    }
  };

  const getBadgeColor = (status: string) => {
    switch (status) {
      case 'success': return 'bg-green-100 text-green-800 border-green-200';
      case 'error': return 'bg-red-100 text-red-800 border-red-200';
      default: return 'bg-yellow-100 text-yellow-800 border-yellow-200';
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-6 w-6" />
            Supabase连接诊断
          </CardTitle>
          <div className="flex gap-2">
            <Button
              onClick={runDiagnostics}
              disabled={isRunning}
              size="sm"
              variant="outline"
            >
              {isRunning ? '检查中...' : '重新检查'}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {tests.map((test, index) => (
            <div key={index} className="flex items-start gap-3 p-4 border rounded-lg">
              <div className="flex-shrink-0 mt-0.5">
                {getIcon(test.status)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="font-medium">{test.name}</h3>
                  <Badge className={getBadgeColor(test.status)}>
                    {test.status === 'pending' ? '检查中' :
                     test.status === 'success' ? '成功' : '失败'}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground mb-2">{test.message}</p>
                {test.details && (
                  <details className="text-xs">
                    <summary className="cursor-pointer text-blue-600 hover:text-blue-800">
                      查看详情
                    </summary>
                    <pre className="mt-2 p-2 bg-muted rounded text-xs overflow-auto max-h-40">
                      {JSON.stringify(test.details, null, 2)}
                    </pre>
                  </details>
                )}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Key className="h-5 w-5" />
            环境信息
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div>
              <strong>Supabase URL:</strong>
              <p className="font-mono text-xs mt-1 break-all">
                {process.env.NEXT_PUBLIC_SUPABASE_URL || '未配置'}
              </p>
            </div>
            <div>
              <strong>Anon Key (前20字符):</strong>
              <p className="font-mono text-xs mt-1">
                {process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
                  ? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY.substring(0, 20) + '...'
                  : '未配置'}
              </p>
            </div>
            <div>
              <strong>环境:</strong>
              <p className="text-xs mt-1">
                {process.env.NODE_ENV} - {typeof window !== 'undefined' ? '客户端' : '服务端'}
              </p>
            </div>
            <div>
              <strong>当前域名:</strong>
              <p className="text-xs mt-1">
                {typeof window !== 'undefined' ? window.location.origin : '服务端渲染'}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {tests.some(t => t.status === 'error') && (
        <Card className="border-red-200 bg-red-50">
          <CardHeader>
            <CardTitle className="text-red-800 flex items-center gap-2">
              <XCircle className="h-5 w-5" />
              解决建议
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-red-700">
            <ul className="space-y-2">
              <li>• 确认Vercel环境变量已正确配置（NEXT_PUBLIC_SUPABASE_URL 和 NEXT_PUBLIC_SUPABASE_ANON_KEY）</li>
              <li>• 检查Supabase项目是否暂停或删除</li>
              <li>• 验证RLS策略是否阻止了匿名访问</li>
              <li>• 确认数据库中有数据</li>
              <li>• 尝试运行修复SQL脚本：supabase/fix-production-access.sql</li>
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}