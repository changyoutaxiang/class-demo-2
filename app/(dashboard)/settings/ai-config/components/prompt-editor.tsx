'use client';

import { useState } from 'react';
import { FileText, Code, Eye, EyeOff, Copy, Check } from 'lucide-react';

interface PromptEditorProps {
  systemPrompt: string;
  userPromptTemplate: string;
  onSystemPromptChange: (value: string) => void;
  onUserPromptTemplateChange: (value: string) => void;
}

export function PromptEditor({
  systemPrompt,
  userPromptTemplate,
  onSystemPromptChange,
  onUserPromptTemplateChange,
}: PromptEditorProps) {
  const [showSystemPreview, setShowSystemPreview] = useState(false);
  const [showUserPreview, setShowUserPreview] = useState(false);
  const [copiedSystem, setCopiedSystem] = useState(false);
  const [copiedUser, setCopiedUser] = useState(false);

  const handleCopy = async (text: string, setCopied: (v: boolean) => void) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-6">
      <h3 className="text-lg font-semibold text-gray-900 mb-4">📝 提示词配置</h3>

      <div className="space-y-6">
        <div>
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
                <Code className="h-4 w-4" />
                系统提示词 (System Prompt)
              </label>
              <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded">
                📋 数据库当前配置
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => handleCopy(systemPrompt, setCopiedSystem)}
                className="text-xs text-gray-600 hover:text-gray-900 flex items-center gap-1"
              >
                {copiedSystem ? (
                  <><Check className="h-3 w-3" /> 已复制</>
                ) : (
                  <><Copy className="h-3 w-3" /> 复制</>
                )}
              </button>
              <button
                onClick={() => setShowSystemPreview(!showSystemPreview)}
                className="text-xs text-gray-600 hover:text-gray-900 flex items-center gap-1"
              >
                {showSystemPreview ? (
                  <><EyeOff className="h-3 w-3" /> 隐藏预览</>
                ) : (
                  <><Eye className="h-3 w-3" /> 显示预览</>
                )}
              </button>
            </div>
          </div>

          {showSystemPreview ? (
            <div className="p-4 bg-gray-50 border border-gray-200 rounded-lg whitespace-pre-wrap text-sm font-mono text-gray-800 max-h-96 overflow-y-auto">
              {systemPrompt}
            </div>
          ) : (
            <textarea
              value={systemPrompt}
              onChange={(e) => onSystemPromptChange(e.target.value)}
              rows={10}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono text-sm resize-y text-gray-900 bg-white"
              placeholder="定义AI的角色、行为和约束..."
            />
          )}

          <p className="mt-2 text-xs text-gray-500">
            <strong>💡 提示：</strong>上方显示的是数据库中当前生效的配置。你可以直接在此基础上进行编辑和微调。
          </p>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
                <FileText className="h-4 w-4" />
                用户提示词模板 (User Prompt Template)
              </label>
              <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded">
                📋 数据库当前配置
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => handleCopy(userPromptTemplate, setCopiedUser)}
                className="text-xs text-gray-600 hover:text-gray-900 flex items-center gap-1"
              >
                {copiedUser ? (
                  <><Check className="h-3 w-3" /> 已复制</>
                ) : (
                  <><Copy className="h-3 w-3" /> 复制</>
                )}
              </button>
              <button
                onClick={() => setShowUserPreview(!showUserPreview)}
                className="text-xs text-gray-600 hover:text-gray-900 flex items-center gap-1"
              >
                {showUserPreview ? (
                  <><EyeOff className="h-3 w-3" /> 隐藏预览</>
                ) : (
                  <><Eye className="h-3 w-3" /> 显示预览</>
                )}
              </button>
            </div>
          </div>

          {showUserPreview ? (
            <div className="p-4 bg-gray-50 border border-gray-200 rounded-lg whitespace-pre-wrap text-sm font-mono text-gray-800 max-h-96 overflow-y-auto">
              {userPromptTemplate}
            </div>
          ) : (
            <textarea
              value={userPromptTemplate}
              onChange={(e) => onUserPromptTemplateChange(e.target.value)}
              rows={10}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono text-sm resize-y text-gray-900 bg-white"
              placeholder="用户提示词模板，可以使用 {{变量名}} 来插入动态内容..."
            />
          )}

          <div className="mt-2 space-y-1">
            <p className="text-xs text-gray-500">
              <strong>💡 提示：</strong>上方显示的是数据库中当前生效的配置。你可以直接在此基础上进行编辑和微调。
            </p>
            <p className="text-xs text-gray-500 mt-2">
              <strong>变量插值支持：</strong>
              <code className="px-2 py-1 bg-gray-100 text-xs rounded ml-2">{'{{变量名}}'}</code>
              <code className="px-2 py-1 bg-gray-100 text-xs rounded ml-2">{'{{#if 条件}}...{{/if}}'}</code>
            </p>
          </div>
        </div>

        <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <div className="flex items-start gap-2">
            <div className="text-sm text-blue-800">
              <strong>💡 提示：</strong> 修改提示词可能会显著影响AI的输出质量。建议在保存前使用"测试"功能验证效果。
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}