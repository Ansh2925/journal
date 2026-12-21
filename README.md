# Everpage (Journal)

A local-first, real-time collaborative digital diary and scrapbooking mobile application built with **React Native**, **Expo**, **TypeScript**, **React Native Skia**, **SQLite**, and **Supabase**.

Designed to feel like a physical keepsake diary—featuring a 3D animated hardcover book login experience, tactile journal covers, cream and patterned paper textures, handwritten typography, polaroid/taped photographs, quantized transparent stickers, sticky notes, pressure-sensitive freehand drawing, PNG export, and multi-user live collaboration.

---

## Key Features

- **3D Hardcover Authentication**: Animated physical diary entry (`BlankIntro` → `Journal3D` slide-in → cover opening → inner-page `LoginForm` / `SignupForm`), supporting Email/Password and Google OAuth 2.0 PKCE (`everpage://auth/callback`) with local SQLite credential fallback.
- **Journal Library & Cover Customization**: Warm off-white shelf dashboard (`src/app/index.tsx`) with dynamic ownership/collaborator filter pills (`All` + friend names), folded-corner `NewJournalCard`, role-aware `JournalActionSheet`, owner/editor/viewer permissions, and `48` bundled cover artworks (`assets/covers/`, `5:7` gallery) alongside solid `COVER_PRESETS` and custom covers (`coverType`: `preset` / `palette` / `custom`) synced across SQLite and Supabase.
- **Freeform Skia Canvas (`1080 × 1520` Logical Space)**: Resolution-independent page coordinate model scaled responsively to any viewport with soft paper grain, lined/grid/dotted patterns, polaroid/taped/rounded photo frames, sticky notes, decorative accents, stickers, text boxes, and freehand ink strokes.
- **Touch & Handle Manipulation**: UI-thread drag, two-finger pinch-to-resize and rotate, floating transformation boundary handles (Top-Left Delete, Top-Right Lock/Unlock, Bottom-Right Resize & Rotate), layer cycling, drag-to-reorder `LayerPanel`, and multi-step Undo/Redo history.
- **Dynamic Text Boxes & Keyboard-Aware Toolbar**: Explicit three-state text interaction (`unselected` → `selected` → `editing`) with upper-left exit-editing button, top-center move handle while editing, auto-wrapping `fitTextToBox` layout, font families (`handwriting`, `script`, `serif`, `clean`), alignment, bold/italic/underline/strikethrough, highlight color, line/paragraph spacing, and a flex-docked formatting bar powered by `useKeyboardInset` that tracks actual keyboard overlap cleanly on Android edge-to-edge, gesture navigation, and iOS.
- **Freehand Drawing & Eraser Engine**: Six instruments (`ballpoint`, `pencil`, `fountain`, `brush`, `highlighter`, `marker`) with pressure-sensitive stroke smoothing, 5 stroke thicknesses, preset + custom color picker, point/stroke eraser modes, zoom-out inspection, and live collaborative stroke broadcasting.
- **Optimized Sticker Library**: `114` transparent RGBA sticker assets (`512 × 512`, `2.09 MB` total) paired with `128 × 128` thumbnails (`0.38 MB` total) rendered via `expo-image` (`cachePolicy="memory-disk"`, `decodeFormat="argb"`, `recyclingKey`).
- **Cache-First Performance & Cloud Sync**:
  - Instant SQLite page opening (`useEditorStore.openPage`) with background timestamp-checked Supabase refresh.
  - Local-first photo resolution (`Paths.document/journal-assets/...`) with singleflight Supabase Storage (`journal-images`) auto-hydration.
  - Bounded parallel (`5` workers), incremental frame-batched Skia image decoding with automatic downsampling (`MAX_DISPLAY_IMAGE_EDGE = 1600`) and background preloading for adjacent/frequent pages.
  - Serialized element sync queue + per-element dirty/deleted tracking (`pendingElementIds`, `deletedElementIds`) so fast edits never snap back and collaborator `INSERT`/`DELETE` events are preserved.
- **Page Export & Settings**: Offscreen PNG rendering/sharing (`expo-sharing`, `expo-media-library`), profile management with local/cloud avatar sync, appearance preferences, and clean session sign-out.

---

## Technology Stack

| Layer | Technology |
| :--- | :--- |
| **App Framework** | React Native (`0.88.1`), Expo (`~58.1.1`), TypeScript (`~6.0.3`), Expo Router (`~58.0.34`) |
| **Canvas & Image Pipeline** | `@shopify/react-native-skia` (`2.14.0`), `expo-image` (`~58.0.19`), `expo-image-picker`, `expo-image-manipulator` |
| **Gestures & Animations** | `react-native-gesture-handler` (`~3.3.0`), `react-native-reanimated` (`4.7.1`) |
| **State Management** | Zustand (`^5.1.0`) — `useAuthStore`, `useLibraryStore`, `useEditorStore` |
| **Local Persistence** | `expo-sqlite` (`~58.0.18`), `expo-file-system` (`~58.0.16`) |
| **Backend & Auth** | `@supabase/supabase-js` (`^2.120.0`), Postgres + RLS, Supabase Storage, Realtime, `expo-web-browser`, `expo-linking` |
| **Export & Device** | `expo-sharing`, `expo-media-library`, `expo-font` |

---

## Application Flow

### 1. Screen & Navigation Flow

```mermaid
flowchart TD
    Root["app/_layout.tsx (AuthContext + SQLite + Fonts)"] --> Gate{"Session Authenticated?"}
    Gate -- "No" --> Auth["/auth (3D Diary Login / Signup / Forgot Password)"]
    Auth -- "Google OAuth PKCE" --> Callback["/auth/callback (everpage://auth/callback)"]
    Callback --> Gate
    Auth -- "Email / Local Auth Success" --> Home

    Gate -- "Yes" --> Home["/ (Journal Library Dashboard)"]
    Home --> NewOrEditJournal["/journal/create (Cover, Theme & Settings)"]
    Home --> Viewer["/journal/[journalId] (Page Carousel & Preloader)"]
    Home --> Settings["/settings (Profile, Account, Preferences, Logout)"]

    Viewer --> Assets["/assets (Stickers & Imported Photo Library)"]
    Viewer --> Editor["/editor/[pageId] (Skia Freeform Editor)"]
    Editor --> Assets
```

### 2. Data, Persistence & Rendering Architecture

The codebase separates **document definitions**, **editor/library state**, **local persistence**, **Skia canvas rendering**, and **Supabase cloud services** so UI components stay decoupled from backend and canvas internals:

```mermaid
flowchart LR
    Doc["src/document/* (Pure Model: 1080x1520 Types, Factories, TextLayout, Layers, Stickers)"]
    Store["src/store/* (Zustand: useEditorStore, useLibraryStore, useAuthStore)"]
    Canvas["src/canvas/* & src/editor/* (SkiaPageCanvas, InteractiveCanvas, SelectionOverlay, StickerBrowser)"]
    Local["src/storage/* (SQLite journal_app.db + expo-file-system journal-assets/)"]
    Remote["src/services/* & src/hooks/* (Supabase Auth, Postgres CRUD, Storage, Realtime)"]

    Doc --> Store
    Doc --> Canvas
    Store <--> Canvas
    Store <--> Local
    Store <--> Remote
    Canvas -->|"Missing local image"| Remote
    Remote -->|"Hydrate to FileSystem + SQLite"| Local
```

---

## Core Logics & Pipelines

### 1. Cache-First Page Opening (`useEditorStore.openPage`)

Opening an editor page avoids blocking the canvas on network requests:
1. `getPageById(pageId)` reads SQLite immediately (including any crash-recoverable `draft_json` where `draft_updated_at > updated_at`).
2. If cached data exists, `activePage` and `isLoading: false` are committed at once so `InteractiveCanvas` and `useSkiaImageMap` begin rendering/decoding immediately.
3. If Supabase is configured and there is no uncommitted local draft (`!hasRecoverableDraft`), `syncPageFromRemote` fetches `fetchPageByIdRemote(pageId)` asynchronously in the background.
4. `dbRowToPage` computes `updatedAt = max(page.updated_at, elementRows[].updated_at)`. Only when `remotePage.updatedAt > cachedPage.updatedAt` and the user has not started editing (`!isDirty && !hasRecoveredDraft`) is the newer remote state saved to SQLite and patched onto `activePage`. An `openRequestSeq` guard ignores stale responses if the user switches or closes pages mid-flight.

### 2. Local-First Photo Hydration & Parallel Skia Decoding

```mermaid
sequenceDiagram
    participant UI as "SkiaPageCanvas / SkiaPagePreview"
    participant Hook as "useSkiaImageMap"
    participant Hydrate as "assetHydrationService"
    participant Disk as "SQLite + FileSystem"
    participant Cloud as "Supabase Storage (journal-images)"

    UI->>Hook: Request textures for activePage objects
    Hook->>Hook: Check LRU skiaImageCache (max 120, max edge 1600px)
    par Concurrent Worker Pool (max 5 workers)
        Hook->>Disk: Stickers & on-disk photos decoded first
        Disk-->>Hook: SkImage -> downsample >1600px -> micro-batch commit
    and Remote Photos (missing from store or FileSystem)
        Hook->>Hydrate: resolveOrHydratePhotoAsset(journalId, assetId, storagePath)
        Note over Hydrate: Deduplicated via inFlightDownloads Map
        Hydrate->>Cloud: getSignedStorageUrl("journal-images", storagePath)
        Cloud-->>Hydrate: Signed URL
        Hydrate->>Disk: File.downloadFileAsync -> upsertLocalAsset -> registerHydratedAsset
        Hydrate-->>Hook: Decoded & downsampled SkImage -> frame commit
    end
```

- **Canonical Storage Paths**: Inserting a photo stores `storagePath` (`<journalId>/<assetId>.<ext>`) inside `PhotoObjectContent` (`src/document/types.ts`) and uploads the matching filename in `useLibraryStore.importPhotoAsset`.
- **Singleflight Hydration (`src/services/assetHydrationService.ts`)**: `inFlightDownloads` (`Map<string, Promise<LocalAsset | null>>`) ensures rapid page switching or simultaneous viewer previews never download the same photo twice.
- **Downsampled Display Cache (`src/canvas/useSkiaImageMap.ts`)**: Images larger than `1600px` on the longest edge are resized via `Skia.Surface.MakeOffscreen` + `drawImageRectOptions(FilterMode.Linear, MipmapMode.Linear)` and the oversized source `SkImage` is disposed before caching.
- **Background Preloading**: `preloadJournalAssets` runs at concurrency `3` from `JournalPageViewerScreen` and `JournalPageEditorScreen`, warming adjacent pages and frequently reused stickers/photos ahead of navigation.

### 3. Sticker Optimization & Picker Pipeline

- All `114` PNGs in `assets/stickers/` are downscaled to `512 × 512` max and quantized (`256`-color RGBA `FASTOCTREE` palette + PNG optimization), cutting total size from `25.62 MB` to `2.09 MB` while retaining smooth alpha transparency.
- Matching `128 × 128` thumbnails live in `assets/sticker-thumbs/` (`0.38 MB` total) and are mapped by `STICKER_THUMBNAIL_MODULES` / `getStickerThumbnailSource` (`src/stickers/stickerModules.ts`).
- `StickerBrowser.tsx` and `LayerPanel.tsx` render thumbnails using `expo-image` with `cachePolicy="memory-disk"`, `decodeFormat="argb"`, `contentFit="contain"`, `recyclingKey`, and `React.memo` tiles while full-res `512px` assets continue backing the Skia canvas and PNG exports.

### 4. Multi-User Real-Time Sync & Snap-Back Prevention

```mermaid
flowchart TD
    Edit["Local Mutation (Drag / Add / Delete / Undo)"] --> Version["Bump pendingVersionById[id] or deletedVersionById[id]"]
    Version --> Debounce["scheduleDraftSync (SQLite draft + serialized queue)"]
    SaveBtn["commitSave / closeEditor"] --> Mutex{"Active Sync Running?"}
    Debounce --> Mutex
    Mutex -- "Wait for previous finish" --> Upload["syncPageElementsRemote (targetElementIds + explicit deletedElementIds)"]
    Upload --> Reconcile{"Version unchanged during upload?"}
    Reconcile -- "Yes" --> Clear["Clear ID from pendingElementIds / deletedElementIds"]
    Reconcile -- "No (edited mid-flight)" --> Keep["Keep ID protected until next sync completes"]

    RT["Realtime Postgres Event (useJournalEditorSync)"] --> Check{"ID in pendingElementIds or deletedElementIds?"}
    Check -- "Yes (self echo or active edit)" --> Drop["Suppress echo (no snap-back)"]
    Check -- "No (collaborator INSERT/UPDATE/DELETE)" --> Apply["applyRemotePagePatch immediately (even when isDirty = true)"]
```

- **Stable Template UUIDs**: `src/document/templates.ts` uses `generateId(...)` (UUID v4) so template stickers/notes keep stable IDs between local state and PostgreSQL `elements`.
- **Serialized Queue**: `draftTimer`, `commitSave`, and `closeEditor` share `runSerializedSync` so background autosaves never race ahead of or overlap an explicit manual save.
- **Explicit Deletion List**: `syncPageElementsRemote` deletes only explicit `deletedElementIds` rather than treating any remote row absent from `page.objects` as deleted—preventing local saves from erasing a collaborator's concurrent insert.

---

## Module Guide

### `src/app/` — Expo Router Screens & Layouts
- `_layout.tsx`: Root wrapper initializing SQLite (`getDatabase`), `AuthProvider`, font loading, `GestureHandlerRootView`, `SafeAreaProvider`, and session-guarded route redirects.
- `index.tsx`: Home **Journal Library** screen with owner/shared category filtering, search, `NewJournalCard`, responsive cover grid, and quick action sheets.
- `auth/` (`_layout.tsx`, `index.tsx`, `callback.tsx`): 3D animated diary authentication entry and OAuth deep-link callback route (`everpage://auth/callback`).
- `journal/create.tsx`: Journal creation and cover/theme/sharing settings modal featuring live `5:7` preview, `CoverGallery` (`48` bundled covers), solid `COVER_PRESETS` toggle, and cover material styles.
- `journal/[journalId].tsx`: Horizontal `FlatList` page carousel using `SkiaPagePreview`, tappable header mini-cover (`JournalCoverArtwork`) linking to cover settings, page creation from templates, deletion, and background `preloadJournalAssets`.
- `editor/[pageId].tsx`: Full-screen visual page editor combining `InteractiveCanvas`, `ContextualObjectBar`, `TextFormattingToolbar`, `DrawingToolbar`, `LayerPanel`, `StickerBrowser`, and PNG export/share controls.
- `assets.tsx`: Tabbed browser for bundled stickers and local imported journal photos.
- `settings.tsx` & `src/settings/`: Profile card & modal editor, journal overview links, preferences, and confirmation-guarded sign out.

### `src/auth/` & `src/contexts/` — Authentication & 3D Entry
- `contexts/AuthContext.tsx` & `store/useAuthStore.ts`: Manages session restoration (`INITIAL_SESSION`, `SIGNED_IN`, `SIGNED_OUT`), Supabase profile syncing, and fallback local auth state.
- `auth/googleAuth.ts`: Supabase-managed Google OAuth PKCE flow via `expo-web-browser` + `expo-linking`.
- `auth/passwordHash.ts`: Local salted PBKDF2-style/SHA hashing helper for offline auth records.
- `auth/components/`: Modular 3D book UI (`BlankIntro`, `Journal3D`, `JournalCover`, `JournalSpine`, `JournalPages`, `JournalShadow`, `AuthenticationExperience`, `AuthenticationPage`, `LoginForm`, `SignupForm`, `ForgotPassword`, `GoogleAuthButton`).

### `src/document/` — Rendering-Agnostic Document Model
- `types.ts`: Canonical interfaces (`Journal` with `coverId` & `coverType`, `JournalPage`, `PageObject` union of `text | photo | sticker | sticky_note | drawing | decorative`, `LocalAsset`, permissions, user preferences).
- `constants.ts` & `covers.ts`: `LOGICAL_PAGE_DIMENSIONS` (`1080 × 1520`), paper backgrounds, ink/sticky note palettes, `COVER_PRESETS`, `JOURNAL_COVER_ASPECT_RATIO` (`5 / 7`), `JOURNAL_COVERS` (`48` bundled cover artworks), and `resolveCoverAsset` / `resolveJournalCoverSource`.
- `factories.ts`: `generateUuid`, `generateId`, and object/page/journal constructors (preserving `PhotoObjectContent.storagePath`).
- `templates.ts`: Pre-built diary/scrapbook page layouts with UUID element IDs.
- `textLayout.ts`: Word-wrapping and auto-fit text measurement (`fitTextToBox`) keeping text readable inside resized bounds.
- `layers.ts`: Predictable z-order normalization (`normalizeLayerOrder`), hit-testing (`findOverlappingObjects`), bring forward/back/front/back, and top-to-bottom drag reordering helpers.
- `stickers.ts` & `decoratives.ts`: Metadata, categories, search helpers, and decorative vector definitions.

### `src/library/` — Shelf Cards, Cover Gallery & Action Sheets
- `JournalCoverArtwork.tsx`: Shared `expo-image` cover surface (`cachePolicy="memory-disk"`, `decodeFormat="rgb"`) resolving bundled presets (`coverId`), custom URIs, or solid palette colors.
- `CoverGallery.tsx`: Responsive multi-column (`2`/`3`/`4`) horizontal cover picker displaying `48` bundled `5:7` covers with book-spine crease styling and selection badges.
- `JournalCoverCard.tsx`, `NewJournalCard.tsx`, `HomeSubViews.tsx`, & `JournalActionSheet.tsx`: Library shelf cards, mini-covers, filter/shared lists, and role-aware management sheets.

### `src/canvas/` — Skia Rendering Engine
- `SkiaPageCanvas.tsx`: Core Skia `<Canvas>` renderer drawing paper fills/patterns, ordered `SkiaObjectNode` children, local live drawing strokes (`liveStrokeSvgPath`), and remote collaborator live strokes.
- `SkiaPagePreview.tsx`: Lightweight thumbnail/preview wrapper used by the page carousel.
- `SkiaObjectNode.tsx`: Renders photos (cropped/framed), stickers (with `flipX`), sticky notes, decorative elements, freehand strokes, and wrapped/decorated text boxes.
- `skiaHelpers.ts`: Shared Skia path, shadow, and background pattern builders.
- `useSkiaImageMap.ts`: Parallel, incremental, downsampled Skia image loader + LRU texture cache + `preloadJournalAssets`.

### `src/editor/` & `src/drawing/` — Interactive Canvas, Tools & Ink
- `InteractiveCanvas.tsx`: Scales `1080 × 1520` logical space to stage bounds, enforces two-stage text box tap interaction (`unselected` → `selected` → `editing`), routes one-finger pan / two-finger pinch-rotate / canvas zoom, and prevents pointer gestures from conflicting with active text input.
- `SelectionOverlay.tsx`: Reanimated-synchronized bounding box with Delete/Lock/Resize+Rotate handles when selected, and an upper-left exit-editing close button plus top-center move handle pill while editing text.
- `InlineTextEditor.tsx` & `TextFormattingToolbar.tsx`: Reanimated-tracked inline `TextInput` overlay paired with a focus-preserving, horizontally scrollable formatting bar positioned directly above the keyboard via `useKeyboardInset`.
- `ContextualObjectBar.tsx` & `LayerPanel.tsx`: Selected-element quick actions (layer order, lock, duplicate, frame style, overlap cycle, rename) and drag-reorderable layer drawer.
- `StickerBrowser.tsx` & `src/stickers/stickerModules.ts`: Category-filtered collections collage & sticker picker backed by `128px` thumbnails and `expo-image`.
- `drawing/tools.ts`, `strokeSmoothing.ts`, `eraserEngine.ts`, `drawingPersistence.ts`, `collaboration.ts` & `editor/drawing/`: Brush configs, Catmull-Rom/pressure path smoothing, stroke/point erasure, batched stroke commits, and live stroke broadcast.

### `src/store/` — Zustand State Stores
- `useAuthStore.ts`: Active session, sign-in/sign-up actions, profile sync.
- `useLibraryStore.ts`: Journals, pages index, local assets cache, photo import + Storage upload, sharing/member management.
- `useEditorStore.ts`: Cache-first `openPage`, undo/redo stacks, per-element `pendingElementIds` / `deletedElementIds` tracking, serialized `runSerializedSync`, draft recovery, `commitSave`, `closeEditor`.

### `src/storage/` — Local Persistence (`expo-sqlite` + `expo-file-system`)
- `db.ts`: SQLite initialization (`WAL` mode, foreign keys) for tables `journals`, `pages`, `local_assets`, `user_profile`, `user_preferences`, `auth_users`, `auth_sessions`, `supabase_kv`.
- `journalRepo.ts`, `pageRepo.ts`, `authRepo.ts`: Typed local CRUD and `draft_json` recovery storage.
- `assetManager.ts`: Stores/deletes binary photos under `Paths.document/journal-assets/<journalId>/`, resolves canonical storage paths, checks disk existence (`hasLocalAssetFile`), and upserts `local_assets` metadata.

### `src/services/`, `src/hooks/`, `src/lib/` — Cloud Sync & Storage
- `lib/supabase.ts` & `types/database.ts`: Typed Supabase client with persistent local session adapter (`supabase_kv`).
- `services/authService.ts`, `journalService.ts`, `pageService.ts`, `mappers.ts`, `retry.ts`: Remote auth, sharing/invites, journal/page/element CRUD, timestamp resolution, and exponential retry helpers.
- `services/storageService.ts` & `services/assetHydrationService.ts`: Signed URL generation, bucket uploads (`journal-images`), and singleflight cache-aside photo hydration.
- `services/realtimeService.ts`, `hooks/useJournalEditorSync.ts`, `hooks/useJournals.ts`, `hooks/useKeyboardInset.ts`: Library-level and page-level Postgres Changes + Broadcast subscriptions with echo filtering, plus window-overlap keyboard inset tracking for Android edge-to-edge and iOS.

---

## Database Schema (Local SQLite & Supabase)

- **SQLite (`src/storage/db.ts`)**: `journals` (including `cover_id`, `cover_type`), `pages` (includes `document_json`, `draft_json`, `draft_updated_at`), `local_assets` (file paths & dimensions only—never image BLOBs), `user_profile`, `user_preferences`, `auth_users`, `auth_sessions`, `supabase_kv`.
- **Supabase PostgreSQL (`supabase/migrations/`)**:
  - `profiles` — User profiles linked to `auth.users`
  - `journals`, `journal_members`, `journal_settings` — Multi-user ownership, cover metadata (`cover_id`, `cover_type` in `'palette' | 'preset' | 'custom'` via `202612180001_add_journal_cover_fields.sql`), roles (`owner`/`editor`/`viewer`), and granular edit/delete permissions enforced by RLS
  - `pages`, `elements`, `element_history` — Persisted page documents, individual canvas rows (`text`, `image`, `sticker`, `sticky_note`, `drawing`, `decorative`), and edit snapshots
  - **Storage Bucket**: Private `journal-images` bucket (`<journalId>/<assetId>.<ext>`) protected by journal membership RLS policies

---

## Setup & Running Locally

### Prerequisites
- Node.js 20+
- Android SDK / emulator or physical Android device (native development build required for React Native Skia)
- Supabase project (optional for pure local mode; required for auth, collaboration, and cloud media sync)

### Environment Variables
Copy `.env.example` to `.env` (and configure OAuth IDs in `.env.local` if using Google Sign-In):

```env
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

### Commands

```bash
# Install dependencies
npm install

# Run on Android (native dev build required for Skia & custom scheme everpage://)
npx expo run:android

# Run on Android in release mode (bundles sticker assets natively without Metro HTTP latency)
npx expo run:android --variant release

# Start Metro bundler
npm start

# Type-check & lint
npx tsc --noEmit
npx expo lint
```
