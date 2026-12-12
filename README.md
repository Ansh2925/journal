# Journal — Phase 1 Technical Architecture & Implementation Plan

An offline-first mobile journaling and digital scrapbooking application built with React Native, Expo, TypeScript, and React Native Skia. Designed to feel like a physical diary—with warm cream and pastel paper textures, handwritten typography, polaroid/taped photos, stickers, sticky notes, and minimal interface chrome.

---

## Phase 1 Scope

- Personal journal library with tactile, customizable rounded covers
- Journal creation and cover customization
- Freeform visual page editor with minimal chrome
- Text editing with multiple handwritten/serif/clean fonts and colors
- Photo insertion and cropping (stored locally via FileSystem)
- Stickers and sticky notes
- Paper backgrounds (cream, pastel, lined, grid, dots, scenic themes) and page templates
- Dragging, resizing, rotating, and layering objects
- Local autosave and crash recovery
- Exporting journal pages as high-resolution PNG images

**Out of scope for Phase 1:** Authentication, cloud sync, shared journals, subscriptions, AI features, social feeds, or any backend server.

---

## Technology Stack

- **Framework:** React Native with Expo & TypeScript
- **Navigation:** Expo Router
- **Canvas Rendering & PNG Export:** React Native Skia (`@shopify/react-native-skia`)
- **Interactions & Gestures:** React Native Gesture Handler & Reanimated
- **Editor State:** Zustand
- **Structured Local Persistence:** SQLite (`expo-sqlite`)
- **Local Asset Storage:** Expo FileSystem (`expo-file-system`) — images are never stored as binaries in SQLite
- **Photo Selection:** Expo Image Picker (`expo-image-picker`)
- **Export / Save / Share:** `expo-sharing` & `expo-media-library`

---

## Engineering Rules

- Use TypeScript throughout with clear, readable syntax (no over-engineered abstractions).
- Keep components small and reusable.
- Separate **document data**, **editor state**, **rendering**, and **persistence**.
- Keep the canvas document model completely independent of Skia or SQLite.
- Never hardcode journal pages as static mockups or include fake non-functional controls.
- Do not store image binaries directly in SQLite.
- Preserve existing working code and never silently drop features.

---

## 1. Architecture Plan

The application is organized into four strictly separated layers:

1. **Pure Document Layer (`src/document/`)**
   - Defines canonical page coordinates (fixed logical canvas size: `1080 × 1520` portrait diary page scaled responsively to the device viewport), element models (`text`, `photo`, `sticker`, `sticky_note`), paper backgrounds, and page templates.
   - Zero imports from Skia, Gesture Handler, Reanimated, or SQLite.

2. **Editor State Layer (`src/store/`)**
   - **Zustand** manages the active editing session: current `PageDocument`, selected element ID, active bottom tool sheet (`none`, `text`, `stickers`, `paper`, `templates`, `layers`), undo/redo snapshot history, dirty flag, and autosave status.
   - Active drag/pinch/rotate transforms run on the UI thread via Reanimated shared values and commit to Zustand once when the gesture ends (`runOnJS`).

3. **Rendering & Interaction Layer (`src/canvas/` & `src/editor/`)**
   - **Skia Canvas (`PageSkiaRenderer`)**: Purely renders a `PageDocument` (paper background, subtle grain/grid/ruled lines, soft drop shadows, cropped/framed photos, stickers, sticky notes, and multi-font styled text).
   - **Gesture & Selection Overlay**: Transparent overlay above the Skia canvas handling tap selection, two-finger pinch/rotate, drag, corner resize handles, and double-tap text editing—keeping selection UI completely separate from the rendered canvas scene.
   - **PNG Export Pipeline**: Reuses the same Skia scene graph inside an offscreen Skia surface (`Skia.Surface.MakeOffscreen`), encodes to PNG bytes, writes via `expo-file-system`, and saves/shares via `expo-media-library` / `expo-sharing`.

4. **Persistence & Asset Layer (`src/storage/`)**
   - **SQLite (`expo-sqlite`)**: Stores `journals` metadata, `pages` metadata, serialized `PageDocument` JSON, and an uncommitted `draft_json` column for crash recovery.
   - **FileSystem (`expo-file-system`)**: Stores imported photos under `documentDirectory/journal-assets/<journalId>/<assetId>.jpg` and cached page thumbnails. SQLite stores only relative asset paths/URIs.
   - **Autosave & Recovery**: Debounced autosave (~800ms after edits) persists a recovery draft and commits to the main page record on explicit save, app backgrounding (`AppState`), or navigation exit.

5. **Navigation & Screens (`src/app/`)**
   - **Expo Router** stack with minimal interface chrome:
     - `/` — **Journal Library**: Warm shelf grid of rounded tactile journal covers, `+ New Journal`, and cover customization.
     - `/journal/[journalId]` — **Journal Overview / Page Browser**: Tactile page grid/book view with smooth transitions, template-based page creation, reorder, and delete.
     - `/editor/[pageId]` — **Freeform Page Editor**: Full-bleed paper canvas with a floating pill header (back, undo/redo, save status, export) and compact bottom dock (`Text`, `Photo`, `Stickers`, `Notes`, `Paper`, `Templates`).

---

## 2. Proposed Folder Structure

```text
journal/
├── app.json
├── package.json
├── tsconfig.json
├── assets/
│   ├── fonts/                     # Handwritten, serif, rounded & clean journal fonts
│   ├── stickers/                  # Bundled local sticker packs (botanical, cozy, tape, seasonal)
│   └── textures/                  # Subtle paper grain overlays
└── src/
    ├── app/                       # Expo Router routes
    │   ├── _layout.tsx            # Root providers (GestureHandler, SafeArea, DB init, Fonts)
    │   ├── index.tsx              # Journal Library screen
    │   ├── journal/
    │   │   ├── create.tsx         # New/Edit Journal Cover modal
    │   │   └── [journalId].tsx    # Journal pages browser
    │   └── editor/
    │       ├── [pageId].tsx       # Freeform page editor screen
    │       └── crop.tsx           # Focused photo crop modal
    ├── document/                  # Pure document model (rendering-agnostic)
    │   ├── types.ts               # Journal, PageDocument, PageElement union, PaperStyle
    │   ├── constants.ts           # Logical canvas dimensions (1080x1520), font & color palettes
    │   ├── factories.ts           # Create blank/templated pages and default elements
    │   ├── templates.ts           # Starter scrapbook & bullet-journal page templates
    │   └── stickers.ts            # Sticker catalog metadata & categories
    ├── canvas/                    # Skia rendering & export (no Zustand dependency)
    │   ├── PageSkiaRenderer.tsx   # Renders full PageDocument inside Skia <Canvas> or offscreen
    │   ├── PaperLayer.tsx         # Cream/pastel fill, grid/dot/lined patterns, paper grain
    │   ├── ElementRenderer.tsx    # Dispatches photo, sticker, sticky note, text
    │   ├── TextElementSkia.tsx    # Skia Paragraph API multi-font/color/alignment rendering
    │   ├── PhotoElementSkia.tsx   # Image crop rect, polaroid/rounded/taped frame & soft shadow
    │   ├── StickyNoteSkia.tsx     # Pastel note card, tape/pin accent, curled corner & text
    │   ├── useAssetCache.ts       # Preloads Skia images for local file URIs & bundled stickers
    │   └── exportPng.ts           # Offscreen Skia snapshot -> PNG file -> share/save
    ├── editor/                    # Interactive editor UI & gestures
    │   ├── InteractiveCanvas.tsx  # Viewport scaling + RNGH/Reanimated transform overlay
    │   ├── SelectionBox.tsx       # Corner resize, rotate knob, quick delete/layer actions
    │   ├── EditorTopBar.tsx       # Minimal floating back, undo/redo, save status, export
    │   ├── EditorBottomDock.tsx   # Compact scrapbook tool dock
    │   ├── TextEditorModal.tsx    # Keyboard-aware handwritten text, font & color picker
    │   ├── StickerSheet.tsx       # Categorized sticker & washi-tape drawer
    │   ├── PaperSheet.tsx         # Paper color, pattern (blank/grid/dots/lined) & themes
    │   ├── TemplateSheet.tsx      # Apply starter layout templates
    │   └── LayerActionsBar.tsx    # Bring forward, send backward, duplicate, delete
    ├── library/                   # Journal shelf & cover components
    │   ├── JournalCoverCard.tsx   # Rounded tactile cover with spine, badge & page count
    │   ├── CoverCustomizer.tsx    # Cover palette, texture style & title editor
    │   └── PageThumbnailCard.tsx  # Saved page preview card
    ├── store/                     # Zustand state management
    │   ├── useEditorStore.ts      # Active document, selection, history (undo/redo), autosave
    │   └── useLibraryStore.ts     # Journals list & current journal pages cache
    └── storage/                   # SQLite & FileSystem persistence
        ├── db.ts                  # SQLite connection, schema & migrations
        ├── journalRepo.ts         # CRUD for journals
        ├── pageRepo.ts            # CRUD, autosave drafts & crash recovery for pages
        └── assetManager.ts        # Copy picked images to FileSystem, delete orphan assets
```

---

## 3. Core Document Data Model

All spatial coordinates use a fixed logical page coordinate space (`1080 × 1520`) so pages render consistently across device sizes and export cleanly to PNG.

```ts
// src/document/types.ts

export type CoverStyle = 'linen' | 'leather' | 'pastel' | 'kraft';

export interface Journal {
  id: string;
  title: string;
  subtitle?: string;
  coverColor: string;
  coverStyle: CoverStyle;
  accentColor: string;
  defaultPaper: PaperConfig;
  createdAt: number;
  updatedAt: number;
}

export type PaperPattern = 'plain' | 'lined' | 'grid' | 'dots';

export interface PaperConfig {
  backgroundId: string;        // e.g. 'cream-warm', 'blush-pastel', 'midnight-sky'
  backgroundColor: string;     // base hex color
  pattern: PaperPattern;
  patternColor: string;
  textureOpacity: number;      // 0..1 subtle paper grain intensity
  themeAssetId?: string;       // optional scenic/illustrated paper background
}

export interface Transform {
  x: number;                   // center X in logical canvas units (0..1080)
  y: number;                   // center Y in logical canvas units (0..1520)
  width: number;
  height: number;
  rotation: number;            // radians
}

interface BaseElement {
  id: string;
  zIndex: number;
  transform: Transform;
  opacity: number;
  locked?: boolean;
}

export type TextFontId =
  | 'handwriting'              // e.g. Caveat / Patrick Hand
  | 'script'                   // e.g. Dancing Script / Homemade Apple
  | 'serif'                    // e.g. Lora / Playfair Display
  | 'clean';                   // e.g. Nunito / Plus Jakarta Sans

export interface TextElement extends BaseElement {
  type: 'text';
  content: string;
  fontId: TextFontId;
  fontSize: number;
  color: string;
  align: 'left' | 'center' | 'right';
  highlightColor?: string;     // subtle marker highlight behind text
}

export type PhotoFrameStyle = 'clean' | 'rounded' | 'polaroid' | 'taped';

export interface NormalizedCropRect {
  x: number;                   // 0..1 relative to source image width
  y: number;                   // 0..1 relative to source image height
  width: number;               // 0..1
  height: number;              // 0..1
}

export interface PhotoElement extends BaseElement {
  type: 'photo';
  assetUri: string;            // local FileSystem path relative to app document dir
  sourceWidth: number;
  sourceHeight: number;
  crop: NormalizedCropRect;
  frameStyle: PhotoFrameStyle;
  caption?: string;
}

export interface StickerElement extends BaseElement {
  type: 'sticker';
  stickerId: string;           // references bundled sticker catalog
  flipX?: boolean;
}

export type StickyNoteStyle = 'classic' | 'torn' | 'taped';

export interface StickyNoteElement extends BaseElement {
  type: 'sticky_note';
  text: string;
  noteColor: string;
  textColor: string;
  fontId: TextFontId;
  style: StickyNoteStyle;
}

export type PageElement =
  | TextElement
  | PhotoElement
  | StickerElement
  | StickyNoteElement;

export interface PageDocument {
  schemaVersion: 1;
  id: string;
  journalId: string;
  orderIndex: number;
  entryDate: string;           // ISO date string e.g. '2026-12-08'
  title: string;
  paper: PaperConfig;
  elements: PageElement[];
  thumbnailUri?: string;       // cached FileSystem PNG thumbnail
  createdAt: number;
  updatedAt: number;
}
```

### SQLite Schema Summary (`src/storage/db.ts`)

- **`journals`**: `id TEXT PRIMARY KEY, title TEXT, subtitle TEXT, cover_color TEXT, cover_style TEXT, accent_color TEXT, default_paper_json TEXT, created_at INTEGER, updated_at INTEGER`
- **`pages`**: `id TEXT PRIMARY KEY, journal_id TEXT, order_index INTEGER, entry_date TEXT, title TEXT, document_json TEXT, draft_json TEXT, draft_updated_at INTEGER, thumbnail_uri TEXT, created_at INTEGER, updated_at INTEGER`

---

## 4. Implementation Workflow & Milestones

### Milestone 1 — Project Setup, Tooling & Foundation
- Initialize the Expo TypeScript project with Expo Router and install mutually compatible versions of `@shopify/react-native-skia`, `react-native-gesture-handler`, `react-native-reanimated`, `zustand`, `expo-sqlite`, `expo-file-system`, `expo-image-picker`, `expo-sharing`, `expo-media-library`, and `expo-image-manipulator`.
- Configure custom fonts (`expo-font`), `tsconfig.json`, `expo-dev-client` (required for Skia native builds), and folder scaffolding.

### Milestone 2 — Document Model & Local Persistence Layer
- Implement `src/document/` types, paper presets, sticker metadata, and starter templates.
- Implement SQLite schema/migrations, `journalRepo`, `pageRepo` (with draft/recovery support), and `assetManager` using `expo-file-system`.
- Seed an initial welcoming sample journal on first launch using real persisted SQLite/FileSystem records.

### Milestone 3 — Journal Library & Cover Customization
- Build the tactile Journal Library screen (`JournalCoverCard`), Journal creation/customization screen (`CoverCustomizer`), and Journal page browser with smooth transitions and journal/page CRUD.

### Milestone 4 — Skia Canvas Renderer & Paper System
- Build `PageSkiaRenderer`, `PaperLayer` (cream/pastel fills, grid/dots/lined patterns, subtle paper grain), `TextElementSkia` (Skia `Paragraph` for multi-line wrapped handwritten fonts), `PhotoElementSkia` (normalized crop + polaroid/taped/rounded frames + soft shadows), `StickerElement`, and `StickyNoteSkia`.
- Bundle curated local sticker packs and paper themes.

### Milestone 5 — Freeform Gestures, Selection & Editor Tools
- Wire `useEditorStore` (Zustand + undo/redo stack + debounced autosave).
- Build `InteractiveCanvas` with RNGH + Reanimated pan/pinch/rotate, `SelectionBox` handles (resize, rotate, layer order, duplicate, delete), `TextEditorModal`, `StickerSheet`, `PaperSheet`, and `TemplateSheet`.
- Integrate `expo-image-picker` + dedicated `crop.tsx` flow copying cropped/imported photos to `expo-file-system`.

### Milestone 6 — Crash Recovery, Thumbnails & PNG Export
- Finalize debounced autosave, `AppState` background flush, and recovery restore for uncommitted `draft_json`.
- Implement offscreen Skia PNG export (`exportPng.ts`) for both page thumbnails and high-resolution user export (Save to Gallery / Share).
- Verify all interactive controls, persistence flows, and native builds end to end.

---

## 5. Technical Risks & Mitigations

1. **Expo Go vs. Native Dev Build for React Native Skia**
   - *Risk:* `@shopify/react-native-skia` requires native code outside standard Expo Go.
   - *Mitigation:* Lock SDK-compatible package versions via `npx expo install` and configure `expo-dev-client` early in Milestone 1.

2. **Skia Multi-Font Text Layout & Inline Editing Sync**
   - *Risk:* Skia renders text via `Skia.Paragraph`, which has no native OS text cursor/keyboard input; mismatches with native `TextInput` cause layout jumps.
   - *Mitigation:* Load the exact same `.ttf`/`.otf` files into both `expo-font` and Skia's `SkTypefaceFontProvider`, edit in a warm keyboard-aware modal/overlay, and render with explicit logical width and line-height metrics.

3. **Photo Memory Usage & Android Bitmap Limits**
   - *Risk:* High-resolution camera images (12–48MP) can trigger OOM errors during Skia decoding or offscreen export.
   - *Mitigation:* Downscale imported photos (e.g., max `2048px` longest edge) in `assetManager.ts` upon import before saving to `expo-file-system`, and scope the Skia image cache to the active page.

4. **Offscreen PNG Export Parity & Asset Readiness**
   - *Risk:* Offscreen `Skia.Surface.MakeOffscreen` snapshots can drop images or fonts if assets are not loaded synchronously before draw.
   - *Mitigation:* Pre-resolve and await all `SkImage` assets and `SkTypeface` fonts in `exportPng.ts` prior to invoking the shared `renderPageToCanvas()` routine.

5. **Gesture Handler vs. Reanimated Thread Synchronization**
   - *Risk:* Updating Zustand on every gesture frame causes JS bridge stutter.
   - *Mitigation:* Update Reanimated `SharedValue`s on the UI thread during active gestures and commit final transforms to Zustand once on gesture end.
 