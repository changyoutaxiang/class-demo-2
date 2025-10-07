"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Download,
  Link2,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  X,
  ZoomIn,
  ZoomOut,
  RotateCw,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  Maximize2,
  History,
  File,
} from "lucide-react";
import { storageClient, FileVersion } from "@/lib/storage/storage-client";
import { formatDistanceToNow } from "date-fns";
import { zhCN } from "date-fns/locale";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface FilePreviewProps {
  file: {
    id: string;
    filename: string;
    file_path: string;
    file_size: number;
    file_type: string;
    url: string;
    created_at: string;
  } | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function FilePreview({ file, open, onOpenChange }: FilePreviewProps) {
  const [zoom, setZoom] = useState(100);
  const [rotation, setRotation] = useState(0);
  const [versions, setVersions] = useState<FileVersion[]>([]);
  const [selectedVersion, setSelectedVersion] = useState<string | null>(null);
  const [loadingVersions, setLoadingVersions] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string>("");

  useEffect(() => {
    if (file) {
      setPreviewUrl(file.url);
      setZoom(100);
      setRotation(0);
      fetchVersions();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);

  const fetchVersions = async () => {
    if (!file) return;

    try {
      setLoadingVersions(true);
      const versionList = await storageClient.getFileVersions(file.id);
      setVersions(versionList);
    } catch (error) {
      console.error("Error fetching versions:", error);
    } finally {
      setLoadingVersions(false);
    }
  };

  const handleDownload = async () => {
    if (!file) return;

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

  const handleShare = async () => {
    if (!file) return;

    try {
      const shareUrl = await storageClient.createShareLink(
        file.file_path,
        7 * 24 * 60 * 60
      );
      await navigator.clipboard.writeText(shareUrl);
      toast.success("分享链接已复制到剪贴板（有效期7天）");
    } catch (error) {
      console.error("Error creating share link:", error);
      toast.error("创建分享链接失败");
    }
  };

  const handleZoomIn = () => {
    setZoom((prev) => Math.min(prev + 25, 200));
  };

  const handleZoomOut = () => {
    setZoom((prev) => Math.max(prev - 25, 50));
  };

  const handleRotate = () => {
    setRotation((prev) => (prev + 90) % 360);
  };

  const handleVersionSelect = (version: FileVersion) => {
    setSelectedVersion(version.id);
    setPreviewUrl(version.url);
    toast.info(`已切换到版本 ${version.version}`);
  };

  const handleRestoreVersion = async () => {
    if (!file || !selectedVersion) return;

    try {
      await storageClient.restoreVersion(file.id, selectedVersion);
      toast.success("版本已恢复");
      onOpenChange(false);
    } catch (error) {
      console.error("Error restoring version:", error);
      toast.error("恢复版本失败");
    }
  };

  const renderPreview = () => {
    if (!file) return null;

    const fileType = file.file_type.toLowerCase();

    // 图片预览
    if (fileType.startsWith("image/")) {
      return (
        <div className="relative flex items-center justify-center min-h-[400px] bg-black/20 rounded-lg overflow-hidden">
          <img
            src={previewUrl}
            alt={file.filename}
            className="max-w-full max-h-[600px] object-contain transition-transform duration-200"
            style={{
              transform: `scale(${zoom / 100}) rotate(${rotation}deg)`,
            }}
          />
        </div>
      );
    }

    // PDF预览
    if (fileType.includes("pdf")) {
      return (
        <div className="relative w-full h-[600px] bg-black/20 rounded-lg overflow-hidden">
          <iframe
            src={`${previewUrl}#toolbar=0`}
            className="w-full h-full"
            title={file.filename}
          />
        </div>
      );
    }

    // 文本文件预览
    if (
      fileType.includes("text") ||
      fileType.includes("json") ||
      fileType.includes("javascript") ||
      fileType.includes("typescript") ||
      fileType.includes("css") ||
      fileType.includes("html")
    ) {
      return (
        <div className="relative w-full bg-gray-900 rounded-lg p-4 overflow-auto">
          <pre className="text-sm text-gray-300 font-mono">
            <code>正在加载文本内容...</code>
          </pre>
        </div>
      );
    }

    // 视频预览
    if (fileType.startsWith("video/")) {
      return (
        <div className="relative w-full bg-black/20 rounded-lg overflow-hidden">
          <video
            src={previewUrl}
            controls
            className="w-full max-h-[600px]"
            style={{ transform: `scale(${zoom / 100})` }}
          >
            您的浏览器不支持视频播放
          </video>
        </div>
      );
    }

    // 音频预览
    if (fileType.startsWith("audio/")) {
      return (
        <div className="relative w-full bg-gray-800 rounded-lg p-8">
          <div className="flex flex-col items-center gap-4">
            <div className="text-6xl">🎵</div>
            <audio src={previewUrl} controls className="w-full max-w-md">
              您的浏览器不支持音频播放
            </audio>
            <p className="text-gray-400">{file.filename}</p>
          </div>
        </div>
      );
    }

    // 不支持预览的文件类型
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <File className="h-24 w-24 text-gray-500 mb-4" />
        <h3 className="text-lg font-medium text-gray-300 mb-2">
          {file.filename}
        </h3>
        <p className="text-gray-500 mb-1">
          文件类型: {file.file_type}
        </p>
        <p className="text-gray-500 mb-4">
          文件大小: {storageClient.formatFileSize(file.file_size)}
        </p>
        <p className="text-sm text-gray-600">
          该文件类型不支持预览，请下载后查看
        </p>
      </div>
    );
  };

  if (!file) return null;

  const isImage = file.file_type.startsWith("image/");
  const isPDF = file.file_type.includes("pdf");
  const canZoom = isImage || isPDF;
  const canRotate = isImage;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl bg-gray-900 border-gray-700">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span>{file.filename}</span>
              <Badge variant="outline" className="text-xs">
                {file.file_type.split("/")[1]?.toUpperCase() || "FILE"}
              </Badge>
              <span className="text-sm text-gray-500">
                {storageClient.formatFileSize(file.file_size)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {canZoom && (
                <>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={handleZoomOut}
                    disabled={zoom <= 50}
                    className="h-8 w-8 p-0"
                  >
                    <ZoomOut className="h-4 w-4" />
                  </Button>
                  <span className="text-sm text-gray-400 w-12 text-center">
                    {zoom}%
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={handleZoomIn}
                    disabled={zoom >= 200}
                    className="h-8 w-8 p-0"
                  >
                    <ZoomIn className="h-4 w-4" />
                  </Button>
                </>
              )}
              {canRotate && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={handleRotate}
                  className="h-8 w-8 p-0"
                >
                  <RotateCw className="h-4 w-4" />
                </Button>
              )}
            </div>
          </DialogTitle>
          <DialogDescription className="sr-only">
            文件预览和版本管理
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="preview" className="mt-4">
          <TabsList className="bg-gray-800 border-gray-700">
            <TabsTrigger value="preview">预览</TabsTrigger>
            {versions.length > 0 && (
              <TabsTrigger value="versions">
                历史版本 ({versions.length})
              </TabsTrigger>
            )}
            <TabsTrigger value="info">详情</TabsTrigger>
          </TabsList>

          <TabsContent value="preview" className="mt-4">
            {renderPreview()}
          </TabsContent>

          <TabsContent value="versions" className="mt-4">
            {loadingVersions ? (
              <div className="flex items-center justify-center py-8">
                <div className="h-6 w-6 text-blue-400 animate-spin">⟳</div>
              </div>
            ) : versions.length > 0 ? (
              <div className="space-y-2">
                {versions.map((version: any) => (
                  <div
                    key={version.id}
                    className={cn(
                      "bg-gray-800 rounded-lg p-3 flex items-center justify-between cursor-pointer hover:bg-gray-700 transition-colors",
                      selectedVersion === version.id && "ring-2 ring-blue-500"
                    )}
                    onClick={() => handleVersionSelect(version)}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary" className="text-xs">
                          v{version.version}
                        </Badge>
                        <span className="text-sm font-medium">
                          {version.name}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        {formatDistanceToNow(version.uploadedAt, {
                          addSuffix: true,
                          locale: zhCN,
                        })}
                      </p>
                      {version.changes && (
                        <p className="text-xs text-gray-400 mt-1">
                          {version.changes}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-gray-500">
                        {storageClient.formatFileSize(version.size)}
                      </span>
                      {selectedVersion === version.id && (
                        <Button
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRestoreVersion();
                          }}
                        >
                          恢复此版本
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-gray-500">
                <History className="h-12 w-12 mx-auto mb-3 text-gray-600" />
                <p>暂无历史版本</p>
              </div>
            )}
          </TabsContent>

          <TabsContent value="info" className="mt-4">
            <div className="bg-gray-800 rounded-lg p-4 space-y-3">
              <div className="flex justify-between">
                <span className="text-gray-400">文件名:</span>
                <span className="text-gray-200">{file.filename}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">文件类型:</span>
                <span className="text-gray-200">{file.file_type}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">文件大小:</span>
                <span className="text-gray-200">
                  {storageClient.formatFileSize(file.file_size)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">上传时间:</span>
                <span className="text-gray-200">
                  {new Date(file.created_at).toLocaleString("zh-CN")}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">文件路径:</span>
                <span className="text-gray-200 text-xs font-mono break-all">
                  {file.file_path}
                </span>
              </div>
            </div>
          </TabsContent>
        </Tabs>

        <DialogFooter className="mt-6">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            关闭
          </Button>
          <Button
            variant="outline"
            onClick={handleShare}
            className="bg-blue-600 hover:bg-blue-700 text-white"
          >
            <Link2 className="h-4 w-4 mr-2" />
            分享
          </Button>
          <Button onClick={handleDownload} className="bg-green-600 hover:bg-green-700">
            <Download className="h-4 w-4 mr-2" />
            下载
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}