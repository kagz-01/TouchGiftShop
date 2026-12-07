"use client";

import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  X, Type, Image as ImageIcon, Trash2, Bold, Italic,
  AlignCenter, AlignLeft, AlignRight, Layers, RotateCw,
  ZoomIn, Move, Sparkles, Check, Plus, Minus, ArrowUp,
  ArrowDown, RefreshCw, CheckCircle2, ShieldCheck, Palette,
  Zap, Stamp, Printer, Droplets, Building2, type LucideIcon,
} from "lucide-react";
import { fabric } from "fabric";
import { useEscapeKey } from "@/hooks/useEscapeKey";

// ─── TYPES & CONFIG ──────────────────────────────────────────────────────────

interface LiveCustomizerProps {
  baseImage: string;
  onClose: () => void;
  productName?: string;
  materialType?:
    | "leather"
    | "metal"
    | "wood"
    | "glass"
    | "fabric"
    | "apparel"
    | "drinkware"
    | "umbrella"
    | "largeformat"
    | "default";
}

const GOOGLE_FONTS_LINK =
  "https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=Cinzel:wght@600;800&family=Dancing+Script:wght@600;700&family=Inter:wght@400;600;800&family=Montserrat:wght@500;700;900&family=Oswald:wght@500;700&family=Playfair+Display:ital,wght@0,600;0,800;1,600&display=swap";

const FONTS = [
  { label: "Classic Serif", value: "'Playfair Display', serif", preview: "Elegance" },
  { label: "Modern Sans", value: "'Inter', sans-serif", preview: "Clean" },
  { label: "Luxury Roman", value: "'Cinzel', serif", preview: "LUXURY" },
  { label: "Dancing Script", value: "'Dancing Script', cursive", preview: "Signature" },
  { label: "Bold Impact", value: "'Oswald', sans-serif", preview: "BOLD" },
  { label: "Geometric", value: "'Montserrat', sans-serif", preview: "Modern" },
  { label: "Handwritten", value: "'Caveat', cursive", preview: "Personal" },
];

const COLOR_SWATCHES = [
  { name: "Obsidian", value: "#1A000A", border: "border-black/20" },
  { name: "Pure White", value: "#FFFFFF", border: "border-zinc-300" },
  { name: "Brand Burgundy", value: "#9B1B5A", border: "border-brand/40" },
  { name: "Metallic Gold", value: "#D4A853", border: "border-amber-400/40" },
  { name: "Slate Silver", value: "#71717A", border: "border-zinc-400" },
  { name: "Deep Navy", value: "#1E3A8A", border: "border-blue-900" },
  { name: "Forest Green", value: "#14532D", border: "border-green-900" },
  { name: "Warm Amber", value: "#D97706", border: "border-amber-600" },
];

const BRANDING_METHODS: {
  id: string;
  label: string;
  sub: string;
  Icon: LucideIcon;
  badge: string;
}[] = [
  {
    id: "full_color",
    label: "Full Color UV",
    sub: "Vibrant high-resolution permanent print",
    Icon: Palette,
    badge: "Default",
  },
  {
    id: "laser",
    label: "Laser Engraved",
    sub: "Permanent precision etching with metallic tone",
    Icon: Zap,
    badge: "Durable",
  },
  {
    id: "gold_foil",
    label: "Gold Foil Stamp",
    sub: "Luminous, reflective premium gold finish",
    Icon: Sparkles,
    badge: "Luxury",
  },
  {
    id: "deboss",
    label: "Leather / Blind Deboss",
    sub: "Subtle textured indentation for leather & wood",
    Icon: Stamp,
    badge: "Tactile",
  },
  {
    id: "screenprint",
    label: "Screen Print",
    sub: "Crisp solid-color ink transfer",
    Icon: Printer,
    badge: "Bulk",
  },
  {
    id: "sublimation",
    label: "Sublimation",
    sub: "Edge-to-edge heat-infused ceramic & fabric print",
    Icon: Droplets,
    badge: "Mugs",
  },
];

const QUICK_TEXT_TEMPLATES = [
  "Your Name",
  "Happy Birthday",
  "Best Wishes",
  "VIP Edition",
  "With Love",
];

const CANVAS_ASPECT: Record<string, string> = {
  largeformat: "aspect-[16/9]",
  apparel: "aspect-[3/4]",
  umbrella: "aspect-square",
  drinkware: "aspect-square md:aspect-[4/3]",
  default: "aspect-square md:aspect-[4/3]",
};

export default function LiveCustomizer({
  baseImage,
  onClose,
  productName = "Custom Product",
  materialType = "drinkware",
}: LiveCustomizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [canvas, setCanvas] = useState<fabric.Canvas | null>(null);
  const [mounted, setMounted] = useState(false);
  const [safeZone, setSafeZone] = useState<fabric.Rect | null>(null);
  const [showGuide, setShowGuide] = useState(true);
  const [adjustingGuide, setAdjustingGuide] = useState(false);
  const [guidePreset, setGuidePreset] = useState<"center" | "wide" | "plate" | "full" | "custom">("center");

  const [selectedObject, setSelectedObject] = useState<fabric.Object | null>(null);
  const [activeTab, setActiveTab] = useState<"text" | "logo" | "method" | "align" | "bulk">("text");

  // Live text controls (two-way synced with selected IText)
  const [textInput, setTextInput] = useState("Your Name");
  const [selectedFont, setSelectedFont] = useState(FONTS[0].value);
  const [fontSize, setFontSize] = useState(32);
  const [textColor, setTextColor] = useState("#1A000A");
  const [isBold, setIsBold] = useState(true);
  const [isItalic, setIsItalic] = useState(false);
  const [textAlign, setTextAlign] = useState<"left" | "center" | "right">("center");

  // Branding method & logo controls
  const [brandingMethod, setBrandingMethod] = useState(
    materialType === "drinkware" ? "sublimation" : "full_color"
  );
  const [logoScalePct, setLogoScalePct] = useState(100);
  const logoBaseWidthRef = useRef<number>(180);

  // Bulk & Save state
  const [bulkNames, setBulkNames] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEscapeKey(onClose);

  // Load Google Fonts dynamically
  useEffect(() => {
    setMounted(true);
    if (!document.getElementById("touchgift-customizer-fonts")) {
      const link = document.createElement("link");
      link.id = "touchgift-customizer-fonts";
      link.href = GOOGLE_FONTS_LINK;
      link.rel = "stylesheet";
      document.head.appendChild(link);
    }
  }, []);

  // ─── INITIALIZE FABRIC CANVAS ──────────────────────────────────────────────
  useEffect(() => {
    if (!mounted || !canvasRef.current || !containerRef.current) return;

    let canvasInstance: fabric.Canvas | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let disposed = false;

    const init = async () => {
      if (!canvasRef.current || !containerRef.current) return;
      const w = containerRef.current.clientWidth || 360;
      const h = containerRef.current.clientHeight || 320;

      const c = new fabric.Canvas(canvasRef.current, {
        width: w,
        height: h,
        preserveObjectStacking: true,
        selection: true,
        backgroundColor: "#FFFFFF",
      });
      canvasInstance = c;

      const szW = Math.min(w * 0.58, 280);
      const szH = Math.min(h * 0.58, 280);

      const sz = new fabric.Rect({
        left: w / 2,
        top: h / 2,
        originX: "center",
        originY: "center",
        width: szW,
        height: szH,
        fill: "rgba(155, 27, 90, 0.03)",
        stroke: "#9B1B5A",
        strokeWidth: 2,
        strokeDashArray: [6, 4],
        selectable: false,
        evented: false,
        name: "safeZone",
      });
      c.add(sz);
      setSafeZone(sz);

      const szLabel = new fabric.Text("SAFE PRINT AREA", {
        left: w / 2 - szW / 2 + 4,
        top: h / 2 - szH / 2 - 16,
        fontSize: 10,
        fontWeight: "700",
        fill: "#9B1B5A",
        fontFamily: "'Inter', sans-serif",
        selectable: false,
        evented: false,
        name: "safeZoneLabel",
        opacity: 0.85,
      });
      c.add(szLabel);

      // Load product background image via same-origin blob to prevent canvas tainting
      if (baseImage) {
        try {
          const res = await fetch(baseImage);
          if (res.ok && !disposed) {
            const blob = await res.blob();
            const objectUrl = URL.createObjectURL(blob);
            fabric.Image.fromURL(
              objectUrl,
              (img) => {
                URL.revokeObjectURL(objectUrl);
                if (!img || !canvasInstance || disposed) return;
                const scale = Math.min(
                  (w * 0.94) / (img.width || 1),
                  (h * 0.94) / (img.height || 1)
                );
                img.set({
                  originX: "center",
                  originY: "center",
                  left: w / 2,
                  top: h / 2,
                  scaleX: scale,
                  scaleY: scale,
                  selectable: false,
                  evented: false,
                  name: "bgProduct",
                });
                canvasInstance.setBackgroundImage(
                  img,
                  canvasInstance.renderAll.bind(canvasInstance)
                );
              },
              { crossOrigin: "anonymous" }
            );
          }
        } catch {
          // Neutral studio canvas remains usable if offline
        }
      }

      // Starter editable text so the customer immediately sees live placement
      const starterText = new fabric.IText("Your Name", {
        left: w / 2,
        top: h / 2,
        originX: "center",
        originY: "center",
        fontFamily: FONTS[0].value,
        fontSize: 32,
        fontWeight: "bold",
        fill: "#1A000A",
        transparentCorners: false,
        cornerColor: "#9B1B5A",
        cornerSize: 14,
        cornerStyle: "circle",
        borderColor: "#9B1B5A",
        borderScaleFactor: 2,
      });
      c.add(starterText);
      c.setActiveObject(starterText);
      setSelectedObject(starterText);
      c.renderAll();

      // Constrain dragged objects inside the safe print zone
      c.on("object:moving", (e) => {
        const obj = e.target;
        if (!obj || obj.name === "safeZone" || obj.name === "safeZoneLabel") return;
        obj.setCoords();
        const ob = obj.getBoundingRect();
        const sb = sz.getBoundingRect();
        if (ob.left < sb.left) obj.left! += sb.left - ob.left;
        if (ob.top < sb.top) obj.top! += sb.top - ob.top;
        obj.setCoords();
        const ub = obj.getBoundingRect();
        if (ub.left + ub.width > sb.left + sb.width) {
          obj.left! -= ub.left + ub.width - (sb.left + sb.width);
        }
        if (ub.top + ub.height > sb.top + sb.height) {
          obj.top! -= ub.top + ub.height - (sb.top + sb.height);
        }
      });

      const syncSelection = (obj: fabric.Object | null) => {
        setSelectedObject(obj);
        if (!obj) return;
        if (obj.type === "i-text" || obj.type === "text") {
          const t = obj as fabric.IText;
          setTextInput(t.text || "");
          setSelectedFont(t.fontFamily || FONTS[0].value);
          setFontSize(Math.round(t.fontSize || 32));
          setTextColor((t.fill as string) || "#1A000A");
          setIsBold(t.fontWeight === "bold" || t.fontWeight === "700" || t.fontWeight === "800");
          setIsItalic(t.fontStyle === "italic");
          setTextAlign((t.textAlign as "left" | "center" | "right") || "center");
          setActiveTab("text");
        } else if (obj.type === "image" || obj.type === "group") {
          const currentW = obj.getScaledWidth();
          const baseW = logoBaseWidthRef.current || currentW || 180;
          setLogoScalePct(Math.max(20, Math.min(150, Math.round((currentW / baseW) * 100))));
          setActiveTab("logo");
        }
      };

      c.on("selection:created", (e) => syncSelection(e.selected?.[0] || null));
      c.on("selection:updated", (e) => syncSelection(e.selected?.[0] || null));
      c.on("selection:cleared", () => syncSelection(null));
      c.on("text:changed", (e) => {
        const t = e.target as fabric.IText;
        if (t) setTextInput(t.text || "");
      });

      setCanvas(c);

      resizeObserver = new ResizeObserver(() => {
        if (!containerRef.current || !canvasInstance || disposed) return;
        const nw = containerRef.current.clientWidth;
        const nh = containerRef.current.clientHeight;
        if (nw > 0 && nh > 0) {
          canvasInstance.setDimensions({ width: nw, height: nh });
          canvasInstance.renderAll();
        }
      });
      resizeObserver.observe(containerRef.current);
    };

    init();

    return () => {
      disposed = true;
      if (resizeObserver) resizeObserver.disconnect();
      if (canvasInstance) canvasInstance.dispose();
    };
  }, [mounted, baseImage]);

  // Delete selected layer on Delete/Backspace (only when not typing in inputs)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if ((e.key === "Delete" || e.key === "Backspace") && canvas) {
        const active = canvas.getActiveObject();
        if (
          active &&
          !(active as fabric.IText).isEditing &&
          active.name !== "safeZone" &&
          active.name !== "safeZoneLabel"
        ) {
          canvas.remove(active);
          canvas.discardActiveObject();
          canvas.renderAll();
          setSelectedObject(null);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [canvas]);

  // ─── TEXT CONTROLS ─────────────────────────────────────────────────────────

  const addNewText = (initial = "Your Name") => {
    if (!canvas || !safeZone) return;
    const sb = safeZone.getBoundingRect();
    const t = new fabric.IText(initial, {
      left: sb.left + sb.width / 2,
      top: sb.top + sb.height / 2,
      originX: "center",
      originY: "center",
      fontFamily: selectedFont,
      fontSize,
      fontWeight: isBold ? "bold" : "normal",
      fontStyle: isItalic ? "italic" : "normal",
      fill: textColor,
      textAlign,
      transparentCorners: false,
      cornerColor: "#9B1B5A",
      cornerSize: 14,
      cornerStyle: "circle",
      borderColor: "#9B1B5A",
      borderScaleFactor: 2,
    });
    canvas.add(t);
    canvas.setActiveObject(t);
    setSelectedObject(t);
    setTextInput(initial);
    canvas.renderAll();
    setActiveTab("text");
  };

  const getOrCreateActiveText = (fallbackText: string): fabric.IText | null => {
    if (!canvas) return null;
    const active = canvas.getActiveObject();
    if (active && (active.type === "i-text" || active.type === "text")) {
      return active as fabric.IText;
    }
    const existing = canvas
      .getObjects()
      .find((o) => o.type === "i-text" || o.type === "text") as fabric.IText | undefined;
    if (existing) {
      canvas.setActiveObject(existing);
      setSelectedObject(existing);
      return existing;
    }
    addNewText(fallbackText);
    return null;
  };

  const handleTextChange = (val: string) => {
    setTextInput(val);
    const active = getOrCreateActiveText(val || "Your Name");
    if (active && canvas) {
      active.set("text", val || " ");
      canvas.renderAll();
    }
  };

  const handleFontChange = (fontVal: string) => {
    setSelectedFont(fontVal);
    const active = getOrCreateActiveText(textInput);
    if (active && canvas) {
      active.set("fontFamily", fontVal);
      canvas.renderAll();
    }
  };

  const handleFontSizeChange = (size: number) => {
    const clamped = Math.max(12, Math.min(96, size));
    setFontSize(clamped);
    const active = getOrCreateActiveText(textInput);
    if (active && canvas) {
      active.set("fontSize", clamped);
      canvas.renderAll();
    }
  };

  const handleColorChange = (col: string) => {
    setTextColor(col);
    const active = getOrCreateActiveText(textInput);
    if (active && canvas) {
      active.set("fill", col);
      canvas.renderAll();
    }
  };

  const toggleBold = () => {
    const next = !isBold;
    setIsBold(next);
    const active = getOrCreateActiveText(textInput);
    if (active && canvas) {
      active.set("fontWeight", next ? "bold" : "normal");
      canvas.renderAll();
    }
  };

  const toggleItalic = () => {
    const next = !isItalic;
    setIsItalic(next);
    const active = getOrCreateActiveText(textInput);
    if (active && canvas) {
      active.set("fontStyle", next ? "italic" : "normal");
      canvas.renderAll();
    }
  };

  const handleAlignChange = (align: "left" | "center" | "right") => {
    setTextAlign(align);
    const active = getOrCreateActiveText(textInput);
    if (active && canvas) {
      active.set("textAlign", align);
      canvas.renderAll();
    }
  };

  // ─── LOGO & IMAGE CONTROLS ─────────────────────────────────────────────────

  const applyBrandingFilter = (img: fabric.Image, method: string) => {
    if (!img) return;
    const filters: any[] = [];
    if (method === "laser") {
      filters.push(
        new (fabric.Image.filters as any).Grayscale(),
        new (fabric.Image.filters as any).Contrast({ contrast: 0.45 })
      );
    } else if (method === "gold_foil") {
      filters.push(
        new (fabric.Image.filters as any).Sepia(),
        new (fabric.Image.filters as any).HueRotation({ rotation: 0.14 }),
        new (fabric.Image.filters as any).Brightness({ brightness: 0.18 })
      );
    } else if (method === "deboss") {
      filters.push(
        new (fabric.Image.filters as any).Grayscale(),
        new (fabric.Image.filters as any).Brightness({ brightness: -0.15 }),
        new (fabric.Image.filters as any).Contrast({ contrast: 0.35 })
      );
    } else if (method === "screenprint") {
      filters.push(
        new (fabric.Image.filters as any).Contrast({ contrast: 0.35 }),
        new (fabric.Image.filters as any).Saturation({ saturation: 0.25 })
      );
    }
    img.filters = filters;
    img.applyFilters();
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!canvas || !safeZone) return;
    const file = e.target.files?.[0];
    if (!file) return;

    const isSvg = file.type === "image/svg+xml";
    const reader = new FileReader();

    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      const sb = safeZone.getBoundingRect();
      const targetW = Math.min(sb.width * 0.72, 190);
      logoBaseWidthRef.current = targetW;

      if (isSvg) {
        fabric.loadSVGFromString(dataUrl, (objects, options) => {
          const group = fabric.util.groupSVGElements(objects, options);
          if ((group.width || 0) > targetW) group.scaleToWidth(targetW);
          group.set({
            left: sb.left + sb.width / 2,
            top: sb.top + sb.height / 2,
            originX: "center",
            originY: "center",
            transparentCorners: false,
            cornerColor: "#9B1B5A",
            cornerSize: 14,
            cornerStyle: "circle",
            borderColor: "#9B1B5A",
            borderScaleFactor: 2,
          });
          canvas.add(group);
          canvas.setActiveObject(group);
          setSelectedObject(group);
          setLogoScalePct(100);
          canvas.renderAll();
          setActiveTab("logo");
        });
      } else {
        fabric.Image.fromURL(dataUrl, (img) => {
          if ((img.width || 0) > targetW) img.scaleToWidth(targetW);
          img.set({
            left: sb.left + sb.width / 2,
            top: sb.top + sb.height / 2,
            originX: "center",
            originY: "center",
            transparentCorners: false,
            cornerColor: "#9B1B5A",
            cornerSize: 14,
            cornerStyle: "circle",
            borderColor: "#9B1B5A",
            borderScaleFactor: 2,
          });
          applyBrandingFilter(img, brandingMethod);
          canvas.add(img);
          canvas.setActiveObject(img);
          setSelectedObject(img);
          setLogoScalePct(100);
          canvas.renderAll();
          setActiveTab("logo");
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleLogoScaleChange = (pct: number) => {
    setLogoScalePct(pct);
    if (!canvas || !selectedObject) return;
    if (selectedObject.type === "image" || selectedObject.type === "group") {
      const desiredW = (logoBaseWidthRef.current || 180) * (pct / 100);
      selectedObject.scaleToWidth(desiredW);
      selectedObject.setCoords();
      canvas.renderAll();
    }
  };

  const handleBrandingMethodChange = (methodId: string) => {
    setBrandingMethod(methodId);
    if (!canvas) return;
    canvas.getObjects().forEach((o) => {
      if (o.type === "image") {
        applyBrandingFilter(o as fabric.Image, methodId);
      }
    });
    if (methodId === "gold_foil") {
      canvas.getObjects().forEach((o) => {
        if (o.type === "i-text" || o.type === "text") {
          (o as fabric.IText).set("fill", "#D4A853");
        }
      });
      setTextColor("#D4A853");
    }
    canvas.renderAll();
  };

  // ─── 1-TAP ALIGNMENT PRESETS ───────────────────────────────────────────────

  const snapAlignment = (pos: "center" | "top" | "bottom" | "left" | "right" | "fit") => {
    if (!canvas || !safeZone) return;
    const target = selectedObject ?? canvas.getObjects().find((o) => o.name !== "safeZone" && o.name !== "safeZoneLabel");
    if (!target) return;
    const sb = safeZone.getBoundingRect();

    if (pos === "center") {
      target.set({ left: sb.left + sb.width / 2, top: sb.top + sb.height / 2, originX: "center", originY: "center" });
    } else if (pos === "top") {
      target.set({ left: sb.left + sb.width / 2, top: sb.top + sb.height * 0.25, originX: "center", originY: "center" });
    } else if (pos === "bottom") {
      target.set({ left: sb.left + sb.width / 2, top: sb.top + sb.height * 0.75, originX: "center", originY: "center" });
    } else if (pos === "left") {
      target.set({ left: sb.left + sb.width * 0.3, top: sb.top + sb.height / 2, originX: "center", originY: "center" });
    } else if (pos === "right") {
      target.set({ left: sb.left + sb.width * 0.7, top: sb.top + sb.height / 2, originX: "center", originY: "center" });
    } else if (pos === "fit" && target.width) {
      target.scaleToWidth(sb.width * 0.85);
      target.set({ left: sb.left + sb.width / 2, top: sb.top + sb.height / 2, originX: "center", originY: "center" });
    }

    target.setCoords();
    canvas.setActiveObject(target);
    canvas.renderAll();
  };

  const rotateActiveObject = (degrees = 90) => {
    if (!canvas || !selectedObject) return;
    selectedObject.rotate(((selectedObject.angle || 0) + degrees) % 360);
    selectedObject.setCoords();
    canvas.renderAll();
  };

  const removeSelected = () => {
    if (!canvas || !selectedObject) return;
    canvas.remove(selectedObject);
    canvas.discardActiveObject();
    canvas.renderAll();
    setSelectedObject(null);
  };

  const clearCanvas = () => {
    if (!canvas) return;
    canvas
      .getObjects()
      .filter((o) => o.name !== "safeZone" && o.name !== "safeZoneLabel")
      .forEach((o) => canvas.remove(o));
    canvas.discardActiveObject();
    canvas.renderAll();
    setSelectedObject(null);
    setTextInput("");
  };

  // ─── SAVE & EXPORT FULFILLMENT ─────────────────────────────────────────────

  const handleSave = async () => {
    if (!canvas) return;
    setSaving(true);
    setSaveError(null);

    try {
      canvas.discardActiveObject();
      canvas.getObjects().forEach((o) => {
        if (o.name === "safeZone" || o.name === "safeZoneLabel") o.set("opacity", 0);
      });
      canvas.renderAll();

      const dataUrl = canvas.toDataURL({ format: "png", quality: 1, multiplier: 2 });

      canvas.getObjects().forEach((o) => {
        if (o.name === "safeZone") o.set("opacity", 1);
        if (o.name === "safeZoneLabel") o.set("opacity", 0.85);
      });
      canvas.renderAll();

      const objects = canvas
        .getObjects()
        .filter((o) => o.name !== "safeZone" && o.name !== "safeZoneLabel");
      const textElements = objects
        .filter((o) => o.type === "i-text" || o.type === "text")
        .map((o: any) => ({
          text: o.text,
          font: o.fontFamily,
          size: Math.round(o.fontSize * (o.scaleX || 1)),
          color: o.fill,
          x: Math.round(o.left),
          y: Math.round(o.top),
          bold: o.fontWeight === "bold" || o.fontWeight === "700" || o.fontWeight === "800",
          italic: o.fontStyle === "italic",
        }));
      const hasLogo = objects.some((o) => o.type === "image" || o.type === "group");

      let finalUrl: string | null = dataUrl;
      try {
        const res = await fetch("/api/customizations/upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ image: dataUrl }),
        });
        const uploadJson = await res.json();
        if (res.ok && uploadJson.url) finalUrl = uploadJson.url;
      } catch {
        // Fallback to inline preview URL if offline
      }

      const texts = textElements.map((t) => t.text?.trim()).filter(Boolean);
      const summaryParts: string[] = [];
      if (texts.length > 0) summaryParts.push(`"${texts.join(" / ")}"`);
      if (hasLogo) summaryParts.push("Custom Logo");

      const names = bulkNames.trim()
        ? bulkNames.split("\n").map((n) => n.trim()).filter(Boolean)
        : [];
      let calculatedQty = 1;
      if (names.length > 0) {
        summaryParts.push(`Bulk (${names.length} names)`);
        calculatedQty = names.length;
      }

      window.dispatchEvent(
        new CustomEvent("customizationSaved", {
          detail: {
            imageUrl: finalUrl,
            text: summaryParts.join(" · ") || "Custom Design",
            quantity: calculatedQty,
            fulfillmentPayload: {
              product_name: productName,
              customization_type:
                BRANDING_METHODS.find((m) => m.id === brandingMethod)?.label ?? "Full Color UV",
              text_elements: textElements,
              has_logo: hasLogo,
              bulk_names: names,
              preview_url: finalUrl,
            },
          },
        })
      );

      setSaved(true);
      setTimeout(onClose, 850);
    } catch (err: any) {
      setSaveError(err?.message || "Could not save design. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const userObjects =
    canvas?.getObjects().filter((o) => o.name !== "safeZone" && o.name !== "safeZoneLabel") ?? [];

  const syncGuideLabel = (c: fabric.Canvas, sz: fabric.Rect) => {
    const lbl = c.getObjects().find((o) => o.name === "safeZoneLabel") as fabric.Text | undefined;
    if (!lbl) return;
    const bound = sz.getBoundingRect();
    lbl.set({
      left: bound.left + 4,
      top: Math.max(4, bound.top - 16),
      visible: sz.visible,
    });
  };

  const applyGuidePreset = (preset: "center" | "wide" | "plate" | "full") => {
    if (!canvas || !safeZone) return;
    const w = canvas.getWidth();
    const h = canvas.getHeight();
    let nextW = Math.min(w * 0.58, 280);
    let nextH = Math.min(h * 0.58, 280);
    let nextTop = h / 2;

    if (preset === "wide") {
      nextW = w * 0.86;
      nextH = h * 0.52;
      nextTop = h / 2;
    } else if (preset === "plate") {
      nextW = w * 0.64;
      nextH = h * 0.26;
      nextTop = h * 0.72;
    } else if (preset === "full") {
      nextW = w * 0.92;
      nextH = h * 0.9;
      nextTop = h / 2;
    }

    safeZone.set({
      left: w / 2,
      top: nextTop,
      width: nextW,
      height: nextH,
      scaleX: 1,
      scaleY: 1,
      visible: true,
    });
    safeZone.setCoords();
    syncGuideLabel(canvas, safeZone);
    setShowGuide(true);
    setGuidePreset(preset);
    canvas.requestRenderAll();
  };

  const toggleGuideVisibility = () => {
    if (!canvas || !safeZone) return;
    const next = !showGuide;
    safeZone.set("visible", next);
    const lbl = canvas.getObjects().find((o) => o.name === "safeZoneLabel");
    if (lbl) lbl.set("visible", next);
    if (!next && adjustingGuide) {
      safeZone.set({ selectable: false, evented: false });
      setAdjustingGuide(false);
      canvas.discardActiveObject();
    }
    setShowGuide(next);
    canvas.requestRenderAll();
  };

  const toggleAdjustGuide = () => {
    if (!canvas || !safeZone) return;
    const next = !adjustingGuide;
    if (next && !showGuide) {
      safeZone.set("visible", true);
      setShowGuide(true);
    }
    safeZone.set({
      selectable: next,
      evented: next,
      hasControls: next,
      hasBorders: next,
      borderColor: "#D4A853",
      cornerColor: "#D4A853",
      cornerStyle: "circle",
      transparentCorners: false,
    });
    if (next) {
      setGuidePreset("custom");
      canvas.setActiveObject(safeZone);
      const onMoveOrScale = () => {
        syncGuideLabel(canvas, safeZone);
      };
      safeZone.off("moving");
      safeZone.off("scaling");
      safeZone.on("moving", onMoveOrScale);
      safeZone.on("scaling", onMoveOrScale);
    } else {
      canvas.discardActiveObject();
    }
    setAdjustingGuide(next);
    canvas.requestRenderAll();
  };

  if (!mounted) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[200] bg-zinc-950 flex flex-col overflow-hidden font-sans"
      role="dialog"
      aria-modal="true"
      aria-label={`Customize ${productName}`}
    >
      {/* ── TOP HEADER BAR ── */}
      <header className="h-14 md:h-16 px-3 sm:px-5 bg-zinc-900 border-b border-white/10 flex items-center justify-between z-30 shrink-0">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center text-zinc-300 hover:text-white hover:bg-white/10 rounded-xl transition-colors"
            aria-label="Close customizer"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="text-sm md:text-base font-bold text-white truncate">
              {productName}
            </h1>
            <p className="text-[11px] text-emerald-400 font-medium flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Live Customization Studio
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {userObjects.length > 0 && (
            <button
              onClick={clearCanvas}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs text-zinc-300 hover:text-red-400 hover:bg-white/5 rounded-xl transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Reset
            </button>
          )}
          <button
            onClick={handleSave}
            disabled={saving || userObjects.length === 0 || saved}
            className={`min-h-[40px] flex items-center gap-1.5 px-4 md:px-5 py-2 rounded-xl font-bold text-xs md:text-sm shadow-md transition-all ${
              saved
                ? "bg-emerald-600 text-white"
                : userObjects.length === 0
                ? "bg-white/10 text-zinc-500 cursor-not-allowed"
                : "bg-[#9B1B5A] hover:bg-[#801449] active:scale-95 text-white"
            }`}
          >
            {saved ? (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Saved</span>
              </>
            ) : saving ? (
              <span>Saving…</span>
            ) : (
              <>
                <Check className="w-4 h-4" />
                <span>Save & Apply</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* ── MAIN WORKSPACE: STICKY CANVAS TOP ON MOBILE, SPLIT LEFT/RIGHT ON DESKTOP ── */}
      <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
        {/* PRODUCT STAGE */}
        <section className="relative h-[44vh] md:h-auto md:flex-1 bg-gradient-to-b from-zinc-900 to-zinc-950 flex items-center justify-center p-3 sm:p-6 overflow-hidden shrink-0">
          {/* Dynamic Print Zone Guide Bar */}
          <div className="mb-2.5 flex flex-wrap items-center justify-center gap-1.5 z-20">
            <span className="text-[11px] font-semibold text-zinc-400 mr-1">Print Zone:</span>
            {(
              [
                { id: "center", label: "Center" },
                { id: "wide", label: "Wide" },
                { id: "plate", label: "Lower Plate" },
                { id: "full", label: "Full" },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyGuidePreset(p.id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                  showGuide && guidePreset === p.id
                    ? "bg-[#9B1B5A] border-[#9B1B5A] text-white"
                    : "bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10"
                }`}
              >
                {p.label}
              </button>
            ))}
            <button
              type="button"
              onClick={toggleAdjustGuide}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                adjustingGuide
                  ? "bg-amber-500 border-amber-400 text-black"
                  : "bg-white/5 border-white/10 text-amber-300 hover:bg-white/10"
              }`}
            >
              {adjustingGuide ? "Done Resizing" : "Move / Resize"}
            </button>
            <button
              type="button"
              onClick={toggleGuideVisibility}
              className="px-2.5 py-1 rounded-full text-[11px] font-semibold border border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10 transition-colors"
            >
              {showGuide ? "Hide Guide" : "Show Guide"}
            </button>
          </div>

          <div
            ref={containerRef}
            className={`relative w-full max-w-xs sm:max-w-md md:max-w-lg lg:max-w-xl h-full max-h-[320px] sm:max-h-[440px] md:max-h-[560px] bg-white rounded-2xl md:rounded-3xl shadow-2xl overflow-hidden border border-white/10 ${
              CANVAS_ASPECT[materialType] ?? CANVAS_ASPECT.default
            }`}
          >
            <canvas ref={canvasRef} className="absolute inset-0 w-full h-full touch-none" />
          </div>

          {/* Floating Stage Pill */}
          <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-black/75 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/10 z-20 text-[11px] text-zinc-200 whitespace-nowrap">
            <span>
              {userObjects.length} layer{userObjects.length !== 1 ? "s" : ""}
            </span>
            <span className="text-white/30">•</span>
            <span className="text-amber-300 font-medium">Drag or pinch to resize</span>
            {selectedObject && (
              <>
                <span className="text-white/30">•</span>
                <button
                  onClick={removeSelected}
                  className="text-red-400 hover:text-red-300 flex items-center gap-1 font-semibold"
                >
                  <Trash2 className="w-3 h-3" /> Delete
                </button>
              </>
            )}
          </div>
        </section>

        {/* INSPECTOR SHEET (BOTTOM ON MOBILE, RIGHT SIDEBAR ON DESKTOP) */}
        <aside className="flex-1 md:flex-none w-full md:w-[390px] lg:w-[420px] bg-zinc-900 border-t md:border-t-0 md:border-l border-white/10 flex flex-col min-h-0">
          {/* Thumb-Friendly Segmented Tabs */}
          <nav className="flex items-center border-b border-white/10 bg-zinc-950/60 p-1.5 gap-1 shrink-0">
            {(
              [
                { id: "text", label: "Text", Icon: Type },
                { id: "logo", label: "Logo", Icon: ImageIcon },
                { id: "method", label: "Finish", Icon: Sparkles },
                { id: "align", label: "Align", Icon: Move },
                { id: "bulk", label: "Bulk", Icon: Layers },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`flex-1 min-h-[42px] flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold transition-all ${
                  activeTab === id
                    ? "bg-[#9B1B5A] text-white shadow-sm"
                    : "text-zinc-400 hover:text-zinc-200 hover:bg-white/5"
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            ))}
          </nav>

          {/* Scrollable Tool Controls */}
          <div className="flex-1 overflow-y-auto p-4 md:p-5 space-y-5">
            {/* ── TEXT TAB ── */}
            {activeTab === "text" && (
              <div className="space-y-5">
                <div>
                  <label className="flex items-center justify-between text-xs font-bold text-zinc-200 mb-2">
                    <span>Type Your Text</span>
                    <span className="text-[11px] text-zinc-400 font-normal">Updates live</span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={textInput}
                      onChange={(e) => handleTextChange(e.target.value)}
                      placeholder="Type a name, quote, or brand…"
                      className="w-full px-4 py-3 bg-zinc-950 border border-white/15 focus:border-[#9B1B5A] focus:ring-1 focus:ring-[#9B1B5A] rounded-xl text-sm font-semibold text-white placeholder:text-zinc-500 outline-none"
                    />
                    {textInput && (
                      <button
                        onClick={() => handleTextChange("")}
                        aria-label="Clear text"
                        className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[32px] min-h-[32px] flex items-center justify-center text-zinc-400 hover:text-white"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5 mt-2.5">
                    {QUICK_TEXT_TEMPLATES.map((tmpl) => (
                      <button
                        key={tmpl}
                        onClick={() => handleTextChange(tmpl)}
                        className="px-2.5 py-1.5 text-[11px] font-medium bg-white/5 hover:bg-white/10 text-zinc-300 rounded-lg border border-white/10 transition-colors"
                      >
                        +{tmpl}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Font Grid */}
                <div>
                  <label className="text-xs font-bold text-zinc-200 block mb-2">Font</label>
                  <div className="grid grid-cols-2 gap-2">
                    {FONTS.map((f) => (
                      <button
                        key={f.value}
                        onClick={() => handleFontChange(f.value)}
                        className={`p-3 rounded-xl border text-left transition-all ${
                          selectedFont === f.value
                            ? "border-[#9B1B5A] bg-[#9B1B5A]/15 text-white"
                            : "border-white/10 bg-zinc-950/50 hover:border-white/25 text-zinc-300"
                        }`}
                      >
                        <span className="text-[11px] text-zinc-400 block">{f.label}</span>
                        <span
                          className="text-base font-semibold mt-0.5 block truncate"
                          style={{ fontFamily: f.value }}
                        >
                          {f.preview}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Font Size Stepper + Slider */}
                <div>
                  <div className="flex items-center justify-between text-xs font-bold text-zinc-200 mb-2">
                    <span>Size</span>
                    <span className="text-amber-300 font-mono">{fontSize} pt</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <button
                      onClick={() => handleFontSizeChange(fontSize - 4)}
                      aria-label="Decrease font size"
                      className="min-w-[42px] min-h-[42px] flex items-center justify-center bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-white"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <input
                      type="range"
                      min={12}
                      max={96}
                      step={2}
                      value={fontSize}
                      onChange={(e) => handleFontSizeChange(Number(e.target.value))}
                      className="flex-1 accent-[#9B1B5A] cursor-pointer"
                    />
                    <button
                      onClick={() => handleFontSizeChange(fontSize + 4)}
                      aria-label="Increase font size"
                      className="min-w-[42px] min-h-[42px] flex items-center justify-center bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-white"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Style & Alignment */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-zinc-200 block mb-2">Style</label>
                    <div className="flex gap-1.5">
                      <button
                        onClick={toggleBold}
                        aria-label="Toggle bold"
                        className={`flex-1 min-h-[40px] flex items-center justify-center rounded-xl border transition-colors ${
                          isBold
                            ? "border-[#9B1B5A] bg-[#9B1B5A]/20 text-white"
                            : "border-white/10 bg-zinc-950 text-zinc-400 hover:text-white"
                        }`}
                      >
                        <Bold className="w-4 h-4" />
                      </button>
                      <button
                        onClick={toggleItalic}
                        aria-label="Toggle italic"
                        className={`flex-1 min-h-[40px] flex items-center justify-center rounded-xl border transition-colors ${
                          isItalic
                            ? "border-[#9B1B5A] bg-[#9B1B5A]/20 text-white"
                            : "border-white/10 bg-zinc-950 text-zinc-400 hover:text-white"
                        }`}
                      >
                        <Italic className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-zinc-200 block mb-2">Text Align</label>
                    <div className="flex gap-1.5">
                      {(
                        [
                          { val: "left", Icon: AlignLeft },
                          { val: "center", Icon: AlignCenter },
                          { val: "right", Icon: AlignRight },
                        ] as const
                      ).map(({ val, Icon }) => (
                        <button
                          key={val}
                          onClick={() => handleAlignChange(val)}
                          aria-label={`Align ${val}`}
                          className={`flex-1 min-h-[40px] flex items-center justify-center rounded-xl border transition-colors ${
                            textAlign === val
                              ? "border-[#9B1B5A] bg-[#9B1B5A]/20 text-white"
                              : "border-white/10 bg-zinc-950 text-zinc-400 hover:text-white"
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Color Swatches */}
                <div>
                  <label className="text-xs font-bold text-zinc-200 block mb-2">Color</label>
                  <div className="flex items-center gap-2 flex-wrap">
                    {COLOR_SWATCHES.map((sw) => (
                      <button
                        key={sw.value}
                        onClick={() => handleColorChange(sw.value)}
                        title={sw.name}
                        aria-label={sw.name}
                        className={`w-9 h-9 rounded-xl border-2 transition-transform hover:scale-110 ${
                          sw.border
                        } ${
                          textColor === sw.value
                            ? "ring-2 ring-white ring-offset-2 ring-offset-zinc-900 scale-105"
                            : ""
                        }`}
                        style={{ backgroundColor: sw.value }}
                      />
                    ))}
                    <label
                      title="Custom color"
                      className="relative w-9 h-9 rounded-xl border border-white/20 overflow-hidden cursor-pointer flex items-center justify-center bg-zinc-800"
                    >
                      <input
                        type="color"
                        value={textColor}
                        onChange={(e) => handleColorChange(e.target.value)}
                        className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                      />
                      <Palette className="w-4 h-4 text-zinc-200" />
                    </label>
                  </div>
                </div>

                <button
                  onClick={() => addNewText("Second Line")}
                  className="w-full min-h-[42px] py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-xs font-bold text-zinc-200 flex items-center justify-center gap-2 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Another Text Line
                </button>
              </div>
            )}

            {/* ── LOGO / PHOTO TAB ── */}
            {activeTab === "logo" && (
              <div className="space-y-5">
                <label className="flex flex-col items-center justify-center p-6 bg-zinc-950 border-2 border-dashed border-white/20 hover:border-[#9B1B5A] rounded-2xl cursor-pointer group transition-all text-center">
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    onChange={handleLogoUpload}
                    className="hidden"
                  />
                  <div className="w-12 h-12 rounded-2xl bg-[#9B1B5A]/15 flex items-center justify-center text-[#9B1B5A] mb-3">
                    <ImageIcon className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-bold text-white">Upload Logo or Photo</p>
                  <p className="text-xs text-zinc-400 mt-1">
                    PNG, JPG, WebP, or SVG — auto-fits inside print area
                  </p>
                </label>

                {selectedObject &&
                  (selectedObject.type === "image" || selectedObject.type === "group") && (
                    <div className="p-4 bg-zinc-950 rounded-2xl border border-white/10 space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-white">Logo Controls</span>
                        <button
                          onClick={removeSelected}
                          className="text-xs text-red-400 hover:text-red-300 flex items-center gap-1 font-semibold"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Remove
                        </button>
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-[11px] text-zinc-300 mb-1.5">
                          <span>Size</span>
                          <span className="font-mono text-amber-300">{logoScalePct}%</span>
                        </div>
                        <input
                          type="range"
                          min={20}
                          max={150}
                          step={5}
                          value={logoScalePct}
                          onChange={(e) => handleLogoScaleChange(Number(e.target.value))}
                          className="w-full accent-[#9B1B5A] cursor-pointer"
                        />
                      </div>

                      <div className="flex gap-2">
                        <button
                          onClick={() => rotateActiveObject(90)}
                          className="flex-1 min-h-[40px] bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-xs font-semibold text-white flex items-center justify-center gap-1.5"
                        >
                          <RotateCw className="w-3.5 h-3.5" /> Rotate 90°
                        </button>
                        <button
                          onClick={() => snapAlignment("center")}
                          className="flex-1 min-h-[40px] bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-xs font-semibold text-white flex items-center justify-center gap-1.5"
                        >
                          <AlignCenter className="w-3.5 h-3.5" /> Center
                        </button>
                      </div>
                    </div>
                  )}

                <div className="p-3.5 bg-amber-500/10 border border-amber-500/20 rounded-xl text-xs text-amber-200 flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
                  <p className="leading-relaxed">
                    Our workshop checks artwork resolution and prepares a clean print proof before production.
                  </p>
                </div>
              </div>
            )}

            {/* ── BRANDING FINISH TAB ── */}
            {activeTab === "method" && (
              <div className="space-y-3">
                <p className="text-xs text-zinc-400">
                  Preview how the workshop will apply your logo and text:
                </p>
                <div className="space-y-2">
                  {BRANDING_METHODS.map(({ id, label, sub, Icon, badge }) => {
                    const isSelected = brandingMethod === id;
                    return (
                      <button
                        key={id}
                        onClick={() => handleBrandingMethodChange(id)}
                        className={`w-full p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all ${
                          isSelected
                            ? "border-[#9B1B5A] bg-[#9B1B5A]/15 ring-1 ring-[#9B1B5A]"
                            : "border-white/10 bg-zinc-950/60 hover:border-white/25"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-white/5 flex items-center justify-center text-zinc-200 shrink-0">
                            <Icon className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-white">{label}</span>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/10 text-zinc-300">
                                {badge}
                              </span>
                            </div>
                            <p className="text-xs text-zinc-400 mt-0.5">{sub}</p>
                          </div>
                        </div>
                        {isSelected && (
                          <div className="w-5 h-5 rounded-full bg-[#9B1B5A] flex items-center justify-center text-white shrink-0">
                            <Check className="w-3.5 h-3.5" />
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ── ALIGN & POSITION TAB ── */}
            {activeTab === "align" && (
              <div className="space-y-4">
                <label className="text-xs font-bold text-zinc-200 block">
                  1-Tap Print Area Placement
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => snapAlignment("center")}
                    className="min-h-[42px] p-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-xs font-semibold text-white flex items-center justify-center gap-2"
                  >
                    <AlignCenter className="w-4 h-4" /> Exact Center
                  </button>
                  <button
                    onClick={() => snapAlignment("fit")}
                    className="min-h-[42px] p-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-xs font-semibold text-white flex items-center justify-center gap-2"
                  >
                    <ZoomIn className="w-4 h-4" /> Fit Print Area
                  </button>
                  <button
                    onClick={() => snapAlignment("top")}
                    className="min-h-[42px] p-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-xs font-semibold text-white flex items-center justify-center gap-2"
                  >
                    <ArrowUp className="w-4 h-4" /> Upper Zone
                  </button>
                  <button
                    onClick={() => snapAlignment("bottom")}
                    className="min-h-[42px] p-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-xs font-semibold text-white flex items-center justify-center gap-2"
                  >
                    <ArrowDown className="w-4 h-4" /> Lower Zone
                  </button>
                  <button
                    onClick={() => snapAlignment("left")}
                    className="min-h-[42px] p-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-xs font-semibold text-white"
                  >
                    Left Side
                  </button>
                  <button
                    onClick={() => snapAlignment("right")}
                    className="min-h-[42px] p-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-xs font-semibold text-white"
                  >
                    Right Side
                  </button>
                </div>

                {selectedObject && (
                  <div className="p-4 bg-zinc-950 rounded-2xl border border-white/10 space-y-3">
                    <div className="flex items-center justify-between text-xs font-bold text-white">
                      <span>Selected Layer</span>
                      <button
                        onClick={removeSelected}
                        className="text-xs text-red-400 hover:text-red-300 flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    </div>
                    <button
                      onClick={() => rotateActiveObject(90)}
                      className="w-full min-h-[40px] bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-xs font-semibold text-white flex items-center justify-center gap-2"
                    >
                      <RotateCw className="w-4 h-4" /> Rotate 90°
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* ── BULK NAMES TAB ── */}
            {activeTab === "bulk" && (
              <div className="space-y-4">
                <div className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-4">
                  <p className="text-xs font-bold text-amber-200 mb-1 flex items-center gap-1.5">
                    <Building2 className="w-4 h-4 text-amber-400" />
                    Corporate Bulk Personalization
                  </p>
                  <p className="text-xs text-amber-200/80 leading-relaxed">
                    Enter one recipient name per line. Your logo and layout stay identical while each item gets its own name.
                  </p>
                </div>
                <div>
                  <label className="flex items-center justify-between text-xs font-bold text-zinc-200 mb-2">
                    <span>Names List</span>
                    <span className="text-xs text-amber-300 font-mono">
                      {bulkNames.split("\n").filter((n) => n.trim()).length} items
                    </span>
                  </label>
                  <textarea
                    value={bulkNames}
                    onChange={(e) => setBulkNames(e.target.value)}
                    placeholder={"Grace Wanjiku\nBrian Ochieng\nAmina Mohamed"}
                    rows={6}
                    className="w-full p-3 bg-zinc-950 border border-white/15 focus:border-[#9B1B5A] rounded-xl text-xs text-white placeholder:text-zinc-500 outline-none resize-none font-mono leading-relaxed"
                  />
                </div>
              </div>
            )}
          </div>

          {saveError && (
            <div className="px-4 py-2.5 bg-red-500/20 text-red-200 text-xs text-center border-t border-red-500/30">
              {saveError}
            </div>
          )}
        </aside>
      </div>
    </div>,
    document.body
  );
}
