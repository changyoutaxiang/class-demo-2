'use client';
import { useState } from 'react';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { X, Play, Loader2, Check, XCircle, Clock, DollarSign } from 'lucide-react';
import type { TestConfigResponse } from '@/types/ai-config';
interface TestConsoleProps {
  featureKey: string;
  onClose: () => void;
}
export function TestConsole({ featureKey, onClose }: TestConsoleProps) {
  const [testInput, setTestInput] = useState('{}');
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<TestConfigResponse | null>(null);
  const handleTest = async () => {
    try {
      setTesting(true);
      setResult(null);
      let parsedInput: Record<string, any>;
      try {
        parsedInput = JSON.parse(testInput);
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      } catch (e) {
        alert('❌ 输入的JSON格式不正确');
        return;
      }
      const response = await fetch(`/api/ai-config/features/${featureKey}/test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ test_input: parsedInput }),
      });
      const data = await response.json();
      setResult(data);
    } catch (error: unknown) {
      console.error('Test error:', error);
      setResult({
        success: false,
        model_used: 'unknown',
        execution_time_ms: 0,
        error: (error instanceof Error ? error.message : String(error)) || 'Test failed',
      });
    } finally {
      setTesting(false);
    }
  };
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900">🧪 测试AI配置</h3>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              测试输入 (JSON格式)
            </label>
            <textarea
              value={testInput}
              onChange={(e) => setTestInput(e.target.value)}
              rows={8}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono text-sm"
              placeholder='{"description": "测试项目", "goals": "测试目标"}'
            />
            <p className="mt-1 text-xs text-gray-500">
              输入JSON对象，键名对应提示词模板中的变量。例如：{'{"description": "...", "goals": "..."}'  }
            </p>
          </div>
          <div>
            <button
              onClick={handleTest}
              disabled={testing}
              className="w-full px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium"
            >
              {testing ? (
                <><Loader2 className="inline h-5 w-5 mr-2 animate-spin" />测试中...</>
              ) : (
                <><Play className="inline h-5 w-5 mr-2" />运行测试</>
              )}
            </button>
          </div>
          {result && (
            <div className={`border rounded-lg p-4 ${
              result.success ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'
            }`}>
              <div className="flex items-start gap-3 mb-4">
                {result.success ? (
                  <Check className="h-5 w-5 text-green-600 flex-shrink-0" />
                ) : (
                  <XCircle className="h-5 w-5 text-red-600 flex-shrink-0" />
                )}
                <div className="flex-1">
                  <h4 className={`font-semibold ${
                    result.success ? 'text-green-900' : 'text-red-900'
                  }`}>
                    {result.success ? '✅ 测试成功' : '❌ 测试失败'}
                  </h4>
                  <div className="mt-2 grid grid-cols-3 gap-4 text-sm">
                    <div>
                      <span className="text-gray-600">模型:</span>
                      <span className="ml-2 font-medium">{result.model_used}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Clock className="h-4 w-4 text-gray-400" />
                      <span className="text-gray-600">{result.execution_time_ms}ms</span>
                    </div>
                    {result.usage && (
                      <div className="flex items-center gap-1">
                        <DollarSign className="h-4 w-4 text-gray-400" />
                        <span className="text-gray-600">
                          ${result.usage.estimated_cost.toFixed(6)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              {result.usage && (
                <div className="mt-3 p-3 bg-white rounded border border-gray-200 text-sm">
                  <div className="font-medium text-gray-700 mb-2">Token使用情况:</div>
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <span className="text-gray-600">输入:</span>
                      <span className="ml-2 font-medium">{result.usage.prompt_tokens}</span>
                    </div>
                    <div>
                      <span className="text-gray-600">输出:</span>
                      <span className="ml-2 font-medium">{result.usage.completion_tokens}</span>
                    </div>
                    <div>
                      <span className="text-gray-600">总计:</span>
                      <span className="ml-2 font-medium">{result.usage.total_tokens}</span>
                    </div>
                  </div>
                </div>
              )}
              {result.result && (
                <div className="mt-3">
                  <div className="font-medium text-gray-700 mb-2">AI响应:</div>
                  <div className="p-3 bg-white rounded border border-gray-200 max-h-96 overflow-y-auto">
                    <pre className="text-sm whitespace-pre-wrap font-mono text-gray-800">
                      {result.result}
                    </pre>
                  </div>
                </div>
              )}
              {result.error && (
                <div className="mt-3">
                  <div className="font-medium text-red-700 mb-2">错误信息:</div>
                  <div className="p-3 bg-white rounded border border-red-200 text-sm text-red-800">
                    {result.error}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}