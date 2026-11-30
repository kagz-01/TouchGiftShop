# Customization Studio Overhaul (Live Customizer)

## 1. Goal & Overview
Overhaul the product customization studio (`LiveCustomizer.tsx`) from a fragile prototype into a production-grade, human-computer interaction (HCI) compliant, mobile-first design studio. Customers customizing items like mugs, water bottles, notebooks, and gift boxes will be able to type real-time text, change fonts and sizes with live visual feedback, upload and position logos/photos with 1-tap alignment presets, and see realistic manufacturing print finishes (Full Color UV, Laser Engrave, Gold Foil, Deboss).

---

## 2. Root Cause Analysis of Current Gaps
1. **No Direct Text Input Field**: The current implementation relied entirely on Fabric.js double-click text editing (`IText`). On mobile touchscreens, double-clicking fails or opens broken virtual keyboards that detach from the canvas. There was literally no `<input>` or `<textarea>` in the control panel to type text.
2. **Mobile Viewport Crushed**: The container used `flex flex-col md:flex-row`, rendering the 360px sidebar *above* the canvas on mobile devices, crushing the mug canvas offscreen or down to 0px height.
3. **Logo Upload & Filter Trap**: Uploading a logo auto-applied aggressive Sepia/Grayscale filters (deboss/laser) that ruined client logos without explanation or a reset option. Logos also lacked positioning presets.
4. **Touch Ergonomics & Accessibility**: Missing thumb-friendly tap targets (minimum 44-48px), lack of visual font previews, and no undo/redo or snap-to-center tools.

---

## 3. Architecture & HCI Solution

```
┌────────────────────────────────────────────────────────────────────────┐
│ TOP BAR: [✕ Close]  • Product Title •  [↶ Undo] [↷ Redo]  [Save Design]│
├───────────────────────────────────┬────────────────────────────────────┤
│                                   │                                    │
│   PRODUCT STAGE (Canvas)          │   INSPECTOR PANEL                  │
│   • Responsive high-res viewport  │   Tabs: [Text] [Logo] [Style] [Align]│
│   • Product mockup (Mug/Gift)     │                                    │
│   • Dashed safe engrave area      │   • Real-time Text Input           │
│   • Drag, pinch-to-scale, rotate  │   • Live Google Font Selector      │
│   • Touch-friendly handle buttons │   • Font Size (+ / −) & Alignment  │
│                                   │   • Color Palette & Luxury Foils   │
│   (Mobile: Top 50vh sticky)       │   • 1-Tap Alignment Presets        │
│                                   │   • Logo Upload & Method Finishes  │
│                                   │                                    │
│                                   │   (Mobile: Bottom 50vh Sheet)      │
└───────────────────────────────────┴────────────────────────────────────┘
```

### Design Standards:
- **Brand Palette**: Burgundy `#9B1B5A`, Gold `#D4A853`, Obsidian `#1A000A`, White `#FFFFFF`, Neutral Grays (Zero purple/indigo).
- **HCI Standards**: Touch targets $\ge 44\text{px}$, high-contrast text ($\ge 4.5:1$), live feedback $< 16\text{ms}$.
- **Cross-Platform**: Mobile-first bottom sheet drawer + Desktop dual-column studio.

---

## 4. Implementation Tasks

- [ ] **Task 1: Core Architecture & Responsive Viewport**
  - Implement mobile split-stage: fixed top product canvas stage + smooth scrolling bottom inspector sheet.
  - Desktop: 2-column layout with centered canvas background, ambient shadow, and right inspector panel.
  - Implement header with Close, Product Title, Clear, and primary Save button.

- [ ] **Task 2: Real-Time Live Text Engine**
  - Add synchronized 2-way text input (`<textarea>` / `<input>`) that updates canvas text instantly on keystroke.
  - Add Google Fonts preview grid (Playfair Display, Dancing Script, Oswald, Inter, Cinzel, Montserrat, Caveat).
  - Add font size stepper (+ / −) with numeric display and slider.
  - Add luxury color swatches (Obsidian Black, Metallic Gold, Pure White, Brand Burgundy, Silver Gray, Royal Navy) + Hex picker.
  - Add bold, italic, uppercase transform, and text-align controls.

- [ ] **Task 3: Real-Time Logo & Graphic Studio**
  - Drag-and-drop or tap-to-upload for PNG, JPG, and SVG.
  - Safe-boundary auto-scaling: logo automatically scales to fit within the product's engrave area on placement.
  - 1-tap alignment presets: Center on Product, Snap Left, Snap Right, Top, Bottom, Full Fit.
  - Scale slider, rotation steppers (0°, 90°, 180°, 270°), and delete button.
  - Branding Method selector with realistic visual effects:
    - *Full Color UV / Sublimation* (original vivid colors)
    - *Laser Engraved* (crisp monochrome precision)
    - *Gold Foil Stamping* (metallic reflective warmth)
    - *Debossed / Tone-on-tone* (leather/embossed depth)

- [ ] **Task 4: Canvas Manipulation & Touch Ergonomics**
  - Enhance Fabric.js object selection with clean touch handles and boundary restrictions.
  - Auto-select properties tab when user taps an element on the canvas.
  - Add undo/reset support for mistake recovery.
  - Reliable cross-origin canvas serialization and export.

- [ ] **Task 5: Verification & End-to-End Testing**
  - Test on mobile responsive viewports (375px, 390px, 414px) and desktop (1280px+).
  - Verify `customizationSaved` event integration with `AddToCartButton`.
  - Confirm Next.js build succeeds with 0 errors.

