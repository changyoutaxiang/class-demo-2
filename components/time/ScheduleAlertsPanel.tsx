'use client';

import React, { useState } from 'react';
import { ScheduleAlert } from '@/types/professional';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  AlertTriangle,
  Clock,
  Users,
  Target,
  TrendingDown,
  CheckCircle,
  X,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  RefreshCw,
  Bell,
  Shield
} from 'lucide-react';
import { useTimezone } from '@/lib/hooks/useTimezone';

interface ScheduleAlertsPanelProps {
  alerts: ScheduleAlert[];
  onResolveAlert: (alertId: string) => void;
  onDeleteAlert: (alertId: string) => void;
  onAutoCheck: (projectId: string) => void;
  isLoading?: boolean;
}

export function ScheduleAlertsPanel({
  alerts,
  onResolveAlert,
  onDeleteAlert,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  onAutoCheck,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  isLoading = false
}: ScheduleAlertsPanelProps) {
  const { formatters } = useTimezone();
  const [severityFilter, setSeverityFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('active');

  // 筛选预警
  const filteredAlerts = alerts.filter(alert => {
    if (severityFilter !== 'all' && alert.severity !== severityFilter) return false;
    if (typeFilter !== 'all' && alert.rule_type !== typeFilter) return false;
    if (statusFilter === 'active' && !alert.is_active) return false;
    if (statusFilter === 'resolved' && alert.is_active) return false;
    return true;
  });

  // 获取严重程度颜色
  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical':
        return 'bg-red-500 text-white';
      case 'high':
        return 'bg-red-400 text-white';
      case 'medium':
        return 'bg-yellow-500 text-black';
      case 'low':
        return 'bg-blue-500 text-white';
      default:
        return 'bg-gray-500 text-white';
    }
  };

  // 获取预警类型图标
  const getAlertTypeIcon = (type: string) => {
    switch (type) {
      case 'delay_risk':
        return <Clock className="h-4 w-4" />;
      case 'critical_path_extension':
        return <TrendingDown className="h-4 w-4" />;
      case 'resource_conflict':
        return <Users className="h-4 w-4" />;
      case 'milestone_risk':
        return <Target className="h-4 w-4" />;
      default:
        return <AlertTriangle className="h-4 w-4" />;
    }
  };

  // 获取预警类型标签
  const getAlertTypeLabel = (type: string) => {
    switch (type) {
      case 'delay_risk':
        return '延期风险';
      case 'critical_path_extension':
        return '关键路径延长';
      case 'resource_conflict':
        return '资源冲突';
      case 'milestone_risk':
        return '里程碑风险';
      default:
        return '其他预警';
    }
  };

  // 获取严重程度标签
  const getSeverityLabel = (severity: string) => {
    switch (severity) {
      case 'critical':
        return '紧急';
      case 'high':
        return '高';
      case 'medium':
        return '中';
      case 'low':
        return '低';
      default:
        return '未知';
    }
  };

  // 统计数据
  const stats = {
    total: alerts.length,
    active: alerts.filter(a => a.is_active).length,
    critical: alerts.filter(a => a.is_active && (a.severity === 'critical' || a.severity === 'high')).length,
    resolved: alerts.filter(a => !a.is_active).length
  };

  return (
    <div className="space-y-6">
      {/* 统计概览 */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">总预警</CardTitle>
            <Bell className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.total}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">活跃预警</CardTitle>
            <AlertTriangle className="h-4 w-4 text-orange-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">{stats.active}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">严重预警</CardTitle>
            <Shield className="h-4 w-4 text-red-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">{stats.critical}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">已解决</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{stats.resolved}</div>
          </CardContent>
        </Card>
      </div>

      {/* 筛选和操作 */}
      <Card>
        <CardHeader>
          <CardTitle>预警管理</CardTitle>
          <CardDescription>监控和管理项目进度预警</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4 mb-6">
            <Select value={severityFilter} onValueChange={setSeverityFilter}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="筛选严重程度" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">所有严重程度</SelectItem>
                <SelectItem value="critical">紧急</SelectItem>
                <SelectItem value="high">高</SelectItem>
                <SelectItem value="medium">中</SelectItem>
                <SelectItem value="low">低</SelectItem>
              </SelectContent>
            </Select>

            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="筛选预警类型" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">所有类型</SelectItem>
                <SelectItem value="delay_risk">延期风险</SelectItem>
                <SelectItem value="critical_path_extension">关键路径延长</SelectItem>
                <SelectItem value="resource_conflict">资源冲突</SelectItem>
                <SelectItem value="milestone_risk">里程碑风险</SelectItem>
              </SelectContent>
            </Select>

            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="筛选状态" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">所有状态</SelectItem>
                <SelectItem value="active">活跃预警</SelectItem>
                <SelectItem value="resolved">已解决</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* 预警列表 */}
          <div className="space-y-4">
            {filteredAlerts.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Shield className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>没有找到匹配的预警信息</p>
              </div>
            ) : (
              filteredAlerts.map((alert: any) => (
                <div
                  key={alert.id}
                  className={`p-4 border-l-4 rounded-r-lg ${
                    alert.severity === 'critical' ? 'border-red-500 bg-red-50' :
                    alert.severity === 'high' ? 'border-red-400 bg-red-50' :
                    alert.severity === 'medium' ? 'border-yellow-400 bg-yellow-50' :
                    'border-blue-400 bg-blue-50'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-start space-x-3">
                      <div className="mt-1">
                        {getAlertTypeIcon(alert.rule_type)}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center space-x-2 mb-2">
                          <Badge className={getSeverityColor(alert.severity)}>
                            {getSeverityLabel(alert.severity)}
                          </Badge>
                          <Badge variant="outline">
                            {getAlertTypeLabel(alert.rule_type)}
                          </Badge>
                          {!alert.is_active && (
                            <Badge className="bg-green-100 text-green-800">
                              已解决
                            </Badge>
                          )}
                        </div>
                        <div className="font-medium mb-2">{alert.message}</div>
                        <div className="text-sm text-muted-foreground mb-2">
                          触发条件: {alert.trigger_condition}
                        </div>
                        <div className="text-sm text-muted-foreground">
                          当前值: {alert.current_value} | 阈值: {alert.threshold_value}
                        </div>
                        {alert.recommended_actions && alert.recommended_actions.length > 0 && (
                          <div className="mt-3">
                            <div className="text-sm font-medium mb-1">建议措施:</div>
                            <ul className="text-sm text-muted-foreground space-y-1">
                              {alert.recommended_actions.map((action: string, index: number) => (
                                <li key={index} className="flex items-start space-x-2">
                                  <span className="mt-1.5 h-1 w-1 bg-gray-400 rounded-full flex-shrink-0"></span>
                                  <span>{action}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                        <div className="text-xs text-muted-foreground mt-2">
                          创建时间: {formatters.formatDateTime(alert.created_at)}
                          {alert.resolved_at && (
                            <span> | 解决时间: {formatters.formatDateTime(alert.resolved_at)}</span>
                          )}
                        </div>
                      </div>
                    </div>
                    {alert.is_active && (
                      <div className="flex items-center space-x-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => onResolveAlert(alert.id)}
                        >
                          <CheckCircle className="h-4 w-4 mr-1" />
                          解决
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => onDeleteAlert(alert.id)}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}