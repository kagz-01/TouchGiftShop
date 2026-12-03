"use client";

import React, { useState, useRef } from "react";
import { Upload, Loader2, X, Star, Link as LinkIcon } from "lucide-react";

interface ImageUploaderProps {
  primaryUrl: string;
  extraUrls: string[];
  onChange: (primaryUrl: string, extraUrls: string[]) => void;
  folder?: string;
}

export default function ImageUploader({
  primaryUrl,
  extraUrls,
  onChange,
  folder = "admin-uploads",
}: ImageUploaderProps) {
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [manualUrl, setManualUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const allUrls = (() => {
    const out: string[] = [];
    if (primaryUrl) out.push(primaryUrl);
    for (const u of extraUrls) {
      if (u && u !== primaryUrl && !out.includes(u)) out.push(u);
    }
    return out;
  })();

  const syncList = (nextList: string[]) => {
    const clean = Array.from(new Set(nextList.filter(Boolean)));
    const nextPrimary = clean[0] || "";
    const nextExtras = clean.slice(1);
    onChange(nextPrimary, nextExtras);
  };

  const uploadFiles = async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (!list.length) return;
    setUploading(true);
    setError(null);

    const added: string[] = [];
    try {
      for (const file of list) {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("folder", folder);

        const res = await fetch("/api/admin/upload", {
          method: "POST",
          body: fd,
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || `Failed uploading ${file.name}`);
        } else if (data.url) {
          added.push(data.url);
        }
      }
      if (added.length) {
        syncList([...allUrls, ...added]);
      }
    } catch {
      setError("Network error during upload");
    } finally {
      setUploading(false);
    }
  };

  const handleSetPrimary = (url: string) => {
    syncList([url, ...allUrls.filter((u) => u !== url)]);
  };

  const handleRemove = (url: string) => {
    syncList(allUrls.filter((u) => u !== url));
  };

  const handleAddManualUrl = () => {
    const trimmed = manualUrl.trim();
    if (!trimmed) return;
    syncList([...allUrls, trimmed]);
    setManualUrl("");
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[#D4A853]/40 bg-[#FAF7F5] px-3.5 py-2.5 text-[11px] text-gray-700 leading-relaxed">
        <strong className="text-[#1A000A]">Standard Product Image Spec:</strong>{" "}
        Recommended <span className="font-mono font-semibold text-[#9B1B5A]">1080 × 1080 px (1:1 Square, min 800×800)</span>{" "}
        or <span className="font-mono font-semibold text-[#9B1B5A]">1080 × 1350 px (4:5 Portrait)</span> · WebP under{" "}
        <strong>250 KB</strong> · Keep ~8–10% breathing margin around the whole product (flowers, bow &amp; packaging) so nothing is cropped on mobile or laptop.
      </div>

      {/* Drag & Drop Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          if (e.dataTransfer.files?.length) uploadFiles(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-colors ${
          dragOver
            ? "border-[#9B1B5A] bg-[#9B1B5A]/8"
            : "border-stone-300 bg-[#FAF7F5] hover:border-[#9B1B5A]/50"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) uploadFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <div className="flex flex-col items-center gap-2">
          <div className="w-11 h-11 rounded-xl bg-white border border-stone-200 flex items-center justify-center text-[#9B1B5A] shadow-sm">
            {uploading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Upload className="w-5 h-5" />}
          </div>
          <p className="text-sm font-bold text-[#1A000A]">
            {uploading ? "Optimizing to WebP & uploading…" : "Drop product photos here or click to upload"}
          </p>
          <p className="text-xs text-gray-500">
            Select multiple files at once · Auto-converted to fast WebP on Supabase Storage
          </p>
        </div>
      </div>

      {error && (
        <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
          {error}
        </p>
      )}

      {/* Gallery Grid */}
      {allUrls.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {allUrls.map((url, idx) => {
            const isPrimary = idx === 0;
            return (
              <div
                key={url}
                className={`relative group rounded-xl overflow-hidden border bg-white ${
                  isPrimary ? "border-[#9B1B5A] ring-2 ring-[#9B1B5A]/20" : "border-stone-200"
                }`}
              >
                <div className="aspect-square bg-[#FAF7F5]">
                  <img src={url} alt={`Product ${idx + 1}`} className="w-full h-full object-contain p-1" />
                </div>
                {isPrimary && (
                  <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#9B1B5A] text-white text-[10px] font-bold">
                    Primary
                  </span>
                )}
                <div className="p-1.5 flex items-center justify-between gap-1 bg-white border-t border-stone-100">
                  {!isPrimary ? (
                    <button
                      type="button"
                      onClick={() => handleSetPrimary(url)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-gray-600 hover:text-[#9B1B5A]"
                    >
                      <Star className="w-3 h-3" /> Make Primary
                    </button>
                  ) : (
                    <span className="text-[11px] font-semibold text-[#9B1B5A]">Main Card</span>
                  )}
                  <button
                    type="button"
                    onClick={() => handleRemove(url)}
                    className="p-1 rounded text-gray-400 hover:text-red-600"
                    title="Remove image"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* External URL Fallback */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <LinkIcon className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="url"
            placeholder="Or paste an external image URL and click Add…"
            value={manualUrl}
            onChange={(e) => setManualUrl(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-200 text-xs"
          />
        </div>
        <button
          type="button"
          onClick={handleAddManualUrl}
          className="px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-xs font-bold text-gray-800"
        >
          Add URL
        </button>
      </div>
    </div>
  );
}
