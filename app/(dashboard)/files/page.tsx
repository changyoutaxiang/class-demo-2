"use client";

import { FileManager } from "@/components/files/file-manager";
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { Card } from "@/components/ui/card";
import { FolderOpen, HardDrive } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { storageClient } from "@/lib/storage/storage-client";

interface StorageStats {
  totalFiles: number;
  totalSize: number;
  filesByType: Record<string, number>;
}

export default function FilesPage() {
  const [stats, setStats] = useState<StorageStats>({
    totalFiles: 0,
    totalSize: 0,
    filesByType: {},
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStorageStats();
  }, []);

  const fetchStorageStats = async () => {
    try {
      const { data, error } = await supabase
        .from("attachments")
        .select("file_size, mime_type");

      if (error) throw error;

      // 显式类型断言以修复TypeScript推断问题
      type AttachmentStats = { file_size: number | null; mime_type: string | null };
      const filesData = (data as AttachmentStats[]) || [];

      const stats: StorageStats = {
        totalFiles: filesData.length,
        totalSize: filesData.reduce((sum, file) => sum + (file.file_size || 0), 0),
        filesByType: {},
      };

      filesData.forEach((file: any) => {
        const type = file.mime_type?.split("/")[0] || "other";
        stats.filesByType[type] = (stats.filesByType[type] || 0) + 1;
      });

      setStats(stats);
    } catch (error) {
      console.error("Error fetching storage stats:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 页面标题 */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-bold text-white">文件管理</h2>
          <p className="text-gray-400 mt-1">管理项目文件和附件</p>
        </div>
      </div>

      {/* 统计卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="p-6 bg-gray-800 border-gray-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-400 text-sm">总文件数</p>
              <p className="text-2xl font-bold text-white mt-1">
                {loading ? "--" : stats.totalFiles}
              </p>
            </div>
            <div className="h-12 w-12 bg-blue-500/20 rounded-lg flex items-center justify-center">
              <FolderOpen className="h-6 w-6 text-blue-400" />
            </div>
          </div>
        </Card>

        <Card className="p-6 bg-gray-800 border-gray-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-400 text-sm">存储空间</p>
              <p className="text-2xl font-bold text-white mt-1">
                {loading ? "--" : storageClient.formatFileSize(stats.totalSize)}
              </p>
            </div>
            <div className="h-12 w-12 bg-green-500/20 rounded-lg flex items-center justify-center">
              <HardDrive className="h-6 w-6 text-green-400" />
            </div>
          </div>
        </Card>

        <Card className="p-6 bg-gray-800 border-gray-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-400 text-sm">文件类型</p>
              <div className="flex items-center gap-2 mt-1">
                {Object.entries(stats.filesByType)
                  .slice(0, 3)
                  .map(([type, count]) => (
                    <span key={type} className="text-sm text-gray-300">
                      {type}: {count}
                    </span>
                  ))}
              </div>
            </div>
            <div className="h-12 w-12 bg-purple-500/20 rounded-lg flex items-center justify-center">
              <div className="text-2xl">📊</div>
            </div>
          </div>
        </Card>
      </div>

      {/* 文件管理器 */}
      <Card className="p-6 bg-gray-800 border-gray-700">
        <FileManager />
      </Card>
    </div>
  );
}