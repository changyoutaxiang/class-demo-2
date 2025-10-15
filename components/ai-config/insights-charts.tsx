'use client';

/**
 * InsightsCharts - AI配置洞察图表组件
 *
 * 功能:
 * - 使用 recharts 展示趋势数据
 * - 模型使用分布饼图
 * - Token使用和成本趋势折线图
 * - 调用次数柱状图
 *
 * M4.3: 统计数据可视化图表
 */

import { useMemo } from 'react';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { TrendingUp, PieChart as PieChartIcon, BarChart3 } from 'lucide-react';

// ==================== 类型定义 ====================

interface TrendDataPoint {
  date: string;
  tokens: number;
  cost: number;
  calls: number;
  [key: string]: string | number;
}

interface ModelDistribution {
  name: string;
  value: number;
  percentage: number;
  [key: string]: string | number;
}

interface InsightsChartsProps {
  /** 趋势数据 */
  trendData?: TrendDataPoint[];
  /** 模型分布数据 */
  modelDistribution?: ModelDistribution[];
  /** 是否加载中 */
  isLoading?: boolean;
}

// ==================== 配置常量 ====================

const COLORS = [
  '#3b82f6', // blue-500
  '#10b981', // green-500
  '#f59e0b', // amber-500
  '#ef4444', // red-500
  '#8b5cf6', // purple-500
  '#ec4899', // pink-500
  '#14b8a6', // teal-500
  '#f97316', // orange-500
];

// ==================== 工具函数 ====================

function formatCost(value: number): string {
  return `$${value.toFixed(4)}`;
}

function formatTokens(value: number): string {
  if (value >= 1000000) {
    return `${(value / 1000000).toFixed(1)}M`;
  } else if (value >= 1000) {
    return `${(value / 1000).toFixed(1)}K`;
  }
  return value.toString();
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat('zh-CN').format(value);
}

// ==================== 子组件 ====================

/**
 * Tooltip Payload 类型定义
 */
interface TooltipPayload {
  name: string;
  value: number | string;
  color: string;
  payload?: any;
}

interface TooltipProps {
  active?: boolean;
  payload?: TooltipPayload[];
  label?: string;
}

/**
 * 自定义Tooltip
 */
function CustomTooltip({ active, payload, label }: TooltipProps) {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white border border-gray-200 rounded-lg shadow-lg p-3">
        <p className="font-medium text-gray-900 mb-2">{label}</p>
        {payload.map((entry, index) => (
          <p
            key={`tooltip-entry-${index}`}
            className="text-sm"
            style={{ color: entry.color }}
          >
            {entry.name}: {entry.value}
          </p>
        ))}
      </div>
    );
  }
  return null;
}

/**
 * Token使用和成本趋势图
 */
function TrendChart({ data }: { data: TrendDataPoint[] }) {
  return (
    <Card className="border-gray-200">
      <CardHeader>
        <CardTitle className="text-base font-semibold flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-blue-600" />
          Token使用和成本趋势
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 12 }}
              stroke="#6b7280"
            />
            <YAxis
              yAxisId="left"
              tick={{ fontSize: 12 }}
              stroke="#6b7280"
              tickFormatter={formatTokens}
            />
            <YAxis
              yAxisId="right"
              orientation="right"
              tick={{ fontSize: 12 }}
              stroke="#6b7280"
              tickFormatter={formatCost}
            />
            <Tooltip content={<CustomTooltip />} />
            <Legend />
            <Line
              yAxisId="left"
              type="monotone"
              dataKey="tokens"
              name="Tokens"
              stroke="#3b82f6"
              strokeWidth={2}
              dot={{ fill: '#3b82f6', r: 4 }}
              activeDot={{ r: 6 }}
            />
            <Line
              yAxisId="right"
              type="monotone"
              dataKey="cost"
              name="成本 (USD)"
              stroke="#10b981"
              strokeWidth={2}
              dot={{ fill: '#10b981', r: 4 }}
              activeDot={{ r: 6 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

/**
 * 调用次数柱状图
 */
function CallsBarChart({ data }: { data: TrendDataPoint[] }) {
  return (
    <Card className="border-gray-200">
      <CardHeader>
        <CardTitle className="text-base font-semibold flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-purple-600" />
          调用次数趋势
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 12 }}
              stroke="#6b7280"
            />
            <YAxis
              tick={{ fontSize: 12 }}
              stroke="#6b7280"
              tickFormatter={formatNumber}
            />
            <Tooltip content={<CustomTooltip />} />
            <Legend />
            <Bar
              dataKey="calls"
              name="调用次数"
              fill="#8b5cf6"
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

/**
 * 模型使用分布饼图
 */
function ModelDistributionChart({ data }: { data: ModelDistribution[] }) {
  const renderCustomLabel = ({
    cx,
    cy,
    midAngle,
    innerRadius,
    outerRadius,
    percent,
  }: any) => {
    const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
    const x = cx + radius * Math.cos(-midAngle * (Math.PI / 180));
    const y = cy + radius * Math.sin(-midAngle * (Math.PI / 180));

    return (
      <text
        x={x}
        y={y}
        fill="white"
        textAnchor={x > cx ? 'start' : 'end'}
        dominantBaseline="central"
        fontSize={12}
        fontWeight="bold"
      >
        {`${(percent * 100).toFixed(0)}%`}
      </text>
    );
  };

  return (
    <Card className="border-gray-200">
      <CardHeader>
        <CardTitle className="text-base font-semibold flex items-center gap-2">
          <PieChartIcon className="h-5 w-5 text-green-600" />
          模型使用分布
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              labelLine={false}
              label={renderCustomLabel}
              outerRadius={100}
              fill="#8884d8"
              dataKey="value"
            >
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip
              content={({ active, payload }) => {
                if (active && payload && payload.length) {
                  const data = payload[0].payload as ModelDistribution;
                  return (
                    <div className="bg-white border border-gray-200 rounded-lg shadow-lg p-3">
                      <p className="font-medium text-gray-900">{data.name}</p>
                      <p className="text-sm text-gray-600">
                        调用次数: {formatNumber(data.value)}
                      </p>
                      <p className="text-sm text-gray-600">
                        占比: {data.percentage.toFixed(1)}%
                      </p>
                    </div>
                  );
                }
                return null;
              }}
            />
            <Legend
              verticalAlign="bottom"
              height={36}
              formatter={(value, entry: any) => {
                const data = entry.payload as ModelDistribution;
                return `${value} (${data.percentage.toFixed(1)}%)`;
              }}
            />
          </PieChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

/**
 * 加载骨架屏
 */
function ChartSkeleton() {
  return (
    <Card className="border-gray-200">
      <CardHeader>
        <div className="h-6 w-40 bg-gray-200 rounded animate-pulse" />
      </CardHeader>
      <CardContent>
        <div className="h-[300px] bg-gray-100 rounded animate-pulse flex items-center justify-center">
          <p className="text-gray-400">加载图表中...</p>
        </div>
      </CardContent>
    </Card>
  );
}

/**
 * 空状态
 */
function EmptyChart({ title }: { title: string }) {
  return (
    <Card className="border-gray-200">
      <CardHeader>
        <CardTitle className="text-base font-semibold">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-[300px] flex items-center justify-center text-gray-500">
          <div className="text-center">
            <p>暂无数据</p>
            <p className="text-sm text-gray-400 mt-2">开始使用AI功能后将显示图表</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ==================== 主组件 ====================

export function InsightsCharts({
  trendData = [],
  modelDistribution = [],
  isLoading = false,
}: InsightsChartsProps) {
  const hasTrendData = trendData.length > 0;
  const hasModelData = modelDistribution.length > 0;

  return (
    <div className="space-y-6">
      {/* 第一行: Token趋势图和调用次数图 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {isLoading ? (
          <>
            <ChartSkeleton />
            <ChartSkeleton />
          </>
        ) : hasTrendData ? (
          <>
            <TrendChart data={trendData} />
            <CallsBarChart data={trendData} />
          </>
        ) : (
          <>
            <EmptyChart title="Token使用和成本趋势" />
            <EmptyChart title="调用次数趋势" />
          </>
        )}
      </div>

      {/* 第二行: 模型分布图 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {isLoading ? (
          <ChartSkeleton />
        ) : hasModelData ? (
          <ModelDistributionChart data={modelDistribution} />
        ) : (
          <EmptyChart title="模型使用分布" />
        )}

        {/* 预留位置供后续扩展 */}
        <div className="hidden lg:block" />
      </div>
    </div>
  );
}

export default InsightsCharts;
