'use client';

import React from 'react';
import { ProjectRisk } from '@/types/professional';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

interface RiskMatrixProps {
  risks: ProjectRisk[];
  onRiskClick?: (risk: ProjectRisk) => void;
}

export function RiskMatrix({ risks, onRiskClick }: RiskMatrixProps) {
  // 创建5x5矩阵
  const createMatrix = () => {
    const matrix: Array<Array<ProjectRisk[]>> = [];
    for (let i = 0; i < 5; i++) {
      matrix[i] = [];
      for (let j = 0; j < 5; j++) {
        matrix[i][j] = [];
      }
    }

    // 将风险放入对应的矩阵单元格
    risks.forEach(risk => {
      if (risk.probability && risk.impact) {
        const row = 5 - risk.impact;  // 影响越大，越靠上
        const col = risk.probability - 1;  // 概率越大，越靠右
        matrix[row][col].push(risk);
      }
    });

    return matrix;
  };

  // 获取单元格颜色
  const getCellColor = (probability: number, impact: number) => {
    const score = probability * impact;
    if (score <= 5) return 'bg-green-100 hover:bg-green-200 border-green-300';
    if (score <= 10) return 'bg-yellow-100 hover:bg-yellow-200 border-yellow-300';
    if (score <= 15) return 'bg-orange-100 hover:bg-orange-200 border-orange-300';
    return 'bg-red-100 hover:bg-red-200 border-red-300';
  };

  // 获取风险等级标签
  const getRiskLevel = (score: number) => {
    if (score <= 5) return '低';
    if (score <= 10) return '中';
    if (score <= 15) return '高';
    return '极高';
  };

  const matrix = createMatrix();

  const impactLabels = ['极高', '高', '中', '低', '极低'];
  const probabilityLabels = ['极低', '低', '中', '高', '极高'];

  return (
    <div className="p-6">
      <div className="flex">
        {/* Y轴标签 - 影响 */}
        <div className="flex flex-col justify-between mr-2">
          <div className="text-xs font-medium text-muted-foreground -rotate-90 origin-center h-20 flex items-center">
            影响
          </div>
          {impactLabels.map((label, index) => (
            <div
              key={index}
              className="h-20 flex items-center justify-end pr-2 text-sm text-muted-foreground"
            >
              {label}
            </div>
          ))}
        </div>

        {/* 矩阵主体 */}
        <div>
          <div className="grid grid-cols-5 gap-1">
            {matrix.map((row, rowIndex) => (
              row.map((cellRisks, colIndex) => {
                const probability = colIndex + 1;
                const impact = 5 - rowIndex;
                const score = probability * impact;

                return (
                  <TooltipProvider key={`${rowIndex}-${colIndex}`}>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div
                          className={cn(
                            'w-20 h-20 border-2 rounded-lg cursor-pointer transition-colors',
                            'flex flex-col items-center justify-center',
                            getCellColor(probability, impact)
                          )}
                          onClick={() => {
                            if (cellRisks.length > 0 && onRiskClick) {
                              onRiskClick(cellRisks[0]);
                            }
                          }}
                        >
                          <div className="text-2xl font-bold">
                            {cellRisks.length > 0 ? cellRisks.length : ''}
                          </div>
                          {cellRisks.length === 0 && (
                            <div className="text-xs text-muted-foreground">
                              {getRiskLevel(score)}
                            </div>
                          )}
                        </div>
                      </TooltipTrigger>
                      <TooltipContent>
                        <div className="p-2">
                          <div className="font-medium mb-1">
                            概率: {probabilityLabels[colIndex]} ({probability})
                          </div>
                          <div className="font-medium mb-1">
                            影响: {impactLabels[rowIndex]} ({impact})
                          </div>
                          <div className="font-medium mb-2">
                            风险分数: {score} ({getRiskLevel(score)}风险)
                          </div>
                          {cellRisks.length > 0 && (
                            <div className="border-t pt-2">
                              <div className="font-medium mb-1">
                                风险项 ({cellRisks.length}):
                              </div>
                              {cellRisks.map(risk => (
                                <div key={risk.id} className="text-sm">
                                  • {risk.risk_id}: {risk.risk_name}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                );
              })
            ))}
          </div>

          {/* X轴标签 - 概率 */}
          <div className="grid grid-cols-5 gap-1 mt-2">
            {probabilityLabels.map((label, index) => (
              <div
                key={index}
                className="h-8 flex items-center justify-center text-sm text-muted-foreground"
              >
                {label}
              </div>
            ))}
          </div>
          <div className="text-center mt-1">
            <span className="text-xs font-medium text-muted-foreground">概率</span>
          </div>
        </div>
      </div>

      {/* 图例 */}
      <div className="mt-6 flex items-center justify-center gap-4">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-green-100 border border-green-300 rounded"></div>
          <span className="text-sm">低风险 (1-5)</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-yellow-100 border border-yellow-300 rounded"></div>
          <span className="text-sm">中风险 (6-10)</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-orange-100 border border-orange-300 rounded"></div>
          <span className="text-sm">高风险 (11-15)</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-red-100 border border-red-300 rounded"></div>
          <span className="text-sm">极高风险 (16-25)</span>
        </div>
      </div>
    </div>
  );
}