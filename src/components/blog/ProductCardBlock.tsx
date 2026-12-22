"use client";

import React from "react";
import {
  Download,
  ExternalLink,
  FileArchive,
  FileCode,
  FileSpreadsheet,
  FileText,
  Package,
  Rocket,
  Terminal,
} from "lucide-react";

export interface ProductCardData {
  title: string;
  description?: string;
  version?: string;
  fileUrl?: string;
  fileName?: string;
  fileSize?: string;
  demoUrl?: string;
  githubUrl?: string;
  buttonLabel?: string;
  kind?: "download" | "project";
}

function sanitizeHref(url?: string): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  if (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("/")
  ) {
    return trimmed;
  }
  return undefined;
}

/**
 * Thêm ?download=<ten-file> cho URL Supabase Storage để trình duyệt tải thẳng file về máy
 * với đúng tên gốc thay vì mở xem raw hoặc dùng tên ngẫu nhiên.
 */
function buildDirectDownloadUrl(fileUrl?: string, fileName?: string): string | undefined {
  const safe = sanitizeHref(fileUrl);
  if (!safe) return undefined;
  try {
    if (safe.includes(".supabase.co/storage/v1/object/public/")) {
      const parsed = new URL(safe);
      if (!parsed.searchParams.has("download")) {
        parsed.searchParams.set("download", fileName?.trim() || "download");
      }
      return parsed.toString();
    }
  } catch {
    return safe;
  }
  return safe;
}

function getFileExtension(fileName?: string, fileUrl?: string): string {
  const source = (fileName || fileUrl || "").split("?")[0];
  const parts = source.split(".");
  if (parts.length < 2) return "";
  const ext = parts.pop()?.toLowerCase() || "";
  return /^[a-z0-9]{1,8}$/.test(ext) ? ext : "";
}

function getCardIcon(ext: string, kind?: string) {
  if (kind === "project" && !ext) {
    return <Rocket className="w-6 h-6 text-emerald-400" />;
  }
  if (["zip", "rar", "7z", "tar", "gz"].includes(ext)) {
    return <FileArchive className="w-6 h-6 text-amber-400" />;
  }
  if (["exe", "msi", "dmg", "appimage", "deb", "apk", "bat", "ps1", "sh"].includes(ext)) {
    return <Terminal className="w-6 h-6 text-cyan-400" />;
  }
  if (["pdf", "doc", "docx", "txt", "md", "ppt", "pptx"].includes(ext)) {
    return <FileText className="w-6 h-6 text-rose-400" />;
  }
  if (["xls", "xlsx", "csv"].includes(ext)) {
    return <FileSpreadsheet className="w-6 h-6 text-emerald-400" />;
  }
  if (["py", "js", "ts", "tsx", "json", "sql", "html", "css"].includes(ext)) {
    return <FileCode className="w-6 h-6 text-indigo-400" />;
  }
  return <Package className="w-6 h-6 text-emerald-400" />;
}

export function ProductCardBlock({
  title,
  description,
  version,
  fileUrl,
  fileName,
  fileSize,
  demoUrl,
  githubUrl,
  buttonLabel,
  kind = "download",
}: ProductCardData) {
  const downloadHref = buildDirectDownloadUrl(fileUrl, fileName);
  const safeDemoUrl = sanitizeHref(demoUrl);
  const safeGithubUrl = sanitizeHref(githubUrl);
  const ext = getFileExtension(fileName, fileUrl);
  const displayTitle = title?.trim() || fileName?.trim() || "Sản phẩm / Tài liệu đính kèm";
  const ctaLabel =
    buttonLabel?.trim() || (downloadHref ? "Tải về ngay" : "Mở sản phẩm");

  return (
    <div
      className="not-prose my-7 rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-zinc-900 via-zinc-900/95 to-zinc-950 p-5 sm:p-6 shadow-xl shadow-black/30 hover:border-emerald-500/60 transition-all duration-300"
    >
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        {/* Icon box */}
        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-zinc-950 border border-zinc-800 flex items-center justify-center shrink-0 shadow-inner">
          {getCardIcon(ext, kind)}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-base sm:text-lg font-bold text-zinc-100 font-sans leading-snug break-words m-0">
              {displayTitle}
            </h4>
            {version && (
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[11px] font-mono font-semibold">
                {version}
              </span>
            )}
            {ext && (
              <span className="px-2 py-0.5 rounded-md bg-zinc-800 border border-zinc-700 text-zinc-300 text-[10px] font-mono uppercase">
                {ext}
              </span>
            )}
            {fileSize && (
              <span className="px-2 py-0.5 rounded-md bg-zinc-950 border border-zinc-800 text-zinc-400 text-[11px] font-mono">
                {fileSize}
              </span>
            )}
          </div>

          {description && (
            <p className="text-xs sm:text-sm text-zinc-400 font-sans leading-relaxed m-0">
              {description}
            </p>
          )}

          {fileName && fileName !== displayTitle && (
            <p className="text-[11px] text-zinc-500 font-mono truncate m-0">
              Tệp: {fileName}
            </p>
          )}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="mt-4 pt-4 border-t border-zinc-800/80 flex flex-wrap items-center gap-2.5">
        {downloadHref && (
          <a
            href={downloadHref}
            download={fileName || undefined}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs sm:text-sm font-mono font-bold transition-all shadow-lg shadow-emerald-500/20 no-underline hover:no-underline cursor-pointer"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>{ctaLabel}</span>
          </a>
        )}

        {safeDemoUrl && (
          <a
            href={safeDemoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-mono font-semibold transition-all no-underline hover:no-underline cursor-pointer ${
              downloadHref
                ? "bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-100"
                : "bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold shadow-lg shadow-emerald-500/20"
            }`}
          >
            <ExternalLink className="w-4 h-4 shrink-0" />
            <span>{downloadHref ? "Mở sản phẩm / Demo" : ctaLabel}</span>
          </a>
        )}

        {safeGithubUrl && (
          <a
            href={safeGithubUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-600 text-zinc-300 hover:text-white text-xs sm:text-sm font-mono font-medium transition-all no-underline hover:no-underline cursor-pointer"
          >
            <FileCode className="w-4 h-4 shrink-0" />
            <span>Xem mã nguồn</span>
          </a>
        )}
      </div>
    </div>
  );
}
