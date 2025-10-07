"use client";

import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  FileText,
  Image,
  File,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  Paperclip,
  Upload,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  X,
  Download,
  Trash2,
  ExternalLink,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase/client";
import { format } from "date-fns";
import { zhCN } from "date-fns/locale";

interface Attachment {
  id: string;
  filename: string;
  file_path: string;
  file_size: number;
  mime_type: string;
  uploaded_by: string;
  created_at: string;
}

interface AttachmentManagerProps {
  entityType: "project" | "task" | "subtask";
  entityId: string;
  onAttachmentsChange?: (attachments: Attachment[]) => void;
  allowUpload?: boolean;
  maxFileSize?: number; // in MB
}

export function AttachmentManager({
  entityType,
  entityId,
  onAttachmentsChange,
  allowUpload = true,
  maxFileSize = 10, // 默认10MB
}: AttachmentManagerProps) {
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 加载附件列表
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const loadAttachments = async () => {
    setLoading(true);
    try {
      const column = `${entityType}_id`;
      const { data, error } = await supabase
        .from("attachments")
        .select("*")
        .eq(column, entityId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setAttachments((data || []) as any);
      onAttachmentsChange?.((data || []) as any);
    } catch (error) {
      console.error("Error loading attachments:", error);
      toast.error("加载附件失败");
    } finally {
      setLoading(false);
    }
  };

  // 上传文件
  const handleUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    const uploadedFiles: Attachment[] = [];

    for (const file of Array.from(files)) {
      // 检查文件大小
      if (file.size > maxFileSize * 1024 * 1024) {
        toast.error(`文件 ${file.name} 超过最大限制 ${maxFileSize}MB`);
        continue;
      }

      try {
        // 生成唯一文件名
        const fileExt = file.name.split(".").pop();
        const fileName = `${entityType}/${entityId}/${Date.now()}-${Math.random()
          .toString(36)
          .substring(7)}.${fileExt}`;

        // 上传到 Supabase Storage
        const { data: uploadData, error: uploadError } = await supabase.storage
          .from("attachments")
          .upload(fileName, file);

        if (uploadError) throw uploadError;

        // 获取公开URL
        const {
          data: { publicUrl },
        } = supabase.storage.from("attachments").getPublicUrl(fileName);

        // 保存附件记录到数据库
        const attachmentData: any = {
          [`${entityType}_id`]: entityId,
          filename: file.name,
          file_path: publicUrl,
          file_size: file.size,
          mime_type: file.type,
          uploaded_by: "用户", // TODO: 从认证系统获取用户名
        };

        const { data, error } = await supabase
          .from("attachments")
          .insert(attachmentData)
          .select()
          .single();

        if (error) throw error;
        uploadedFiles.push(data as any);
      } catch (error) {
        console.error("Upload error:", error);
        toast.error(`上传 ${file.name} 失败`);
      }
    }

    if (uploadedFiles.length > 0) {
      setAttachments([...uploadedFiles, ...attachments]);
      onAttachmentsChange?.([...uploadedFiles, ...attachments]);
      toast.success(`成功上传 ${uploadedFiles.length} 个文件`);
    }

    setUploading(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // 删除附件
  const handleDelete = async (attachmentId: string, fileName: string) => {
    try {
      // 从数据库删除记录
      const { error: dbError } = await supabase
        .from("attachments")
        .delete()
        .eq("id", attachmentId);

      if (dbError) throw dbError;

      // 从存储中删除文件
      const filePath = fileName; // 这里需要从file_path中提取实际路径
      const { error: storageError } = await supabase.storage
        .from("attachments")
        .remove([filePath]);

      if (storageError) {
        console.warn("Storage deletion error:", storageError);
      }

      const newAttachments = attachments.filter((a: any) => a.id !== attachmentId);
      setAttachments(newAttachments);
      onAttachmentsChange?.(newAttachments);
      toast.success("附件已删除");
    } catch (error) {
      console.error("Delete error:", error);
      toast.error("删除附件失败");
    }
  };

  // 获取文件图标
  const getFileIcon = (mimeType: string) => {
    if (mimeType.startsWith("image/")) return <Image className="h-4 w-4" />;
    if (mimeType.includes("pdf")) return <FileText className="h-4 w-4" />;
    return <File className="h-4 w-4" />;
  };

  // 格式化文件大小
  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="space-y-4">
      {/* 上传区域 */}
      {allowUpload && (
        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            onChange={handleUpload}
            className="hidden"
            accept="*/*"
          />
          <Button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            variant="outline"
            className="border-[#475569] text-gray-300"
          >
            {uploading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                上传中...
              </>
            ) : (
              <>
                <Upload className="h-4 w-4 mr-2" />
                上传附件
              </>
            )}
          </Button>
          <span className="text-xs text-gray-400">最大 {maxFileSize}MB</span>
        </div>
      )}

      {/* 附件列表 */}
      <div className="space-y-2">
        {loading ? (
          <div className="text-center py-4 text-gray-400">加载中...</div>
        ) : attachments.length === 0 ? (
          <div className="text-center py-4 text-gray-400">暂无附件</div>
        ) : (
          attachments.map((attachment: any) => (
            <Card
              key={attachment.id}
              className="bg-[#1e293b] border-[#475569] p-3"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="text-gray-400">
                    {getFileIcon(attachment.mime_type)}
                  </div>
                  <div>
                    <p className="text-white text-sm font-medium">
                      {attachment.filename}
                    </p>
                    <p className="text-xs text-gray-400">
                      {formatFileSize(attachment.file_size)} •{" "}
                      {format(new Date(attachment.created_at), "MM-dd HH:mm", {
                        locale: zhCN,
                      })}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-gray-400 hover:text-white"
                    onClick={() => window.open(attachment.file_path, "_blank")}
                  >
                    <ExternalLink className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-gray-400 hover:text-white"
                    onClick={() => {
                      const link = document.createElement("a");
                      link.href = attachment.file_path;
                      link.download = attachment.filename;
                      link.click();
                    }}
                  >
                    <Download className="h-4 w-4" />
                  </Button>
                  {allowUpload && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-gray-400 hover:text-red-400"
                      onClick={() =>
                        handleDelete(attachment.id, attachment.filename)
                      }
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}