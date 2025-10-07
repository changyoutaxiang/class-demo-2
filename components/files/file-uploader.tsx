"use client";

import { useState, useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Upload,
  File,
  X,
  CheckCircle,
  AlertCircle,
  FileText,
  Image,
  FileSpreadsheet,
  FileArchive,
} from "lucide-react";
import { storageClient } from "@/lib/storage/storage-client";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface FileUploaderProps {
  onUploadComplete?: (files: any[]) => void;
  maxFiles?: number;
  maxSize?: number;
  acceptedTypes?: string[];
  bucket?: string;
  folder?: string;
  projectId?: string;
  taskId?: string;
}

interface UploadingFile {
  file: File;
  progress: number;
  status: "waiting" | "uploading" | "success" | "error";
  error?: string;
}

export function FileUploader({
  onUploadComplete,
  maxFiles = 10,
  maxSize = 50 * 1024 * 1024,
  acceptedTypes,
  bucket,
  folder,
  projectId,
  taskId,
}: FileUploaderProps) {
  const [uploadingFiles, setUploadingFiles] = useState<Map<string, UploadingFile>>(new Map());
  const [isUploading, setIsUploading] = useState(false);

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      if (acceptedFiles.length === 0) return;

      if (maxFiles && acceptedFiles.length > maxFiles) {
        toast.error(`最多只能上传 ${maxFiles} 个文件`);
        return;
      }

      setIsUploading(true);
      const newUploadingFiles = new Map(uploadingFiles);

      // 初始化上传状态
      acceptedFiles.forEach((file: any) => {
        const id = `${file.name}_${Date.now()}`;
        newUploadingFiles.set(id, {
          file,
          progress: 0,
          status: "waiting",
        });
      });
      setUploadingFiles(newUploadingFiles);

      const uploadedFiles = [];

      // 逐个上传文件
      for (const [id, uploadingFile] of newUploadingFiles) {
        if (uploadingFile.status !== "waiting") continue;

        try {
          // 更新状态为上传中
          newUploadingFiles.set(id, {
            ...uploadingFile,
            status: "uploading",
            progress: 30,
          });
          setUploadingFiles(new Map(newUploadingFiles));

          // 上传文件
          const result = await storageClient.uploadFile(uploadingFile.file, {
            bucket,
            folder: folder || `${projectId || "general"}/${taskId || "files"}`,
            maxSize,
            allowedTypes: acceptedTypes,
          });

          // 更新状态为成功
          newUploadingFiles.set(id, {
            ...uploadingFile,
            status: "success",
            progress: 100,
          });
          setUploadingFiles(new Map(newUploadingFiles));

          uploadedFiles.push(result);
        } catch (error) {
          // 更新状态为错误
          newUploadingFiles.set(id, {
            ...uploadingFile,
            status: "error",
            error: error instanceof Error ? error.message : "上传失败",
            progress: 0,
          });
          setUploadingFiles(new Map(newUploadingFiles));
          toast.error(`上传 ${uploadingFile.file.name} 失败`);
        }
      }

      setIsUploading(false);

      if (uploadedFiles.length > 0 && onUploadComplete) {
        onUploadComplete(uploadedFiles);
        toast.success(`成功上传 ${uploadedFiles.length} 个文件`);
      }

      // 3秒后清理成功的文件
      setTimeout(() => {
        setUploadingFiles((prev) => {
          const updated = new Map(prev);
          for (const [id, file] of updated) {
            if (file.status === "success") {
              updated.delete(id);
            }
          }
          return updated;
        });
      }, 3000);
    },
    [uploadingFiles, maxFiles, bucket, folder, projectId, taskId, maxSize, acceptedTypes, onUploadComplete]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    maxSize,
    maxFiles,
    accept: acceptedTypes ? { "custom/*": acceptedTypes } : undefined,
  });

  const removeFile = (id: string) => {
    setUploadingFiles((prev) => {
      const updated = new Map(prev);
      updated.delete(id);
      return updated;
    });
  };

  const getFileIcon = (fileName: string) => {
    const ext = fileName.split(".").pop()?.toLowerCase();
    if (["jpg", "jpeg", "png", "gif", "webp"].includes(ext || "")) {
      return <Image className="h-5 w-5" />;
    }
    if (["xls", "xlsx", "csv"].includes(ext || "")) {
      return <FileSpreadsheet className="h-5 w-5" />;
    }
    if (["zip", "rar", "7z"].includes(ext || "")) {
      return <FileArchive className="h-5 w-5" />;
    }
    if (["pdf", "doc", "docx", "txt"].includes(ext || "")) {
      return <FileText className="h-5 w-5" />;
    }
    return <File className="h-5 w-5" />;
  };

  return (
    <div className="space-y-4">
      <div
        {...getRootProps()}
        className={cn(
          "border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors",
          "hover:border-blue-500 hover:bg-blue-500/5",
          isDragActive && "border-blue-500 bg-blue-500/10",
          isUploading && "pointer-events-none opacity-50",
          "border-gray-600 bg-gray-800/50"
        )}
      >
        <input {...getInputProps()} />
        <Upload className="h-12 w-12 mx-auto mb-4 text-gray-400" />
        {isDragActive ? (
          <p className="text-blue-400">释放文件以上传...</p>
        ) : (
          <div>
            <p className="text-gray-300 mb-2">拖拽文件到此处，或点击选择文件</p>
            <p className="text-sm text-gray-500">
              支持的格式：图片、文档、表格、压缩包等
            </p>
            <p className="text-sm text-gray-500">
              最大文件大小：{storageClient.formatFileSize(maxSize)}
            </p>
          </div>
        )}
      </div>

      {/* 上传列表 */}
      {uploadingFiles.size > 0 && (
        <div className="space-y-2">
          {Array.from(uploadingFiles).map(([id, uploadingFile]) => (
            <div
              key={id}
              className="bg-gray-800 rounded-lg p-3 flex items-center gap-3"
            >
              {getFileIcon(uploadingFile.file.name)}
              
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-sm text-gray-300 truncate">
                    {uploadingFile.file.name}
                  </p>
                  <span className="text-xs text-gray-500 ml-2">
                    {storageClient.formatFileSize(uploadingFile.file.size)}
                  </span>
                </div>
                
                {uploadingFile.status === "uploading" && (
                  <Progress value={uploadingFile.progress} className="h-1" />
                )}
                
                {uploadingFile.status === "error" && (
                  <p className="text-xs text-red-400">{uploadingFile.error}</p>
                )}
              </div>

              <div className="flex items-center gap-2">
                {uploadingFile.status === "waiting" && (
                  <div className="h-5 w-5 text-gray-400">⏳</div>
                )}
                {uploadingFile.status === "uploading" && (
                  <div className="h-5 w-5 text-blue-400 animate-spin">⟳</div>
                )}
                {uploadingFile.status === "success" && (
                  <CheckCircle className="h-5 w-5 text-green-400" />
                )}
                {uploadingFile.status === "error" && (
                  <AlertCircle className="h-5 w-5 text-red-400" />
                )}
                
                {(uploadingFile.status === "error" || uploadingFile.status === "waiting") && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => removeFile(id)}
                    className="h-6 w-6 p-0"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}