"use client";

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/lazy-radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Download,
  Upload,
  FileJson,
  FileText,
  FileSpreadsheet,
  AlertCircle,
  CheckCircle,
  XCircle,
  Archive,
  Database,
} from "lucide-react";
import { toast } from "sonner";
import {
  exportAllData,
  exportProjectData,
  downloadJSON,
  exportTasksToCSV,
  downloadCSV,
  generateProjectReport,
  downloadMarkdown,
} from "@/lib/export/data-export";
import {
  importFromJSON,
  importProjectData,
  importTasksFromCSV,
  ImportOptions,
} from "@/lib/import/data-import";

interface DataManagementProps {
  projects?: Array<{ id: string; name: string }>;
  projectGroups?: Array<{ id: string; name: string }>;
  currentProjectId?: string;
}

export function DataManagement({
  projects = [],
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  projectGroups = [],
  currentProjectId,
}: DataManagementProps) {
  const [exportType, setExportType] = useState<"all" | "project" | "tasks">("all");
  const [exportFormat, setExportFormat] = useState<"json" | "csv" | "markdown">("json");
  const [selectedProjectId, setSelectedProjectId] = useState(currentProjectId || "");
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importOptions, setImportOptions] = useState<ImportOptions>({
    overwrite: false,
    skipExisting: true,
  });
  const [showImportDialog, setShowImportDialog] = useState(false);
  const [importResult, setImportResult] = useState<any>(null);

  // 处理导出
  const handleExport = async () => {
    setExporting(true);

    try {
      if (exportType === "all") {
        // 导出所有数据
        const data = await exportAllData();

        if (exportFormat === "json") {
          downloadJSON(data, "all-projects-backup.json");
          toast.success("已导出所有项目数据");
        } else {
          toast.error("全量导出仅支持JSON格式");
        }
      } else if (exportType === "project" && selectedProjectId) {
        // 导出单个项目
        const data = await exportProjectData(selectedProjectId);
        const projectName = projects.find((p) => p.id === selectedProjectId)?.name || "project";

        if (exportFormat === "json") {
          downloadJSON(data, `${projectName}-export.json`);
          toast.success(`已导出项目 "${projectName}"`);
        } else if (exportFormat === "markdown") {
          const report = generateProjectReport(data);
          downloadMarkdown(report, `${projectName}-report.md`);
          toast.success(`已生成项目报告 "${projectName}"`);
        } else if (exportFormat === "csv") {
          const csvContent = exportTasksToCSV(data.tasks);
          downloadCSV(csvContent, `${projectName}-tasks.csv`);
          toast.success(`已导出任务列表 "${projectName}"`);
        }
      } else if (exportType === "tasks" && selectedProjectId) {
        // 仅导出任务列表
        const data = await exportProjectData(selectedProjectId);
        const projectName = projects.find((p) => p.id === selectedProjectId)?.name || "project";

        if (exportFormat === "csv") {
          const csvContent = exportTasksToCSV(data.tasks);
          downloadCSV(csvContent, `${projectName}-tasks.csv`);
          toast.success("已导出任务列表");
        } else {
          toast.error("任务列表导出仅支持CSV格式");
        }
      } else {
        toast.error("请选择要导出的项目");
      }
    } catch (error) {
      console.error("导出失败:", error);
      toast.error("导出失败，请重试");
    } finally {
      setExporting(false);
    }
  };

  // 处理文件选择
  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setImportFile(file);
      setShowImportDialog(true);
    }
  };

  // 处理导入
  const handleImport = async () => {
    if (!importFile) {
      toast.error("请选择要导入的文件");
      return;
    }

    setImporting(true);
    setImportResult(null);

    try {
      if (importFile.name.endsWith(".json")) {
        // 导入JSON数据
        const data = await importFromJSON(importFile);
        const result = await importProjectData(data, importOptions);

        setImportResult(result);

        if (result.success) {
          toast.success(result.message);
          setShowImportDialog(false);
        } else {
          toast.error(result.message);
        }
      } else if (importFile.name.endsWith(".csv") && selectedProjectId) {
        // 导入CSV任务列表
        const result = await importTasksFromCSV(importFile, selectedProjectId);
        setImportResult(result);

        if (result.success) {
          toast.success(result.message);
          setShowImportDialog(false);
        } else {
          toast.error(result.message);
        }
      } else {
        toast.error("不支持的文件格式");
      }
    } catch (error) {
      console.error("导入失败:", error);
      toast.error(`导入失败: ${error}`);
    } finally {
      setImporting(false);
    }
  };

  return (
    <>
      <div className="space-y-6">
        <Tabs defaultValue="export" className="w-full">
          <TabsList className="bg-[#1e293b] border-[#475569]">
            <TabsTrigger value="export" className="text-gray-300">
              <Download className="h-4 w-4 mr-2" />
              导出数据
            </TabsTrigger>
            <TabsTrigger value="import" className="text-gray-300">
              <Upload className="h-4 w-4 mr-2" />
              导入数据
            </TabsTrigger>
            <TabsTrigger value="backup" className="text-gray-300">
              <Archive className="h-4 w-4 mr-2" />
              备份管理
            </TabsTrigger>
          </TabsList>

          {/* 导出选项卡 */}
          <TabsContent value="export" className="space-y-4">
            <Card className="bg-[#1e293b] border-[#475569]">
              <CardHeader>
                <CardTitle className="text-white">导出数据</CardTitle>
                <CardDescription className="text-gray-400">
                  选择要导出的数据范围和格式
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* 导出范围选择 */}
                <div className="space-y-2">
                  <Label>导出范围</Label>
                  <RadioGroup value={exportType} onValueChange={(v: any) => setExportType(v)}>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="all" id="all" />
                      <Label htmlFor="all" className="font-normal cursor-pointer">
                        所有项目数据（完整备份）
                      </Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="project" id="project" />
                      <Label htmlFor="project" className="font-normal cursor-pointer">
                        单个项目（包含所有任务）
                      </Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="tasks" id="tasks" />
                      <Label htmlFor="tasks" className="font-normal cursor-pointer">
                        任务列表（仅任务数据）
                      </Label>
                    </div>
                  </RadioGroup>
                </div>

                {/* 项目选择 */}
                {(exportType === "project" || exportType === "tasks") && (
                  <div className="space-y-2">
                    <Label>选择项目</Label>
                    <Select value={selectedProjectId} onValueChange={setSelectedProjectId}>
                      <SelectTrigger className="bg-[#0f172a] border-[#475569] text-white">
                        <SelectValue placeholder="请选择项目" />
                      </SelectTrigger>
                      <SelectContent className="bg-[#1e293b] border-[#475569]">
                        {projects.map((project: any) => (
                          <SelectItem key={project.id} value={project.id} className="text-white">
                            {project.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {/* 导出格式选择 */}
                <div className="space-y-2">
                  <Label>导出格式</Label>
                  <div className="grid grid-cols-3 gap-2">
                    <Button
                      variant={exportFormat === "json" ? "default" : "outline"}
                      onClick={() => setExportFormat("json")}
                      className="flex items-center gap-2"
                      disabled={exportType === "tasks"}
                    >
                      <FileJson className="h-4 w-4" />
                      JSON
                    </Button>
                    <Button
                      variant={exportFormat === "csv" ? "default" : "outline"}
                      onClick={() => setExportFormat("csv")}
                      className="flex items-center gap-2"
                      disabled={exportType === "all"}
                    >
                      <FileSpreadsheet className="h-4 w-4" />
                      CSV
                    </Button>
                    <Button
                      variant={exportFormat === "markdown" ? "default" : "outline"}
                      onClick={() => setExportFormat("markdown")}
                      className="flex items-center gap-2"
                      disabled={exportType === "all" || exportType === "tasks"}
                    >
                      <FileText className="h-4 w-4" />
                      Markdown
                    </Button>
                  </div>
                </div>

                {/* 导出按钮 */}
                <Button
                  onClick={handleExport}
                  disabled={
                    exporting ||
                    (exportType !== "all" && !selectedProjectId) ||
                    (exportType === "tasks" && exportFormat !== "csv")
                  }
                  className="w-full bg-[#3b82f6] hover:bg-[#2563eb]"
                >
                  {exporting ? "导出中..." : "导出数据"}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* 导入选项卡 */}
          <TabsContent value="import" className="space-y-4">
            <Card className="bg-[#1e293b] border-[#475569]">
              <CardHeader>
                <CardTitle className="text-white">导入数据</CardTitle>
                <CardDescription className="text-gray-400">
                  从文件导入项目数据
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    支持导入JSON格式的项目备份文件，或CSV格式的任务列表
                  </AlertDescription>
                </Alert>

                <div className="space-y-2">
                  <Label htmlFor="import-file">选择文件</Label>
                  <Input
                    id="import-file"
                    type="file"
                    accept=".json,.csv"
                    onChange={handleFileSelect}
                    className="bg-[#0f172a] border-[#475569] text-white"
                  />
                </div>

                {/* CSV导入需要选择目标项目 */}
                <div className="space-y-2">
                  <Label>目标项目（CSV导入）</Label>
                  <Select value={selectedProjectId} onValueChange={setSelectedProjectId}>
                    <SelectTrigger className="bg-[#0f172a] border-[#475569] text-white">
                      <SelectValue placeholder="选择要导入到的项目" />
                    </SelectTrigger>
                    <SelectContent className="bg-[#1e293b] border-[#475569]">
                      {projects.map((project: any) => (
                        <SelectItem key={project.id} value={project.id} className="text-white">
                          {project.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* 备份管理选项卡 */}
          <TabsContent value="backup" className="space-y-4">
            <Card className="bg-[#1e293b] border-[#475569]">
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <Database className="h-5 w-5" />
                  自动备份
                </CardTitle>
                <CardDescription className="text-gray-400">
                  系统会每日自动备份数据到Supabase
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Alert>
                  <CheckCircle className="h-4 w-4 text-green-500" />
                  <AlertDescription>
                    自动备份已启用，每日凌晨2点自动执行，保留最近30天的备份
                  </AlertDescription>
                </Alert>

                <div className="space-y-2">
                  <div className="flex justify-between items-center py-2 border-b border-[#475569]">
                    <span className="text-gray-400">备份频率</span>
                    <span className="text-white">每日</span>
                  </div>
                  <div className="flex justify-between items-center py-2 border-b border-[#475569]">
                    <span className="text-gray-400">保留期限</span>
                    <span className="text-white">30天</span>
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-400">存储位置</span>
                    <span className="text-white">Supabase Storage</span>
                  </div>
                </div>

                <Button
                  onClick={() => handleExport()}
                  className="w-full bg-[#3b82f6] hover:bg-[#2563eb]"
                >
                  立即创建备份
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* 导入确认对话框 */}
      <Dialog open={showImportDialog} onOpenChange={setShowImportDialog}>
        <DialogContent className="bg-[#1e293b] border-[#475569]">
          <DialogHeader>
            <DialogTitle className="text-white">确认导入</DialogTitle>
            <DialogDescription className="text-gray-400">
              {importFile?.name}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>导入选项</Label>
              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="skip-existing"
                    checked={importOptions.skipExisting}
                    onCheckedChange={(checked) =>
                      setImportOptions({ ...importOptions, skipExisting: !!checked })
                    }
                  />
                  <Label htmlFor="skip-existing" className="font-normal cursor-pointer">
                    跳过已存在的项目
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="overwrite"
                    checked={importOptions.overwrite}
                    onCheckedChange={(checked) =>
                      setImportOptions({ ...importOptions, overwrite: !!checked })
                    }
                  />
                  <Label htmlFor="overwrite" className="font-normal cursor-pointer">
                    覆盖同名项目（慎用）
                  </Label>
                </div>
              </div>
            </div>

            {/* 导入结果 */}
            {importResult && (
              <Alert className={importResult.success ? "border-green-500" : "border-red-500"}>
                {importResult.success ? (
                  <CheckCircle className="h-4 w-4 text-green-500" />
                ) : (
                  <XCircle className="h-4 w-4 text-red-500" />
                )}
                <AlertDescription>
                  <div className="space-y-2">
                    <p>{importResult.message}</p>
                    {importResult.imported && (
                      <ul className="text-sm text-gray-400">
                        <li>项目: {importResult.imported.projects}</li>
                        <li>任务: {importResult.imported.tasks}</li>
                        <li>子任务: {importResult.imported.subtasks}</li>
                      </ul>
                    )}
                    {importResult.errors && importResult.errors.length > 0 && (
                      <div className="text-sm text-red-400">
                        {importResult.errors.slice(0, 5).map((error: string, index: number) => (
                          <div key={index}>• {error}</div>
                        ))}
                      </div>
                    )}
                  </div>
                </AlertDescription>
              </Alert>
            )}
          </div>

          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => setShowImportDialog(false)}
              disabled={importing}
            >
              取消
            </Button>
            <Button
              onClick={handleImport}
              disabled={importing || !importFile}
              className="bg-[#3b82f6] hover:bg-[#2563eb]"
            >
              {importing ? "导入中..." : "开始导入"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}