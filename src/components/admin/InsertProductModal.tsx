"use client";

import React, { useState, useRef } from "react";
import {
  X,
  Upload,
  Package,
  Rocket,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  FileArchive,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { projectsData } from "@/data/profile-data";
import type { ProductCardData } from "@/components/blog/ProductCardBlock";

interface InsertProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInsert: (data: ProductCardData) => void;
}

const MAX_PRODUCT_FILE_BYTES = 50 * 1024 * 1024; // 50MB (Supabase Storage Free tier)

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function sanitizeStorageFileName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}

export function InsertProductModal({ isOpen, onClose, onInsert }: InsertProductModalProps) {
  const [tab, setTab] = useState<"upload" | "project">("upload");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [version, setVersion] = useState("");
  const [buttonLabel, setButtonLabel] = useState("Tải về ngay");
  const [demoUrl, setDemoUrl] = useState("");
  const [githubUrl, setGithubUrl] = useState("");

  const [fileUrl, setFileUrl] = useState("");
  const [fileName, setFileName] = useState("");
  const [fileSize, setFileSize] = useState("");

  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setVersion("");
    setButtonLabel("Tải về ngay");
    setDemoUrl("");
    setGithubUrl("");
    setFileUrl("");
    setFileName("");
    setFileSize("");
    setUploadError("");
    setSelectedProjectId(null);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_PRODUCT_FILE_BYTES) {
      setUploadError("File quá lớn (tối đa 50MB trên Supabase Storage Free).");
      e.target.value = "";
      return;
    }

    setUploading(true);
    setUploadError("");

    try {
      const supabase = createClient();
      const safeName = sanitizeStorageFileName(file.name) || "product-file";
      const storagePath = `files/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeName}`;

      const { data, error } = await supabase.storage
        .from("product-files")
        .upload(storagePath, file, {
          contentType: file.type || "application/octet-stream",
          upsert: false,
        });

      if (error || !data) {
        const msg = error?.message || "Không thể tải file lên Supabase Storage.";
        if (msg.toLowerCase().includes("bucket not found") || msg.toLowerCase().includes("not found")) {
          setUploadError(
            "Chưa có bucket 'product-files' trên Supabase! Bạn hãy chạy file supabase_product_files.sql trong Supabase SQL Editor rồi thử tải lên lại nhé."
          );
        } else if (msg.toLowerCase().includes("row-level security")) {
          setUploadError(
            "Chưa mở quyền upload cho bucket 'product-files'. Hãy chạy file supabase_product_files.sql trong Supabase SQL Editor."
          );
        } else if (msg.toLowerCase().includes("mime")) {
          setUploadError(
            "Định dạng file bị chặn bởi cấu hình bucket. Hãy chạy file supabase_product_files.sql để đặt allowed_mime_types = NULL."
          );
        } else {
          setUploadError(msg);
        }
        return;
      }

      const { data: urlData } = supabase.storage
        .from("product-files")
        .getPublicUrl(data.path);

      const formattedSize = formatFileSize(file.size);
      setFileUrl(urlData.publicUrl);
      setFileName(file.name);
      setFileSize(formattedSize);

      if (!title.trim()) {
        const baseName = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");
        setTitle(baseName);
      }
      if (!buttonLabel.trim()) {
        setButtonLabel("Tải về ngay");
      }
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : "Lỗi kết nối Supabase Storage khi tải file lên."
      );
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleSelectProject = (projectId: string) => {
    const project = projectsData.find((p) => p.id === projectId);
    if (!project) return;
    setSelectedProjectId(project.id);
    setTitle(project.title);
    setDescription(project.summary);
    setDemoUrl(project.demoUrl || "");
    setGithubUrl(project.githubUrl || "");
    setButtonLabel(fileUrl ? "Tải về ngay" : project.demoUrl ? "Chuyển qua sản phẩm" : "Xem trên GitHub");
    setUploadError("");
  };

  const handleInsertClick = () => {
    if (!title.trim()) {
      setUploadError("Vui lòng nhập tên sản phẩm hoặc chọn một file/dự án.");
      return;
    }
    if (!fileUrl && !demoUrl.trim() && !githubUrl.trim()) {
      setUploadError("Vui lòng tải lên ít nhất 1 file từ máy tính hoặc chọn 1 dự án / nhập link sản phẩm.");
      return;
    }

    onInsert({
      title: title.trim(),
      description: description.trim() || undefined,
      version: version.trim() || undefined,
      fileUrl: fileUrl || undefined,
      fileName: fileName || undefined,
      fileSize: fileSize || undefined,
      demoUrl: demoUrl.trim() || undefined,
      githubUrl: githubUrl.trim() || undefined,
      buttonLabel: buttonLabel.trim() || (fileUrl ? "Tải về ngay" : "Mở sản phẩm"),
      kind: tab === "project" && !fileUrl ? "project" : "download",
    });

    handleClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={handleClose}
    >
      <div
        data-lenis-prevent
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[90vh] overflow-y-auto overscroll-contain bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl p-5 sm:p-6 space-y-5 animate-in fade-in zoom-in-95 duration-150"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-zinc-800 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-zinc-100 font-sans">
                Chèn Thẻ Sản Phẩm &amp; Tải File Trực Tiếp
              </h3>
              <p className="text-[11px] text-zinc-400 font-mono">
                Lưu thẳng trên web (Supabase Storage) — không cần Google Drive
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-white cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-zinc-950 border border-zinc-800">
          <button
            type="button"
            onClick={() => {
              setTab("upload");
              setUploadError("");
            }}
            className={`flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-mono font-semibold transition-all cursor-pointer ${
              tab === "upload"
                ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Tải file lên (≤ 50MB)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("project");
              setUploadError("");
            }}
            className={`flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-mono font-semibold transition-all cursor-pointer ${
              tab === "project"
                ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <Rocket className="w-3.5 h-3.5" />
            <span>Chọn từ Dự Án</span>
          </button>
        </div>

        {/* Tab 1: Direct File Upload */}
        {tab === "upload" && (
          <div className="space-y-3">
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              onChange={handleFileChange}
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className={`w-full rounded-xl border-2 border-dashed p-5 flex flex-col items-center justify-center gap-2 transition-all cursor-pointer ${
                fileUrl
                  ? "border-emerald-500/50 bg-emerald-500/5"
                  : "border-zinc-700 hover:border-emerald-500/50 bg-zinc-950/60"
              }`}
            >
              {uploading ? (
                <>
                  <Loader2 className="w-7 h-7 animate-spin text-emerald-400" />
                  <span className="text-xs font-mono text-emerald-400">
                    Đang tải file thẳng lên Supabase Storage...
                  </span>
                </>
              ) : fileUrl ? (
                <>
                  <CheckCircle2 className="w-7 h-7 text-emerald-400" />
                  <span className="text-xs font-mono font-semibold text-zinc-100 break-all text-center">
                    {fileName}
                  </span>
                  <span className="text-[11px] font-mono text-emerald-400">
                    {fileSize} · Bấm để chọn file khác
                  </span>
                </>
              ) : (
                <>
                  <FileArchive className="w-7 h-7 text-zinc-400" />
                  <span className="text-xs font-mono text-zinc-200">
                    Bấm để chọn file sản phẩm từ máy tính
                  </span>
                  <span className="text-[10px] font-mono text-zinc-500 text-center">
                    Hỗ trợ .zip, .rar, .7z, .pdf, .exe, .apk, .docx, .xlsx, .py... (tối đa 50MB)
                  </span>
                </>
              )}
            </button>
          </div>
        )}

        {/* Tab 2: Pick from existing portfolio projects */}
        {tab === "project" && (
          <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
            {projectsData.map((project) => {
              const isSelected = selectedProjectId === project.id;
              return (
                <button
                  key={project.id}
                  type="button"
                  onClick={() => handleSelectProject(project.id)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                    isSelected
                      ? "bg-emerald-500/10 border-emerald-500/50"
                      : "bg-zinc-950/60 border-zinc-800 hover:border-zinc-700"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-zinc-100 font-sans">
                        {project.title}
                      </p>
                      <p className="text-[11px] text-zinc-400 line-clamp-2 mt-0.5">
                        {project.summary}
                      </p>
                    </div>
                    {project.demoUrl && (
                      <ExternalLink className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Common Editable Metadata Fields */}
        <div className="space-y-3 pt-1">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 space-y-1">
              <label className="text-[11px] font-mono text-zinc-400">
                Tên sản phẩm / Tài liệu *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="VD: CHECK-LICENCE Tool v1.0"
                className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500/60"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-mono text-zinc-400">
                Phiên bản
              </label>
              <input
                type="text"
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                placeholder="VD: v1.0.0"
                className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500/60"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-mono text-zinc-400">
              Mô tả ngắn
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder="Mô tả nhanh tính năng hoặc hướng dẫn sử dụng..."
              className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500/60 resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-mono text-zinc-400">
                Tên nút chính
              </label>
              <input
                type="text"
                value={buttonLabel}
                onChange={(e) => setButtonLabel(e.target.value)}
                placeholder="Tải về ngay"
                className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500/60"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-mono text-zinc-400">
                Link Demo / Trang SP (tùy chọn)
              </label>
              <input
                type="url"
                value={demoUrl}
                onChange={(e) => setDemoUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500/60"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-mono text-zinc-400">
              Link GitHub / Mã nguồn (tùy chọn)
            </label>
            <input
              type="url"
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
              placeholder="https://github.com/..."
              className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500/60"
            />
          </div>
        </div>

        {/* Error */}
        {uploadError && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-red-950/30 border border-red-800/60 text-xs text-red-300 font-mono leading-relaxed">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <span>{uploadError}</span>
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-800">
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-mono text-zinc-300 cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={handleInsertClick}
            disabled={uploading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-mono font-bold transition-all shadow-lg shadow-emerald-500/20 disabled:opacity-50 cursor-pointer"
          >
            <Package className="w-3.5 h-3.5" />
            <span>Chèn vào bài viết</span>
          </button>
        </div>
      </div>
    </div>
  );
}
