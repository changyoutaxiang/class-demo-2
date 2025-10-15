import { supabase } from "@/lib/supabase/client";

export interface FileUploadOptions {
  bucket?: string;
  folder?: string;
  maxSize?: number; // in bytes
  allowedTypes?: string[];
  generateUniqueName?: boolean;
}

export interface FileMetadata {
  id: string;
  name: string;
  size: number;
  type: string;
  url: string;
  uploadedAt: Date;
  uploadedBy?: string;
  bucket: string;
  path: string;
  version?: number;
}

export interface FileVersion {
  id: string;
  fileId: string;
  version: number;
  name: string;
  size: number;
  url: string;
  uploadedAt: Date;
  uploadedBy?: string;
  changes?: string;
}

class StorageClient {
  private defaultBucket = "project-files";
  private maxFileSize = 50 * 1024 * 1024; // 50MB
  private allowedFileTypes = [
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/gif",
    "image/webp",
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.ms-powerpoint",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "text/plain",
    "text/csv",
    "application/zip",
    "application/x-rar-compressed",
  ];

  private initialized = false;

  // 初始化存储桶（懒加载 - 只在客户端首次使用时调用）
  private async initializeBuckets() {
    // 避免重复初始化
    if (this.initialized) return;

    // 只在浏览器环境中初始化
    if (typeof window === 'undefined') return;

    try {
      // 检查默认bucket是否存在
      const { data: buckets } = await supabase.storage.listBuckets();

      if (!buckets?.find(b => b.name === this.defaultBucket)) {
        // 创建默认bucket
        await supabase.storage.createBucket(this.defaultBucket, {
          public: false,
          fileSizeLimit: this.maxFileSize,
        });
      }

      this.initialized = true;
    } catch (error) {
      console.error("Error initializing storage buckets:", error);
    }
  }

  // 上传文件
  async uploadFile(
    file: File,
    options: FileUploadOptions = {}
  ): Promise<FileMetadata> {
    // 确保存储桶已初始化
    await this.initializeBuckets();

    const {
      bucket = this.defaultBucket,
      folder = "general",
      maxSize = this.maxFileSize,
      allowedTypes = this.allowedFileTypes,
      generateUniqueName = true,
    } = options;

    // 验证文件大小
    if (file.size > maxSize) {
      throw new Error(`文件大小不能超过 ${this.formatFileSize(maxSize)}`);
    }

    // 验证文件类型
    if (!allowedTypes.includes(file.type)) {
      throw new Error(`不支持的文件类型: ${file.type}`);
    }

    // 生成文件路径
    const fileName = generateUniqueName
      ? `${Date.now()}_${Math.random().toString(36).substring(7)}_${file.name}`
      : file.name;
    const filePath = `${folder}/${fileName}`;

    // 上传文件
    const { error } = await supabase.storage
      .from(bucket)
      .upload(filePath, file, {
        cacheControl: "3600",
        upsert: false,
      });

    if (error) {
      throw new Error(`文件上传失败: ${error.message}`);
    }

    // 获取文件URL
    const { data: urlData } = supabase.storage
      .from(bucket)
      .getPublicUrl(filePath);

    // 保存文件元数据到数据库
    const metadata: FileMetadata = {
      id: crypto.randomUUID(),
      name: file.name,
      size: file.size,
      type: file.type,
      url: urlData.publicUrl,
      uploadedAt: new Date(),
      bucket,
      path: filePath,
    };

    // 保存到attachments表
    const { error: dbError } = await (supabase.from("attachments") as any).insert({
      id: metadata.id,
      filename: metadata.name,
      file_path: metadata.path,
      file_size: metadata.size,
      file_type: metadata.type,
      url: metadata.url,
    });

    if (dbError) {
      // 如果数据库保存失败，删除已上传的文件
      await this.deleteFile(filePath, bucket);
      throw new Error(`保存文件信息失败: ${dbError.message}`);
    }

    return metadata;
  }

  // 上传多个文件
  async uploadMultipleFiles(
    files: FileList | File[],
    options: FileUploadOptions = {}
  ): Promise<FileMetadata[]> {
    const uploadPromises = Array.from(files).map(file =>
      this.uploadFile(file, options)
    );

    const results = await Promise.allSettled(uploadPromises);
    const successful: FileMetadata[] = [];
    const failed: string[] = [];

    results.forEach((result, index) => {
      if (result.status === "fulfilled") {
        successful.push(result.value);
      } else {
        failed.push(`${files[index].name}: ${result.reason}`);
      }
    });

    if (failed.length > 0) {
      console.error("部分文件上传失败:", failed);
    }

    return successful;
  }

  // 下载文件
  async downloadFile(
    filePath: string,
    bucket: string = this.defaultBucket
  ): Promise<Blob> {
    const { data, error } = await supabase.storage
      .from(bucket)
      .download(filePath);

    if (error) {
      throw new Error(`文件下载失败: ${error.message}`);
    }

    return data;
  }

  // 删除文件
  async deleteFile(
    filePath: string,
    bucket: string = this.defaultBucket
  ): Promise<void> {
    const { error } = await supabase.storage
      .from(bucket)
      .remove([filePath]);

    if (error) {
      throw new Error(`文件删除失败: ${error.message}`);
    }

    // 从数据库删除记录
    await (supabase
      .from("attachments") as any)
      .delete()
      .eq("file_path", filePath);
  }

  // 删除多个文件
  async deleteMultipleFiles(
    filePaths: string[],
    bucket: string = this.defaultBucket
  ): Promise<void> {
    const { error } = await supabase.storage
      .from(bucket)
      .remove(filePaths);

    if (error) {
      throw new Error(`批量删除文件失败: ${error.message}`);
    }

    // 从数据库删除记录
    await (supabase
      .from("attachments") as any)
      .delete()
      .in("file_path", filePaths);
  }

  // 获取文件列表
  async listFiles(
    folder: string = "",
    bucket: string = this.defaultBucket,
    options: {
      limit?: number;
      offset?: number;
      sortBy?: "name" | "created_at" | "updated_at";
    } = {}
  ) {
    const { data, error } = await supabase.storage
      .from(bucket)
      .list(folder, {
        limit: options.limit || 100,
        offset: options.offset || 0,
        sortBy: {
          column: options.sortBy || "created_at",
          order: "desc",
        },
      });

    if (error) {
      throw new Error(`获取文件列表失败: ${error.message}`);
    }

    return data;
  }

  // 移动/重命名文件
  async moveFile(
    fromPath: string,
    toPath: string,
    bucket: string = this.defaultBucket
  ): Promise<void> {
    const { error } = await supabase.storage
      .from(bucket)
      .move(fromPath, toPath);

    if (error) {
      throw new Error(`文件移动失败: ${error.message}`);
    }

    // 更新数据库记录
    await (supabase
      .from("attachments") as any)
      .update({ file_path: toPath })
      .eq("file_path", fromPath);
  }

  // 复制文件
  async copyFile(
    fromPath: string,
    toPath: string,
    bucket: string = this.defaultBucket
  ): Promise<void> {
    const { error } = await supabase.storage
      .from(bucket)
      .copy(fromPath, toPath);

    if (error) {
      throw new Error(`文件复制失败: ${error.message}`);
    }
  }

  // 获取公共URL的辅助方法
  private getPublicUrl(bucket: string, filePath: string): string {
    const { data } = supabase.storage
      .from(bucket)
      .getPublicUrl(filePath);
    return data.publicUrl;
  }

  // 获取文件元数据
  async getFileMetadata(
    filePath: string,
    bucket: string = this.defaultBucket
  ): Promise<FileMetadata | null> {
    const { data, error } = await (supabase
      .from("attachments") as any)
      .select("*")
      .eq("file_path", filePath)
      .single();

    if (error || !data) {
      return null;
    }

    return {
      id: (data as any).id,
      name: (data as any).filename,
      size: (data as any).file_size || 0,
      type: (data as any).mime_type || '',
      url: this.getPublicUrl(bucket, (data as any).file_path),
      uploadedAt: (data as any).created_at ? new Date((data as any).created_at) : new Date(),
      bucket,
      path: (data as any).file_path,
    };
  }

  // TODO: 文件版本功能 - 需要创建 file_versions 表
  // ==========================================
  // 以下功能依赖于 file_versions 表,该表目前不存在于数据库中
  // 需要创建包含以下字段的表:
  // - id: string (primary key)
  // - file_id: string (foreign key to attachments.id)
  // - version: number
  // - filename: string
  // - file_path: string
  // - file_size: number
  // - url: string
  // - changes: string (optional)
  // - created_at: timestamp
  //
  // 创建表的SQL示例:
  // CREATE TABLE file_versions (
  //   id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  //   file_id UUID REFERENCES attachments(id) ON DELETE CASCADE,
  //   version INTEGER NOT NULL,
  //   filename TEXT NOT NULL,
  //   file_path TEXT NOT NULL,
  //   file_size BIGINT,
  //   url TEXT,
  //   changes TEXT,
  //   created_at TIMESTAMPTZ DEFAULT NOW()
  // );
  // ==========================================

  // 创建文件版本 - 功能未实现
  async createFileVersion(
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    fileId: string,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    newFile: File,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    changes?: string
  ): Promise<FileVersion> {
    throw new Error("文件版本功能尚未实现,需要先创建 file_versions 表。请参考代码中的 TODO 注释。");

    /* TODO: 实现文件版本功能需要先创建 file_versions 表
    // 获取原文件信息
    const { data: originalFile } = await supabase
      .from("attachments")
      .select("*")
      .eq("id", fileId)
      .single();

    if (!originalFile) {
      throw new Error("原文件不存在");
    }

    // 获取当前版本号
    const { data: versions } = await supabase
      .from("file_versions")
      .select("version")
      .eq("file_id", fileId)
      .order("version", { ascending: false })
      .limit(1);

    const newVersion = versions && versions.length > 0
      ? versions[0].version + 1
      : 2;

    // 上传新版本文件
    const folder = originalFile.file_path.substring(
      0,
      originalFile.file_path.lastIndexOf("/")
    );
    const fileName = `v${newVersion}_${newFile.name}`;
    const filePath = `${folder}/${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from(this.defaultBucket)
      .upload(filePath, newFile);

    if (uploadError) {
      throw new Error(`版本上传失败: ${uploadError.message}`);
    }

    // 获取URL
    const { data: urlData } = supabase.storage
      .from(this.defaultBucket)
      .getPublicUrl(filePath);

    // 保存版本信息
    const versionData: FileVersion = {
      id: crypto.randomUUID(),
      fileId,
      version: newVersion,
      name: newFile.name,
      size: newFile.size,
      url: urlData.publicUrl,
      uploadedAt: new Date(),
      changes,
    };

    const { error: dbError } = await supabase
      .from("file_versions")
      .insert({
        id: versionData.id,
        file_id: versionData.fileId,
        version: versionData.version,
        filename: versionData.name,
        file_path: filePath,
        file_size: versionData.size,
        url: versionData.url,
        changes: versionData.changes,
      });

    if (dbError) {
      // 删除已上传的文件
      await this.deleteFile(filePath);
      throw new Error(`保存版本信息失败: ${dbError.message}`);
    }

    return versionData;
    */
  }

  // 获取文件版本历史 - 功能未实现
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async getFileVersions(fileId: string): Promise<FileVersion[]> {
    throw new Error("文件版本功能尚未实现,需要先创建 file_versions 表。请参考代码中的 TODO 注释。");

    /* TODO: 实现文件版本功能需要先创建 file_versions 表
    const { data, error } = await supabase
      .from("file_versions")
      .select("*")
      .eq("file_id", fileId)
      .order("version", { ascending: false });

    if (error) {
      throw new Error(`获取版本历史失败: ${error.message}`);
    }

    return data.map(v => ({
      id: v.id,
      fileId: v.file_id,
      version: v.version,
      name: v.filename,
      size: v.file_size,
      url: v.url,
      uploadedAt: new Date(v.created_at),
      changes: v.changes,
    }));
    */
  }

  // 恢复到指定版本 - 功能未实现
  async restoreVersion(
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    fileId: string,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    versionId: string
  ): Promise<void> {
    throw new Error("文件版本功能尚未实现,需要先创建 file_versions 表。请参考代码中的 TODO 注释。");

    /* TODO: 实现文件版本功能需要先创建 file_versions 表
    const { data: version } = await supabase
      .from("file_versions")
      .select("*")
      .eq("id", versionId)
      .single();

    if (!version) {
      throw new Error("版本不存在");
    }

    // 更新主文件信息
    const { error } = await supabase
      .from("attachments")
      .update({
        filename: version.filename,
        file_path: version.file_path,
        file_size: version.file_size,
        url: version.url,
        updated_at: new Date().toISOString(),
      })
      .eq("id", fileId);

    if (error) {
      throw new Error(`恢复版本失败: ${error.message}`);
    }
    */
  }

  // 生成分享链接
  async createShareLink(
    filePath: string,
    expiresIn: number = 3600, // 秒
    bucket: string = this.defaultBucket
  ): Promise<string> {
    const { data, error } = await supabase.storage
      .from(bucket)
      .createSignedUrl(filePath, expiresIn);

    if (error) {
      throw new Error(`生成分享链接失败: ${error.message}`);
    }

    return data.signedUrl;
  }

  // 格式化文件大小
  formatFileSize(bytes: number): string {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + " " + sizes[i];
  }

  // 获取文件图标
  getFileIcon(fileType: string): string {
    if (fileType.startsWith("image/")) return "🖼️";
    if (fileType.includes("pdf")) return "📄";
    if (fileType.includes("word")) return "📝";
    if (fileType.includes("excel") || fileType.includes("spreadsheet")) return "📊";
    if (fileType.includes("powerpoint") || fileType.includes("presentation")) return "📽️";
    if (fileType.includes("zip") || fileType.includes("rar")) return "🗜️";
    if (fileType.includes("text")) return "📃";
    return "📎";
  }
}

export const storageClient = new StorageClient();