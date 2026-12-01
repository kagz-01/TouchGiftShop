"use client";

import React, { useState } from "react";
import { Upload, FileSpreadsheet, X, CheckCircle2, AlertCircle, Download, Loader2 } from "lucide-react";

interface ImportResult {
  created: number;
  updated: number;
  specsAdded: number;
  categoriesCreated: number;
  errors: Array<{ row: number; error: string }>;
}

const SAMPLE_CSV = `name,price,sale_price,category,sku,stock,description,image_url,status,tags,origin,weight
Fresh Kent Mango Gift Pack,420,,fruits,FRT-901,25,"Hand-picked Kenyan mangoes ready for same-day delivery.",https://touchgiftshop.co.ke/logo/logo.webp,published,fruit;mango,Makueni,1 kg
`;

export default function BulkCsvImportModal({
  onClose,
  onImported,
}: {
  onClose: () => void;
  onImported: () => void;
}) {
  const [csv, setCsv] = useState("");
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const lines = csv
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const previewHeaders = lines[0] ? lines[0].split(",").map((h) => h.trim()) : [];
  const dataRowCount = Math.max(0, lines.length - 1);

  const handleFile = async (file: File) => {
    const text = await file.text();
    setCsv(text);
    setResult(null);
    setError(null);
  };

  const handleDownloadSample = () => {
    const blob = new Blob([SAMPLE_CSV], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "touchgift-catalog-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSubmit = async () => {
    if (!csv.trim()) return;
    setRunning(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/products/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csv }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Import failed");
      } else {
        setResult(data);
        if (data.created + data.updated > 0) {
          onImported();
        }
      }
    } catch {
      setError("Network error while importing CSV");
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-stone-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-[#1A000A] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="w-5 h-5 text-[#D4A853]" />
            <div>
              <h2 className="font-display font-bold text-lg">Bulk CSV Catalog Importer</h2>
              <p className="text-xs text-white/70">
                Upserts by SKU · Auto-creates categories · Stores extra columns as product specs
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#FAF7F5] border border-stone-300 text-xs font-bold text-gray-800 hover:border-[#9B1B5A] cursor-pointer">
              <Upload className="w-4 h-4 text-[#9B1B5A]" />
              Choose .CSV File
              <input
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFile(f);
                }}
              />
            </label>

            <button
              type="button"
              onClick={handleDownloadSample}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9B1B5A] hover:underline"
            >
              <Download className="w-3.5 h-3.5" />
              Download Sample CSV Template
            </button>
          </div>

          <textarea
            rows={8}
            placeholder="Or paste CSV content here (header row required: name,price,category,sku,stock,description,image_url,tags,...)"
            value={csv}
            onChange={(e) => {
              setCsv(e.target.value);
              setResult(null);
            }}
            className="w-full p-3 rounded-xl border border-stone-200 font-mono text-xs bg-[#FAF7F5] focus:outline-none focus:ring-2 focus:ring-[#9B1B5A]/25"
          />

          {previewHeaders.length > 0 && (
            <div className="text-xs bg-stone-50 border border-stone-200 rounded-xl p-3 space-y-1.5">
              <p className="font-bold text-gray-700">
                Detected {dataRowCount} row(s) across {previewHeaders.length} columns:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {previewHeaders.map((h, i) => (
                  <span
                    key={i}
                    className="px-2 py-0.5 rounded bg-white border border-stone-200 font-mono text-[11px] text-gray-700"
                  >
                    {h}
                  </span>
                ))}
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          {result && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 space-y-2">
              <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
                <CheckCircle2 className="w-4 h-4" />
                Import Complete
              </div>
              <p className="text-xs text-emerald-800">
                Created: <strong>{result.created}</strong> · Updated: <strong>{result.updated}</strong> ·
                Specs added: <strong>{result.specsAdded}</strong> · Categories created:{" "}
                <strong>{result.categoriesCreated}</strong>
              </p>
              {result.errors.length > 0 && (
                <div className="mt-2 bg-white rounded-lg p-2 border border-red-200 max-h-32 overflow-y-auto text-xs text-red-700 space-y-1">
                  {result.errors.map((err, i) => (
                    <p key={i}>
                      Row {err.row}: {err.error}
                    </p>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-6 py-4 bg-stone-50 border-t border-stone-200 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-stone-200 bg-white text-xs font-semibold text-gray-700"
          >
            Close
          </button>
          <button
            type="button"
            disabled={running || dataRowCount === 0}
            onClick={handleSubmit}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#9B1B5A] text-white text-xs font-bold hover:bg-[#7A1345] disabled:opacity-50"
          >
            {running && <Loader2 className="w-4 h-4 animate-spin" />}
            Run Import ({dataRowCount} rows)
          </button>
        </div>
      </div>
    </div>
  );
}
