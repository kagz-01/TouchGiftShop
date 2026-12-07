"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pipette, Sparkles } from "lucide-react";
import { hexToHsl, hslToHex, normalizeHex, STUDIO_SWATCHES } from "@/lib/gift-card-styles";

interface StudioColorPickerProps {
  label: string;
  value: string;
  onChange: (hex: string) => void;
  onAutoContrast?: () => void;
  autoContrastLabel?: string;
}

/**
 * Tactile full-hue spectrum + tone/shade pad + Studio Swatches + hex input,
 * built consistently for mobile and desktop without browser color-picker popups.
 */
export default function StudioColorPicker({
  label,
  value,
  onChange,
  onAutoContrast,
  autoContrastLabel,
}: StudioColorPickerProps) {
  const safeHex = useMemo(() => normalizeHex(value), [value]);
  const hsl = useMemo(() => hexToHsl(safeHex), [safeHex]);
  const [hexDraft, setHexDraft] = useState(safeHex);
  const padRef = useRef<HTMLDivElement>(null);
  const draggingPadRef = useRef(false);

  useEffect(() => {
    setHexDraft(safeHex);
  }, [safeHex]);

  const updateFromPadPointer = useCallback(
    (clientX: number, clientY: number) => {
      const rect = padRef.current?.getBoundingClientRect();
      if (!rect) return;
      const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const y = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
      // x drives saturation (8..100), y drives lightness (92..10) for full tactile range
      const nextS = Math.round(8 + x * 92);
      const nextL = Math.round(92 - y * 82);
      onChange(hslToHex(hsl.h, nextS, nextL));
    },
    [hsl.h, onChange]
  );

  const handlePadPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingPadRef.current = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    updateFromPadPointer(e.clientX, e.clientY);
  };

  const handlePadPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingPadRef.current) return;
    updateFromPadPointer(e.clientX, e.clientY);
  };

  const handlePadPointerUp = () => {
    draggingPadRef.current = false;
  };

  const padKnobLeft = `${Math.max(4, Math.min(96, ((hsl.s - 8) / 92) * 100))}%`;
  const padKnobTop = `${Math.max(6, Math.min(94, ((92 - hsl.l) / 82) * 100))}%`;

  const commitHexDraft = (raw: string) => {
    const trimmed = raw.trim();
    if (/^#?(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(trimmed)) {
      onChange(normalizeHex(trimmed));
    } else {
      setHexDraft(safeHex);
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-brand/12 bg-[#FCF6F0]/70 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-brand-deep">
          {label}
        </span>
        <div className="flex items-center gap-2">
          {onAutoContrast && (
            <button
              type="button"
              onClick={onAutoContrast}
              className="inline-flex items-center gap-1 rounded-full bg-brand/10 px-2.5 py-1 text-[11px] font-bold text-brand hover:bg-brand/15 transition-colors"
            >
              <Sparkles className="w-3 h-3" />
              {autoContrastLabel || "Auto contrast"}
            </button>
          )}
          <div className="flex items-center gap-1.5 rounded-xl border border-brand/15 bg-white px-2 py-1">
            <span
              className="w-4 h-4 rounded-md border border-black/15 shrink-0"
              style={{ backgroundColor: safeHex }}
            />
            <input
              type="text"
              value={hexDraft}
              onChange={(e) => {
                const v = e.target.value.toUpperCase();
                setHexDraft(v);
                if (/^#(?:[0-9A-F]{6})$/.test(v)) {
                  onChange(v);
                }
              }}
              onBlur={() => commitHexDraft(hexDraft)}
              maxLength={7}
              aria-label={`${label} hex code`}
              className="w-[66px] bg-transparent font-mono text-[11px] font-bold text-brand-deep outline-none uppercase"
            />
            <label
              title={`System colour picker for ${label}`}
              className="relative flex items-center justify-center w-5 h-5 rounded hover:bg-brand/8 cursor-pointer text-brand-muted"
            >
              <Pipette className="w-3 h-3" />
              <input
                type="color"
                value={safeHex}
                onChange={(e) => onChange(normalizeHex(e.target.value))}
                className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                aria-label={`Open system picker for ${label}`}
              />
            </label>
          </div>
        </div>
      </div>

      {/* 2D Saturation / Luminance Shade Pad */}
      <div
        ref={padRef}
        role="slider"
        tabIndex={0}
        aria-label={`${label} tone and brightness`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={hsl.l}
        aria-valuetext={`${safeHex}`}
        onPointerDown={handlePadPointerDown}
        onPointerMove={handlePadPointerMove}
        onPointerUp={handlePadPointerUp}
        onPointerCancel={handlePadPointerUp}
        className="relative h-28 w-full rounded-xl overflow-hidden cursor-crosshair touch-none border border-black/10 select-none"
        style={{
          background: `linear-gradient(to bottom, rgba(255,255,255,0.92) 0%, rgba(255,255,255,0) 48%, rgba(0,0,0,0.9) 100%), linear-gradient(to right, #9ca3af 0%, hsl(${hsl.h}, 100%, 50%) 100%)`,
        }}
      >
        <div
          className="absolute w-4 h-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_1px_6px_rgba(0,0,0,0.5)] pointer-events-none"
          style={{ left: padKnobLeft, top: padKnobTop, backgroundColor: safeHex }}
        />
      </div>

      {/* Full Hue Rainbow Spectrum Slider (Note: crimson-to-crimson full 360° wheel) */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[11px] font-medium text-brand-muted">
          <span>Hue Spectrum</span>
          <span>{hsl.h}°</span>
        </div>
        <input
          type="range"
          min={0}
          max={360}
          value={hsl.h}
          aria-label={`${label} hue`}
          onChange={(e) => onChange(hslToHex(Number(e.target.value), hsl.s || 72, hsl.l || 42))}
          className="w-full h-3.5 rounded-full appearance-none cursor-pointer border border-black/10 accent-[#9B1B5A]"
          style={{
            background:
              "linear-gradient(to right, #dc2626 0%, #eab308 17%, #16a34a 33%, #06b6d4 50%, #2563eb 67%, #db2777 84%, #dc2626 100%)",
          }}
        />
      </div>

      {/* Studio Palette Swatches (imported from Customizing Studio) */}
      <div>
        <p className="text-[11px] font-semibold text-brand-muted mb-1.5">
          Studio Swatches
        </p>
        <div className="flex items-center gap-1.5 flex-wrap">
          {STUDIO_SWATCHES.map((sw) => {
            const active = safeHex === sw.value.toUpperCase();
            return (
              <button
                key={sw.value}
                type="button"
                title={sw.name}
                aria-label={`${label}: ${sw.name}`}
                onClick={() => onChange(sw.value)}
                className={`w-7 h-7 rounded-lg border transition-transform hover:scale-110 ${
                  active
                    ? "ring-2 ring-[#9B1B5A] ring-offset-2 border-[#9B1B5A] scale-105"
                    : "border-black/15"
                }`}
                style={{ backgroundColor: sw.value }}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
