"use client";

import { useState, useEffect } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Download,
  Eye,
  Link2,
  Trash2,
  MoreVertical,
  FileText,
  Image,
  FileSpreadsheet,
  FileArchive,
  File,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  History,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  Edit,
} from "lucide-react";
import { storageClient } from "@/lib/storage/storage-client";
import { supabase } from "@/lib/supabase/client";
import { formatDistanceToNow } from "date-fns";
import { zhCN } from "date-fns/locale";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface FileListProps {
  projectId?: string;
  taskId?: string;
  onFileSelect?: (file: any) => void;
  onFilePreview?: (file: any) => void;
  allowSelection?: boolean;
  allowActions?: boolean;
  refreshTrigger?: number;
}

interface FileItem {
  id: string;
  filename: string;
  file_path: string;
  file_size: number;
  file_type: string;
  url: string;
  created_at: string;
  project_id?: string;
  task_id?: string;
  uploaded_by?: string;
}

export function FileList({
  projectId,
  taskId,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  onFileSelect,
  onFilePreview,
  allowSelection = false,
  allowActions = true,
  refreshTrigger,
}: FileListProps) {
  const [files, setFiles] = useState<FileItem[]>([]);
  const [selectedFiles, setSelectedFiles] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState<"name" | "date" | "size">("date");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  useEffect(() => {
    fetchFiles();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, taskId, refreshTrigger]);

  const fetchFiles = async () => {
    try {
      setLoading(true);
      let query = supabase.from("attachments").select("*");

      if (projectId) {
        query = query.eq("project_id", projectId);
      }
      if (taskId) {
        query = query.eq("task_id", taskId);
      }

      const { data, error } = await query.order("created_at", { ascending: false });

      if (error) throw error;
      setFiles((data || []) as unknown as FileItem[]);
    } catch (error) {
      console.error("Error fetching files:", error);
      toast.error("获取文件列表失败");
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async (file: FileItem) => {
    try {
      const blob = await storageClient.downloadFile(file.file_path);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = file.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success(`已下载: ${file.filename}`);
    } catch (error) {
      console.error("Error downloading file:", error);
      toast.error("下载文件失败");
    }
  };

  const handleDelete = async (file: FileItem) => {
    if (!confirm(`确定要删除文件 "${file.filename}" 吗？`)) {
      return;
    }

    try {
      await storageClient.deleteFile(file.file_path);
      toast.success("文件已删除");
      fetchFiles();
    } catch (error) {
      console.error("Error deleting file:", error);
      toast.error("删除文件失败");
    }
  };

  const handleBatchDelete = async () => {
    if (selectedFiles.size === 0) {
      toast.error("请选择要删除的文件");
      return;
    }

    if (!confirm(`确定要删除 ${selectedFiles.size} 个文件吗？`)) {
      return;
    }

    try {
      const filePaths = files
        .filter((f: any) => selectedFiles.has(f.id))
        .map((f: any) => f.file_path);

      await storageClient.deleteMultipleFiles(filePaths);
      toast.success(`已删除 ${selectedFiles.size} 个文件`);
      setSelectedFiles(new Set());
      fetchFiles();
    } catch (error) {
      console.error("Error deleting files:", error);
      toast.error("批量删除失败");
    }
  };

  const handleShareLink = async (file: FileItem) => {
    try {
      const shareUrl = await storageClient.createShareLink(
        file.file_path,
        7 * 24 * 60 * 60 // 7天
      );
      await navigator.clipboard.writeText(shareUrl);
      toast.success("分享链接已复制到剪贴板（有效期7天）");
    } catch (error) {
      console.error("Error creating share link:", error);
      toast.error("创建分享链接失败");
    }
  };

  const toggleFileSelection = (fileId: string) => {
    setSelectedFiles((prev) => {
      const updated = new Set(prev);
      if (updated.has(fileId)) {
        updated.delete(fileId);
      } else {
        updated.add(fileId);
      }
      return updated;
    });
  };

  const toggleAllSelection = () => {
    if (selectedFiles.size === files.length) {
      setSelectedFiles(new Set());
    } else {
      setSelectedFiles(new Set(files.map((f: any) => f.id)));
    }
  };

  const getFileIcon = (fileType: string) => {
    if (fileType.startsWith("image/")) {
      return <Image className="h-5 w-5 text-blue-400" />;
    }
    if (fileType.includes("pdf")) {
      return <FileText className="h-5 w-5 text-red-400" />;
    }
    if (fileType.includes("spreadsheet") || fileType.includes("excel")) {
      return <FileSpreadsheet className="h-5 w-5 text-green-400" />;
    }
    if (fileType.includes("zip") || fileType.includes("rar")) {
      return <FileArchive className="h-5 w-5 text-yellow-400" />;
    }
    return <File className="h-5 w-5 text-gray-400" />;
  };

  const sortedFiles = [...files].sort((a, b) => {
    let comparison = 0;
    switch (sortBy) {
      case "name":
        comparison = a.filename.localeCompare(b.filename);
        break;
      case "date":
        comparison = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        break;
      case "size":
        comparison = a.file_size - b.file_size;
        break;
    }
    return sortOrder === "asc" ? comparison : -comparison;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="h-8 w-8 text-blue-400 animate-spin">⟳</div>
      </div>
    );
  }

  if (files.length === 0) {
    return (
      <div className="text-center py-12">
        <File className="h-12 w-12 mx-auto mb-4 text-gray-500" />
        <p className="text-gray-400">暂无文件</p>
        <p className="text-sm text-gray-500 mt-1">上传文件后将在此处显示</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* 操作栏 */}
      {allowSelection && selectedFiles.size > 0 && (
        <div className="flex items-center justify-between bg-gray-800/50 rounded-lg p-3">
          <p className="text-sm text-gray-300">
            已选择 {selectedFiles.size} 个文件
          </p>
          <Button
            size="sm"
            variant="destructive"
            onClick={handleBatchDelete}
            className="bg-red-600 hover:bg-red-700"
          >
            <Trash2 className="h-4 w-4 mr-1" />
            删除选中
          </Button>
        </div>
      )}

      {/* 文件表格 */}
      <div className="bg-gray-800 rounded-lg overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="border-gray-700">
              {allowSelection && (
                <TableHead className="w-12">
                  <Checkbox
                    checked={selectedFiles.size === files.length && files.length > 0}
                    onCheckedChange={toggleAllSelection}
                  />
                </TableHead>
              )}
              <TableHead className="w-12"></TableHead>
              <TableHead
                className="cursor-pointer hover:text-white"
                onClick={() => {
                  if (sortBy === "name") {
                    setSortOrder(sortOrder === "asc" ? "desc" : "asc");
                  } else {
                    setSortBy("name");
                    setSortOrder("asc");
                  }
                }}
              >
                <div className="flex items-center gap-1">
                  文件名
                  {sortBy === "name" && (
                    <span className="text-xs">
                      {sortOrder === "asc" ? "↑" : "↓"}
                    </span>
                  )}
                </div>
              </TableHead>
              <TableHead
                className="cursor-pointer hover:text-white"
                onClick={() => {
                  if (sortBy === "size") {
                    setSortOrder(sortOrder === "asc" ? "desc" : "asc");
                  } else {
                    setSortBy("size");
                    setSortOrder("desc");
                  }
                }}
              >
                <div className="flex items-center gap-1">
                  大小
                  {sortBy === "size" && (
                    <span className="text-xs">
                      {sortOrder === "asc" ? "↑" : "↓"}
                    </span>
                  )}
                </div>
              </TableHead>
              <TableHead>类型</TableHead>
              <TableHead
                className="cursor-pointer hover:text-white"
                onClick={() => {
                  if (sortBy === "date") {
                    setSortOrder(sortOrder === "asc" ? "desc" : "asc");
                  } else {
                    setSortBy("date");
                    setSortOrder("desc");
                  }
                }}
              >
                <div className="flex items-center gap-1">
                  上传时间
                  {sortBy === "date" && (
                    <span className="text-xs">
                      {sortOrder === "asc" ? "↑" : "↓"}
                    </span>
                  )}
                </div>
              </TableHead>
              {allowActions && <TableHead className="w-12"></TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortedFiles.map((file: any) => (
              <TableRow
                key={file.id}
                className={cn(
                  "border-gray-700 hover:bg-gray-700/50 transition-colors",
                  selectedFiles.has(file.id) && "bg-gray-700/30"
                )}
              >
                {allowSelection && (
                  <TableCell>
                    <Checkbox
                      checked={selectedFiles.has(file.id)}
                      onCheckedChange={() => toggleFileSelection(file.id)}
                    />
                  </TableCell>
                )}
                <TableCell>{getFileIcon(file.file_type)}</TableCell>
                <TableCell
                  className="font-medium cursor-pointer hover:text-blue-400"
                  onClick={() => onFilePreview?.(file)}
                >
                  {file.filename}
                </TableCell>
                <TableCell className="text-gray-400">
                  {storageClient.formatFileSize(file.file_size)}
                </TableCell>
                <TableCell>
                  <Badge variant="outline" className="text-xs">
                    {file.file_type.split("/")[1]?.toUpperCase() || "FILE"}
                  </Badge>
                </TableCell>
                <TableCell className="text-gray-400">
                  {formatDistanceToNow(new Date(file.created_at), {
                    addSuffix: true,
                    locale: zhCN,
                  })}
                </TableCell>
                {allowActions && (
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-8 w-8 p-0"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent
                        align="end"
                        className="bg-gray-800 border-gray-700"
                      >
                        <DropdownMenuLabel>操作</DropdownMenuLabel>
                        <DropdownMenuSeparator className="bg-gray-700" />
                        <DropdownMenuItem
                          onClick={() => onFilePreview?.(file)}
                          className="hover:bg-gray-700"
                        >
                          <Eye className="h-4 w-4 mr-2" />
                          预览
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => handleDownload(file)}
                          className="hover:bg-gray-700"
                        >
                          <Download className="h-4 w-4 mr-2" />
                          下载
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => handleShareLink(file)}
                          className="hover:bg-gray-700"
                        >
                          <Link2 className="h-4 w-4 mr-2" />
                          分享链接
                        </DropdownMenuItem>
                        <DropdownMenuSeparator className="bg-gray-700" />
                        <DropdownMenuItem
                          onClick={() => handleDelete(file)}
                          className="hover:bg-gray-700 text-red-400"
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          删除
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}