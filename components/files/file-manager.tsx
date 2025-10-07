"use client";

import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  FolderOpen,
  Upload,
  Search,
  Filter,
  Grid3x3,
  List,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  Download,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  Trash2,
} from "lucide-react";
import { FileUploader } from "./file-uploader";
import { FileList } from "./file-list";
import { FilePreview } from "./file-preview";
import { supabase } from "@/lib/supabase/client";
import { toast } from "sonner";

interface FileManagerProps {
  projectId?: string;
  taskId?: string;
  embedded?: boolean;
}

export function FileManager({ projectId, taskId, embedded = false }: FileManagerProps) {
  const [activeTab, setActiveTab] = useState("upload");
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [selectedFile, setSelectedFile] = useState<any>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [projects, setProjects] = useState<Record<string, unknown>[]>([]);
  const [selectedProject, setSelectedProject] = useState<string>(projectId || "all");

  useEffect(() => {
    if (!embedded) {
      fetchProjects();
    }
  }, [embedded]);

  const fetchProjects = async () => {
    try {
      const { data, error } = await supabase
        .from("projects")
        .select("id, name")
        .order("name");

      if (error) throw error;
      setProjects(data || []);
    } catch (error) {
      console.error("Error fetching projects:", error);
    }
  };

  const handleUploadComplete = () => {
    setRefreshKey((prev) => prev + 1);
    setActiveTab("files");
    toast.success("文件上传成功");
  };

  const handleFilePreview = (file: any) => {
    setSelectedFile(file);
    setPreviewOpen(true);
  };

  const fileTypes = [
    { value: "all", label: "所有类型" },
    { value: "image", label: "图片" },
    { value: "document", label: "文档" },
    { value: "spreadsheet", label: "表格" },
    { value: "pdf", label: "PDF" },
    { value: "archive", label: "压缩包" },
    { value: "other", label: "其他" },
  ];

  const renderContent = () => {
    if (embedded) {
      return (
        <div className="space-y-6">
          <FileUploader
            onUploadComplete={handleUploadComplete}
            projectId={projectId}
            taskId={taskId}
          />
          <FileList
            projectId={projectId}
            taskId={taskId}
            onFilePreview={handleFilePreview}
            refreshTrigger={refreshKey}
            allowActions
            allowSelection
          />
        </div>
      );
    }

    return (
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <div className="flex items-center justify-between">
          <TabsList className="bg-gray-800 border-gray-700">
            <TabsTrigger value="upload">
              <Upload className="h-4 w-4 mr-2" />
              上传文件
            </TabsTrigger>
            <TabsTrigger value="files">
              <FolderOpen className="h-4 w-4 mr-2" />
              文件列表
            </TabsTrigger>
          </TabsList>

          <div className="flex items-center gap-3">
            {activeTab === "files" && (
              <>
                <div className="flex items-center gap-2">
                  <Search className="h-4 w-4 text-gray-400" />
                  <Input
                    placeholder="搜索文件..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-64 bg-gray-800 border-gray-700"
                  />
                </div>

                <Select value={filterType} onValueChange={setFilterType}>
                  <SelectTrigger className="w-32 bg-gray-800 border-gray-700">
                    <Filter className="h-4 w-4 mr-2" />
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-gray-800 border-gray-700">
                    {fileTypes.map((type: any) => (
                      <SelectItem key={type.value} value={type.value}>
                        {type.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {!embedded && (
                  <Select value={selectedProject} onValueChange={setSelectedProject}>
                    <SelectTrigger className="w-48 bg-gray-800 border-gray-700">
                      <SelectValue placeholder="选择项目" />
                    </SelectTrigger>
                    <SelectContent className="bg-gray-800 border-gray-700">
                      <SelectItem value="all">所有项目</SelectItem>
                      {projects.map((project: any) => (
                        <SelectItem key={project.id} value={project.id}>
                          {project.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}

                <div className="flex items-center gap-1 border border-gray-700 rounded-lg p-1">
                  <Button
                    size="sm"
                    variant={viewMode === "list" ? "secondary" : "ghost"}
                    onClick={() => setViewMode("list")}
                    className="h-7 w-7 p-0"
                  >
                    <List className="h-4 w-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant={viewMode === "grid" ? "secondary" : "ghost"}
                    onClick={() => setViewMode("grid")}
                    className="h-7 w-7 p-0"
                  >
                    <Grid3x3 className="h-4 w-4" />
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>

        <TabsContent value="upload" className="space-y-6">
          <Card className="p-6 bg-gray-800 border-gray-700">
            <h3 className="text-lg font-semibold mb-4">上传文件</h3>
            <FileUploader
              onUploadComplete={handleUploadComplete}
              projectId={selectedProject !== "all" ? selectedProject : undefined}
            />
          </Card>
        </TabsContent>

        <TabsContent value="files" className="space-y-6">
          <FileList
            projectId={selectedProject !== "all" ? selectedProject : undefined}
            onFilePreview={handleFilePreview}
            refreshTrigger={refreshKey}
            allowActions
            allowSelection
          />
        </TabsContent>
      </Tabs>
    );
  };

  return (
    <>
      {renderContent()}
      <FilePreview
        file={selectedFile}
        open={previewOpen}
        onOpenChange={setPreviewOpen}
      />
    </>
  );
}

export default FileManager;