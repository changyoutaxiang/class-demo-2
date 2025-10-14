'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { usePerformanceReport } from '@/hooks/usePerformanceMonitor';
import { Activity, BarChart3, Clock, Database, Network, RefreshCw, TrendingUp, Zap } from 'lucide-react';

/**
 * 性能基准测试页面
 * Week 3 Day 5: 验证性能优化效果
 */
export default function PerformanceTestPage() {
  // ✅ Fix: 所有 Hooks 必须在条件判断之前调用
  const { metrics, printReport, reset, exportData } = usePerformanceReport();
  const [isTestRunning, setIsTestRunning] = useState(false);
  const [testResults, setTestResults] = useState<any>(null);

  // ✅ Fix: 生产环境保护（在 Hooks 之后）
  if (process.env.NODE_ENV === 'production') {
    return (
      <div className="container max-w-2xl py-16 text-center">
        <h1 className="text-3xl font-bold mb-4">性能测试页面</h1>
        <p className="text-muted-foreground">
          此页面仅在开发环境可用
        </p>
      </div>
    );
  }

  // 运行性能测试
  const runPerformanceTest = async () => {
    setIsTestRunning(true);

    try {
      // 1. 重置监控数据
      reset();

      // 2. 等待 3 秒让应用正常运行
      await new Promise(resolve => setTimeout(resolve, 3000));

      // 3. 获取当前指标
      const currentMetrics = metrics;

      // 4. 生成测试结果
      setTestResults({
        timestamp: new Date().toISOString(),
        metrics: currentMetrics,
        passed: currentMetrics.avgRenderTime < 20 && currentMetrics.cacheHitRate > 0.6,
      });

      // 5. 打印详细报告
      printReport();
    } finally {
      setIsTestRunning(false);
    }
  };

  // 导出测试结果
  const exportResults = () => {
    const json = exportData();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `performance-test-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="container max-w-7xl py-8 space-y-6">
      {/* 页面标题 */}
      <div className="space-y-2">
        <h1 className="text-3xl font-bold">性能基准测试</h1>
        <p className="text-muted-foreground">
          验证 Week 3 性能优化效果
        </p>
      </div>

      {/* 测试控制 */}
      <div className="flex items-center gap-3">
        <Button
          onClick={runPerformanceTest}
          disabled={isTestRunning}
          size="lg"
        >
          {isTestRunning ? (
            <>
              <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
              测试中...
            </>
          ) : (
            <>
              <Zap className="mr-2 h-4 w-4" />
              运行基准测试
            </>
          )}
        </Button>

        <Button onClick={reset} variant="outline">
          <RefreshCw className="mr-2 h-4 w-4" />
          重置数据
        </Button>

        <Button onClick={exportResults} variant="outline">
          <BarChart3 className="mr-2 h-4 w-4" />
          导出结果
        </Button>
      </div>

      {/* 实时指标 */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {/* 渲染性能 */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              平均渲染时间
            </CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {metrics.avgRenderTime.toFixed(2)}ms
            </div>
            <p className="text-xs text-muted-foreground">
              {metrics.avgRenderTime < 16 ? (
                <Badge variant="default" className="mt-1">
                  ✅ 优秀 (60fps)
                </Badge>
              ) : metrics.avgRenderTime < 20 ? (
                <Badge variant="secondary" className="mt-1">
                  ⚠️ 良好
                </Badge>
              ) : (
                <Badge variant="destructive" className="mt-1">
                  ❌ 需优化
                </Badge>
              )}
            </p>
          </CardContent>
        </Card>

        {/* 缓存命中率 */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              缓存命中率
            </CardTitle>
            <Database className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {(metrics.cacheHitRate * 100).toFixed(1)}%
            </div>
            <p className="text-xs text-muted-foreground">
              {metrics.cacheHitRate > 0.7 ? (
                <Badge variant="default" className="mt-1">
                  ✅ 优秀
                </Badge>
              ) : metrics.cacheHitRate > 0.5 ? (
                <Badge variant="secondary" className="mt-1">
                  ⚠️ 良好
                </Badge>
              ) : (
                <Badge variant="destructive" className="mt-1">
                  ❌ 需优化
                </Badge>
              )}
            </p>
          </CardContent>
        </Card>

        {/* 网络请求 */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              平均请求时间
            </CardTitle>
            <Network className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {metrics.avgRequestTime.toFixed(0)}ms
            </div>
            <p className="text-xs text-muted-foreground">
              {metrics.avgRequestTime < 500 ? (
                <Badge variant="default" className="mt-1">
                  ✅ 快速
                </Badge>
              ) : metrics.avgRequestTime < 1000 ? (
                <Badge variant="secondary" className="mt-1">
                  ⚠️ 正常
                </Badge>
              ) : (
                <Badge variant="destructive" className="mt-1">
                  ❌ 较慢
                </Badge>
              )}
            </p>
          </CardContent>
        </Card>

        {/* 总渲染次数 */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              总渲染次数
            </CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {metrics.renderTimes.length}
            </div>
            <p className="text-xs text-muted-foreground">
              最长: {metrics.maxRenderTime.toFixed(1)}ms
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 测试结果 */}
      {testResults && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>测试结果</CardTitle>
                <CardDescription>
                  完成时间: {new Date(testResults.timestamp).toLocaleString()}
                </CardDescription>
              </div>
              {testResults.passed ? (
                <Badge variant="default" className="text-lg px-4 py-2">
                  ✅ 测试通过
                </Badge>
              ) : (
                <Badge variant="destructive" className="text-lg px-4 py-2">
                  ❌ 需要优化
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-1">
                <p className="text-sm font-medium">渲染性能</p>
                <div className="flex items-center gap-2">
                  <TrendingUp className={`h-4 w-4 ${testResults.metrics.avgRenderTime < 20 ? 'text-green-500' : 'text-red-500'}`} />
                  <span className="text-2xl font-bold">
                    {testResults.metrics.avgRenderTime.toFixed(2)}ms
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  目标: &lt;20ms
                </p>
              </div>

              <div className="space-y-1">
                <p className="text-sm font-medium">缓存效率</p>
                <div className="flex items-center gap-2">
                  <Database className={`h-4 w-4 ${testResults.metrics.cacheHitRate > 0.6 ? 'text-green-500' : 'text-red-500'}`} />
                  <span className="text-2xl font-bold">
                    {(testResults.metrics.cacheHitRate * 100).toFixed(1)}%
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  目标: &gt;60%
                </p>
              </div>

              <div className="space-y-1">
                <p className="text-sm font-medium">网络性能</p>
                <div className="flex items-center gap-2">
                  <Network className={`h-4 w-4 ${testResults.metrics.avgRequestTime < 1000 ? 'text-green-500' : 'text-red-500'}`} />
                  <span className="text-2xl font-bold">
                    {testResults.metrics.avgRequestTime.toFixed(0)}ms
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  目标: &lt;1000ms
                </p>
              </div>
            </div>

            <div className="pt-4 border-t">
              <h4 className="font-medium mb-2">优化建议</h4>
              <ul className="space-y-1 text-sm text-muted-foreground">
                {testResults.metrics.avgRenderTime > 20 && (
                  <li>• 平均渲染时间超过 20ms，建议使用 React.memo 或 useMemo 优化</li>
                )}
                {testResults.metrics.cacheHitRate < 0.6 && (
                  <li>• 缓存命中率较低，考虑增加 staleTime 配置</li>
                )}
                {testResults.metrics.avgRequestTime > 1000 && (
                  <li>• 平均请求时间较长，考虑优化 API 性能或使用缓存</li>
                )}
                {testResults.passed && (
                  <li className="text-green-600">• 性能表现优秀，无明显瓶颈！🎉</li>
                )}
              </ul>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 使用说明 */}
      <Card>
        <CardHeader>
          <CardTitle>使用说明</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div>
            <p className="font-medium mb-1">1. 运行测试</p>
            <p className="text-muted-foreground">
              点击&ldquo;运行基准测试&rdquo;按钮，系统将在 3 秒后自动收集性能指标并生成报告。
            </p>
          </div>
          <div>
            <p className="font-medium mb-1">2. 查看报告</p>
            <p className="text-muted-foreground">
              测试完成后，可以查看详细的性能指标和优化建议。绿色表示优秀，黄色表示良好，红色表示需要优化。
            </p>
          </div>
          <div>
            <p className="font-medium mb-1">3. 导出结果</p>
            <p className="text-muted-foreground">
              点击"导出结果"按钮，可以将性能数据导出为 JSON 文件，用于后续分析和对比。
            </p>
          </div>
          <div>
            <p className="font-medium mb-1">4. 性能目标</p>
            <ul className="text-muted-foreground list-disc list-inside space-y-1 mt-2">
              <li>平均渲染时间: &lt;20ms (16ms 为 60fps 理想值)</li>
              <li>缓存命中率: &gt;60% (越高越好)</li>
              <li>平均请求时间: &lt;1000ms (越低越好)</li>
              <li>请求成功率: &gt;90%</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
