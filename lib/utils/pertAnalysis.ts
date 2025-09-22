import { ThreePointEstimate, PERTAnalysis } from '@/types/professional';

/**
 * 计算PERT分析结果
 * @param estimate 三点估算数据
 * @returns PERT分析结果
 */
export function calculatePERTAnalysis(estimate: ThreePointEstimate): PERTAnalysis {
  const { optimistic, most_likely, pessimistic, expected, standard_deviation } = estimate;

  // 计算概率范围 (基于正态分布)
  const probability_ranges = [
    {
      confidence: 68,  // 1σ
      min_duration: expected - standard_deviation,
      max_duration: expected + standard_deviation,
    },
    {
      confidence: 95,  // 2σ
      min_duration: expected - 2 * standard_deviation,
      max_duration: expected + 2 * standard_deviation,
    },
    {
      confidence: 99.7,  // 3σ
      min_duration: expected - 3 * standard_deviation,
      max_duration: expected + 3 * standard_deviation,
    },
  ];

  // 变异系数 (CV) = 标准差 / 期望值
  const variability = expected > 0 ? (standard_deviation / expected) * 100 : 0;

  // 评估进度风险
  let schedule_risk: 'low' | 'medium' | 'high';
  if (variability <= 15) {
    schedule_risk = 'low';
  } else if (variability <= 30) {
    schedule_risk = 'medium';
  } else {
    schedule_risk = 'high';
  }

  // 建议缓冲时间 (基于标准差和风险水平)
  let buffer_multiplier = 1;
  if (schedule_risk === 'medium') buffer_multiplier = 1.5;
  if (schedule_risk === 'high') buffer_multiplier = 2;

  const buffer_recommendation = standard_deviation * buffer_multiplier;

  return {
    task_id: estimate.task_id,
    three_point_estimate: estimate,
    probability_ranges,
    risk_assessment: {
      schedule_risk,
      variability: Number(variability.toFixed(2)),
      buffer_recommendation: Number(buffer_recommendation.toFixed(2)),
    },
  };
}

/**
 * 计算多个任务的组合PERT分析
 * @param estimates 多个三点估算
 * @returns 组合分析结果
 */
export function calculateCombinedPERT(estimates: ThreePointEstimate[]) {
  if (estimates.length === 0) {
    return null;
  }

  // 计算总期望时间 (各任务期望时间之和)
  const totalExpected = estimates.reduce((sum, est) => sum + est.expected, 0);

  // 计算总方差 (各任务方差之和，假设任务独立)
  const totalVariance = estimates.reduce((sum, est) => sum + est.variance, 0);

  // 计算总标准差
  const totalStandardDeviation = Math.sqrt(totalVariance);

  // 计算组合概率范围
  const combinedRanges = [
    {
      confidence: 68,
      min_duration: totalExpected - totalStandardDeviation,
      max_duration: totalExpected + totalStandardDeviation,
    },
    {
      confidence: 95,
      min_duration: totalExpected - 2 * totalStandardDeviation,
      max_duration: totalExpected + 2 * totalStandardDeviation,
    },
    {
      confidence: 99.7,
      min_duration: totalExpected - 3 * totalStandardDeviation,
      max_duration: totalExpected + 3 * totalStandardDeviation,
    },
  ];

  return {
    totalExpected: Number(totalExpected.toFixed(2)),
    totalStandardDeviation: Number(totalStandardDeviation.toFixed(2)),
    totalVariance: Number(totalVariance.toFixed(2)),
    combinedRanges,
    taskCount: estimates.length,
  };
}

/**
 * 估算项目完成概率
 * @param targetDuration 目标工期
 * @param expectedDuration 期望工期
 * @param standardDeviation 标准差
 * @returns 按期完成的概率 (0-1)
 */
export function calculateCompletionProbability(
  targetDuration: number,
  expectedDuration: number,
  standardDeviation: number
): number {
  if (standardDeviation === 0) {
    return targetDuration >= expectedDuration ? 1 : 0;
  }

  // 计算Z分数
  const zScore = (targetDuration - expectedDuration) / standardDeviation;

  // 使用累积标准正态分布近似计算
  return normalCDF(zScore);
}

/**
 * 标准正态分布累积分布函数的近似计算
 * @param z Z分数
 * @returns 累积概率
 */
function normalCDF(z: number): number {
  // 使用Abramowitz和Stegun近似公式
  const sign = z >= 0 ? 1 : -1;
  z = Math.abs(z);

  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;

  const t = 1.0 / (1.0 + p * z);
  const y = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-z * z);

  return 0.5 * (1.0 + sign * y);
}

/**
 * 生成进度建议
 * @param analysis PERT分析结果
 * @returns 建议列表
 */
export function generateScheduleRecommendations(analysis: PERTAnalysis): string[] {
  const recommendations: string[] = [];
  const { risk_assessment, three_point_estimate } = analysis;

  // 基于风险水平的建议
  if (risk_assessment.schedule_risk === 'high') {
    recommendations.push('高风险任务，建议增加缓冲时间');
    recommendations.push('考虑分解任务以降低不确定性');
    recommendations.push('安排经验丰富的团队成员');
  } else if (risk_assessment.schedule_risk === 'medium') {
    recommendations.push('中等风险，建议适当增加缓冲时间');
    recommendations.push('密切监控进度，及时调整');
  } else {
    recommendations.push('低风险任务，可按期望时间规划');
  }

  // 基于变异系数的建议
  if (risk_assessment.variability > 25) {
    recommendations.push('变异性较大，建议进行更详细的任务分析');
  }

  // 基于估算值的建议
  const ratio = three_point_estimate.pessimistic / three_point_estimate.optimistic;
  if (ratio > 3) {
    recommendations.push('乐观和悲观估算差异过大，建议重新评估');
  }

  return recommendations;
}