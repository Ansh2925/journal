# Everpage (Journal)

A local-first, real-time collaborative digital diary and scrapbooking mobile application built with **React Native**, **Expo**, **TypeScript**, **React Native Skia**, **SQLite**, and **Supabase**.

Designed to feel like a physical keepsake diary—featuring a 3D animated hardcover book login experience, tactile journal covers, cream and patterned paper textures, handwritten typography, polaroid/taped photographs, quantized transparent stickers, sticky notes, pressure-sensitive freehand drawing, PNG export, and multi-user live collaboration.

---

## Key Features

- **3D Hardcover Authentication**: Animated physical diary entry (`BlankIntro` → `Journal3D` slide-in → cover opening → inner-page `LoginForm` / `SignupForm`), supporting Email/Password and Google OAuth 2.0 PKCE (`everpage://auth/callback`) with local SQLite credential fallback.
- **Journal Library & Cover Customization**: Warm off-white shelf dashboard (`src/app/index.tsx`) with **All / My Journals / Shared With Me** scope tabs alongside friend-based filter pills, a **Join a Journal** quick-entry card, folded-corner `NewJournalCard` (Personal vs. Shared), `NotificationBell` unread badge, role-aware `JournalActionSheet`, and `48` bundled cover artworks (`assets/covers/`, `5:7` gallery) alongside solid `COVER_PRESETS`, visual paper pattern swatches, and mini-page template thumbnails (`JournalPaperPreviews`) synced across SQLite and Supabase.
- **Shared Journals, Invitations & RBAC Collaboration**:
  - **6-Character CSPRNG Share Codes**: Cryptographically random `A–Z`/`0–9` sharing codes generated and validated in PostgreSQL with collision retries, one-tap copy/share (`ShareCodeCard`), code regeneration that immediately invalidates prior codes, and **Join a Journal** 6-box code entry (`src/app/journal/join.tsx`) that creates an approval-required join request rather than exposing journal contents directly.
  - **Message-Style Invitation Inbox & Activity Feed**: Dedicated `/notifications` inbox (`src/app/notifications.tsx`) presenting owner invitations and join requests (`InvitationMessageCard` with owner avatar, cover preview, personal message, role, and inline **Accept / Decline** actions) executed atomically in PostgreSQL, backed by Realtime-deduplicated notifications (`dedupe_key`).
  - **Role-Based Access Control (Owner / Editor / Viewer)**: Dedicated Sharing Management screen (`src/app/journal/share.tsx`), member role changes, soft member revocation (`status = 'removed'`), and per-editor `can_edit_others` / `can_delete_others` toggles enforced by RLS and live editor/viewer UI restrictions (`View only` mode for viewers, element-creator ownership checks for editors).
  - **Real-Time Element Locking**: Exclusive per-element locking across shared journals (`public.element_locks` + atomic PostgreSQL RPCs + Supabase Realtime) with a 30s TTL / 10s heartbeat renewal, collaborator avatar/username lock badges, `"You are editing"` indicators, debounced warning toasts, drag-race cancellation, and server-side RLS/trigger mutation enforcement.
- **Freeform Skia Canvas (`1080 × 1520` Logical Space)**: Resolution-independent page coordinate model scaled responsively to any viewport with soft paper grain, lined/grid/dotted patterns, polaroid/taped/rounded photo frames, sticky notes, decorative accents, stickers, text boxes, and freehand ink strokes.
- **Touch & Handle Manipulation**: UI-thread drag, two-finger pinch-to-resize and rotate, floating transformation boundary handles (Top-Left Delete, Top-Right Lock/Unlock, Bottom-Right Resize & Rotate), layer cycling, drag-to-reorder `LayerPanel`, and multi-step Undo/Redo history.
- **Dynamic Text Boxes, Expanded Font Library & Keyboard-Aware Toolbar**: Explicit three-state text interaction (`unselected` → `selected` → `editing`) with top-center move handle while editing, auto-wrapping `fitTextToBox` layout, `26` font presets (`4` built-in system presets + `22` locally bundled Google Fonts across `65` static `.ttf` files in `assets/fonts/` covering Serif, Script, Sans, and Typewriter categories), central `expo-font` + Skia `TypefaceFontProvider` loading (`src/fonts/fontRegistry.ts`), an enhanced font picker with live typography previews, category filters, font search, and `Default` reset, plus alignment, bold/italic/underline/strikethrough, highlight color, line/paragraph spacing, and a flex-docked formatting bar powered by `useKeyboardInset`.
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
    Home --> NewOrEditJournal["/journal/create (Personal or Shared, Cover & Paper Previews)"]
    Home --> JoinJournal["/journal/join (6-Char Share Code Entry)"]
    Home --> Notifications["/notifications (Invitations Inbox & Activity)"]
    Home --> Viewer["/journal/[journalId] (Page Carousel & Role Badge)"]
    Home --> Settings["/settings (Profile, Account, Preferences, Logout)"]

    Viewer --> ShareMgmt["/journal/share (Share Code, Invites, Members & Permissions)"]
    Home --> ShareMgmt
    Viewer --> Assets["/assets (Stickers & Imported Photo Library)"]
    Viewer --> Editor["/editor/[pageId] (Skia Freeform Editor / View-Only Mode)"]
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

### 5. Shared Journal, Invitation & RBAC Pipeline

```mermaid
flowchart LR
    Owner["Owner (Enables Sharing / Sends Invite)"] -->|"CSPRNG share_code or email invite"| InvTable["journal_invitations (pending)"]
    Requester["Friend (/journal/join 6-Char Code)"] -->|"request_join_journal_by_code"| InvTable
    InvTable -->|"Realtime + notifications (dedupe_key)"| Inbox["/notifications & /journal/share"]
    Inbox -->|"respond_to_journal_invitation (FOR UPDATE)"| Decision{"Accept / Approve?"}
    Decision -- "Yes (Atomic Tx)" --> Member["journal_members (active, role, can_edit/delete_others)"]
    Decision -- "No" --> Declined["status = declined (No access granted)"]
    Member -->|"RLS private.* helpers + Editor checks"| EditorUI["Owner / Editor / View-Only Editor"]
```

- **Secure Share Codes**: `private.generate_share_code()` uses `gen_random_bytes(16)` with `< 252` rejection sampling over `ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789` and database uniqueness constraints (`private` journals force `share_code = NULL`).
- **No Code-Only Bypass**: Submitting a valid 6-character code creates a `pending` `join_request` and notifies the owner; journal pages and storage objects remain inaccessible until the owner approves the request.
- **Individual Member Permission Precedence**: `private.can_modify_element_row` and `private.can_delete_element_row` evaluate `journal_members.can_edit_others` / `can_delete_others` directly for active editors (with `journal_settings` acting only as defaults for newly accepted members), while `trg_protect_journal_owner_membership` prevents demoting or removing the journal owner.

---

### 6. Real-Time Element Locking Lifecycle

```mermaid
sequenceDiagram
    participant UserA as "Collaborator A"
    participant HookA as "useElementLocks (A)"
    participant DB as "Supabase RPC + element_locks + RLS"
    participant RT as "Supabase Realtime"
    participant HookB as "useElementLocks (B)"

    UserA->>HookA: Tap / drag / create / edit element
    HookA->>DB: acquire_element_lock(journalId, elementId)
    DB-->>HookA: success: true (30s TTL)
    DB-->>RT: INSERT / UPDATE element_locks
    RT-->>HookB: Update elementLocks[elementId] (locked badge + block selection)
    loop Every 10s while selected
        HookA->>DB: renew_element_lock(journalId, elementId)
    end
    UserA->>HookA: Deselect / exit / leave journal
    HookA->>DB: release_element_lock / release_my_journal_element_locks
    DB-->>RT: DELETE element_locks (REPLICA IDENTITY FULL)
    RT-->>HookB: Remove lock badge (selectable again)
```

- **Atomic Server Acquisition**: `acquire_element_lock` uses `INSERT ... ON CONFLICT ON CONSTRAINT element_locks_element_id_key DO UPDATE` to guarantee only one collaborator wins concurrent selection/drag attempts; losing clients cancel active drags (`cancelDragSignal`) and show a debounced warning toast (`ElementLockToast`) with the owner's name and avatar.
- **Heartbeat & Expiration Fallback**: Active locks renew every `10s` (`30s` TTL). If a collaborator disconnects or loses their lock, `onLockLost` disables editing, clears selection, and invokes `discardPendingElementSync` while `trg_elements_enforce_lock` rejects any unauthorized or expired server mutations.
- **Real-Time Deletion Synchronization**: `public.elements` uses `REPLICA IDENTITY FULL` and `trg_elements_touch_page_updated_at` (`202612270001_elements_realtime_delete_sync.sql`) so PostgreSQL `DELETE` events include `page_id` for Realtime filters and advance `pages.updated_at` monotonically (preventing SQLite cache resurrection on reopen). Element deletion (`deleteElementAndSync`) deletes directly against `(id, page_id)` while holding the lock—letting `ON DELETE CASCADE` clear `element_locks` atomically and rolling back on failure—and `applyRemoteElementDelete` / `reconcilePageWithRemote` strip deleted IDs from active selection, Undo/Redo history, and SQLite across live events, foreground resume, and Realtime reconnects.

---

## Module Guide

### `src/app/` — Expo Router Screens & Layouts
- `_layout.tsx`: Root wrapper initializing SQLite (`getDatabase`), `AuthProvider`, centralized boot-gated font loading (`useAppFonts`), `GestureHandlerRootView`, `SafeAreaProvider`, and session-guarded route redirects.
- `index.tsx`: Home **Journal Library** screen with **All / My Journals / Shared With Me** scope tabs, friend category pills, search, `NotificationBell`, `JoinJournalCard`, Personal/Shared/Join quick modal, `NewJournalCard`, Realtime library sync, and responsive cover grid.
- `auth/` (`_layout.tsx`, `index.tsx`, `callback.tsx`): 3D animated diary authentication entry and OAuth deep-link callback route (`everpage://auth/callback`).
- `journal/create.tsx`: Journal creation and cover/theme/sharing settings modal featuring Personal vs. Shared toggle (with post-create `ShareCodeCard` confirmation modal), live `5:7` preview, `CoverGallery` (`48` bundled covers), solid `COVER_PRESETS` toggle, and visual paper/template thumbnails (`JournalPaperPreviews`).
- `journal/join.tsx`: **Join a Journal** screen with 6 auto-advancing uppercase `A–Z`/`0–9` boxes, paste & backspace support, optional message to owner, and approval-pending feedback.
- `journal/share.tsx`: Dedicated **Sharing & Members** management screen (enable/disable toggle, `ShareCodeCard` with copy/share & regenerate, user email lookup & invitation form, pending join requests/invitations, `MemberList`, and `journal_settings` defaults).
- `notifications.tsx`: **Inbox & Activity** screen rendering owner invitations and join requests via `InvitationMessageCard` with inline Accept/Decline actions alongside read/unread activity notifications.
- `journal/[journalId].tsx`: Horizontal `FlatList` page carousel using `SkiaPagePreview`, role badge (`SharedJournalBadge`), sharing shortcut, viewer read-only adaptation (`View Page` with hidden create/delete controls), and background `preloadJournalAssets`.
- `editor/[pageId].tsx`: Full-screen visual page editor combining `InteractiveCanvas`, `ContextualObjectBar`, `TextFormattingToolbar`, `DrawingToolbar`, `LayerPanel`, `StickerBrowser`, `ElementLockToast`, real-time per-element locking (`useElementLocks`), and role-aware RBAC (`View only` read-only mode, element `creatorId` permission enforcement, and live Realtime membership revocation handling).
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

### `src/collaboration/` — Shared Journal, Invitation & Notification UI
- `JoinJournalCard.tsx` & `ShareCodeCard.tsx`: Home entry card for code joining and 6-character share-code display with Web clipboard / native Share sheet and regeneration confirmation.
- `InvitationMessageCard.tsx` & `InvitationActions.tsx`: Message-style invitation and join-request cards displaying sender avatar, journal cover preview, personal message, role selector (for join requests), and double-submit-guarded Accept/Decline buttons.
- `MemberList.tsx`, `MemberRoleSelector.tsx`, `SharedJournalBadge.tsx`, & `NotificationBell.tsx`: Member role/permission management list (`canEditOthers` / `canDeleteOthers` toggles & removal confirmation), subtle role/shared pills, and unread notification bell badge.

### `src/library/` — Shelf Cards, Cover Gallery, Paper Previews & Action Sheets
- `JournalCoverArtwork.tsx`: Shared `expo-image` cover surface (`cachePolicy="memory-disk"`, `decodeFormat="rgb"`) resolving bundled presets (`coverId`), custom URIs, or solid palette colors.
- `CoverGallery.tsx`: Responsive multi-column (`2`/`3`/`4`) horizontal cover picker displaying `48` bundled `5:7` covers with book-spine crease styling and selection badges.
- `JournalPaperPreviews.tsx`: Visual `PaperPatternThumbnail` swatches (Warm Cream, Soft Grid, Bullet Dots) and miniature `PageTemplateThumbnail` previews (Blank Page, Daily Diary, Scrapbook Grid, Starry Night) for `journal/create.tsx`.
- `JournalCoverCard.tsx`, `NewJournalCard.tsx`, `HomeSubViews.tsx`, `journalFilters.ts`, & `JournalActionSheet.tsx`: Library shelf cards (with owner/collaborator/updated captions), scope/friend filtering, shared lists, and role-aware management sheets.

### `src/fonts/` — Bundled Typography & Central Font Loader
- `fontRegistry.ts`: Single source of truth for all `26` `TextFontId` entries (`4` built-in system presets + `22` locally bundled Google Fonts across `65` `.ttf` files in `assets/fonts/`), category metadata (`FONT_CATEGORY_OPTIONS`), supported weight/italic capabilities, and singleton `ensureAppFontsLoaded` / `useAppFonts` registration for both `expo-font` and Skia `SkTypefaceFontProvider`.

### `src/canvas/` — Skia Rendering Engine
- `SkiaPageCanvas.tsx`: Core Skia `<Canvas>` renderer drawing paper fills/patterns, ordered `SkiaObjectNode` children, local live drawing strokes (`liveStrokeSvgPath`), and remote collaborator live strokes, gated on `useAppFonts()` readiness.
- `SkiaPagePreview.tsx`: Lightweight thumbnail/preview wrapper used by the page carousel.
- `SkiaObjectNode.tsx`: Renders photos (cropped/framed), stickers (with `flipX`), sticky notes, decorative elements, freehand strokes, and wrapped/decorated text boxes.
- `skiaHelpers.ts`: Shared Skia path, shadow, background pattern, and `SkTypefaceFontProvider`-backed paragraph builders (`buildSkiaParagraph`).
- `useSkiaImageMap.ts`: Parallel, incremental, downsampled Skia image loader + LRU texture cache + `preloadJournalAssets`.

### `src/editor/` & `src/drawing/` — Interactive Canvas, Tools & Ink
- `InteractiveCanvas.tsx`: Scales `1080 × 1520` logical space to stage bounds, enforces two-stage text box tap interaction (`unselected` → `selected` → `editing`), `readOnly` / RBAC / collaborator-lock checks (including drag-race cancellation and `ElementLockIndicators`), routes one-finger pan / two-finger pinch-rotate / canvas zoom, and prevents pointer gestures from conflicting with active text input.
- `ElementLockOverlays.tsx`: Renders collaborator lock borders/avatar pills (`ElementLockIndicators`), `"You are editing"` badges, and non-blocking `ElementLockToast` warnings.
- `SelectionOverlay.tsx`: Reanimated-synchronized bounding box with Delete/Lock/Resize+Rotate handles when selected, and an upper-left exit-editing close button plus top-center move handle pill while editing text.
- `InlineTextEditor.tsx` & `TextFormattingToolbar.tsx`: Reanimated-tracked inline `TextInput` overlay paired with a focus-preserving, horizontally scrollable formatting bar featuring live font previews, category filtering, font search, and `Default` reset, positioned directly above the keyboard via `useKeyboardInset`.
- `ContextualObjectBar.tsx` & `LayerPanel.tsx`: Selected-element quick actions (layer order, lock, duplicate, frame style, overlap cycle, rename) and drag-reorderable layer drawer with collaborator lock badges and interaction guards.
- `StickerBrowser.tsx` & `src/stickers/stickerModules.ts`: Category-filtered collections collage & sticker picker backed by `128px` thumbnails and `expo-image`.
- `drawing/tools.ts`, `strokeSmoothing.ts`, `eraserEngine.ts`, `drawingPersistence.ts`, `collaboration.ts` & `editor/drawing/`: Brush configs, Catmull-Rom/pressure path smoothing, stroke/point erasure, batched stroke commits, and live stroke broadcast.

### `src/store/` — Zustand State Stores
- `useAuthStore.ts`: Active session, sign-in/sign-up actions, profile sync.
- `useLibraryStore.ts`: Journals, pages index, local assets cache, photo import + Storage upload, sharing/member management.
- `useEditorStore.ts`: Cache-first `openPage`, undo/redo stacks, per-element `pendingElementIds` / `deletedElementIds` tracking, immediate transactional deletion (`deleteElementAndSync` with rollback), remote delete/reconnect reconciliation (`applyRemoteElementDelete`, `reconcilePageWithRemote`), serialized `runSerializedSync`, draft recovery, `commitSave`, `closeEditor`.

### `src/storage/` — Local Persistence (`expo-sqlite` + `expo-file-system`)
- `db.ts`: SQLite initialization (`WAL` mode, foreign keys) for tables `journals`, `pages`, `local_assets`, `user_profile`, `user_preferences`, `auth_users`, `auth_sessions`, `supabase_kv`.
- `journalRepo.ts`, `pageRepo.ts`, `authRepo.ts`: Typed local CRUD and `draft_json` recovery storage.
- `assetManager.ts`: Stores/deletes binary photos under `Paths.document/journal-assets/<journalId>/`, resolves canonical storage paths, checks disk existence (`hasLocalAssetFile`), and upserts `local_assets` metadata.

### `src/services/`, `src/hooks/`, `src/lib/` — Cloud Sync & Storage
- `lib/supabase.ts` & `types/database.ts`: Typed Supabase client with persistent local session adapter (`supabase_kv`).
- `services/authService.ts`, `journalService.ts`, `journalSharingService.ts`, `journalInvitationService.ts`, `journalMembershipService.ts`, `notificationService.ts`, `elementLockService.ts`, `pageService.ts`, `mappers.ts`, `retry.ts`: Remote auth, sharing code management, invitations/join requests, member RBAC management, notifications, exclusive element lock RPCs & Realtime subscriptions, journal/page/element CRUD, timestamp resolution, and retry helpers.
- `services/storageService.ts` & `services/assetHydrationService.ts`: Signed URL generation, bucket uploads (`journal-images`), and singleflight cache-aside photo hydration.
- `services/realtimeService.ts`, `hooks/useElementLocks.ts`, `hooks/useJournalEditorSync.ts`, `hooks/useJournalSharing.ts`, `hooks/useJournalInvitations.ts`, `hooks/useJournalMembership.ts`, `hooks/useJournalNotifications.ts`, `hooks/useJournals.ts`, `hooks/useKeyboardInset.ts`: Library-level, collaboration-level, lock-level, and page-level Postgres Changes + Broadcast subscriptions with echo filtering, heartbeat lock renewal, and `AppState` resume refresh, plus window-overlap keyboard inset tracking (`barInsets.bottom`-compensated) for Android edge-to-edge and iOS.

---

## Database Schema (Local SQLite & Supabase)

- **SQLite (`src/storage/db.ts`)**: `journals` (including `cover_id`, `cover_type`), `pages` (includes `document_json`, `draft_json`, `draft_updated_at`), `local_assets` (file paths & dimensions only—never image BLOBs), `user_profile`, `user_preferences`, `auth_users`, `auth_sessions`, `supabase_kv`.
- **Supabase PostgreSQL (`supabase/migrations/`)**:
  - `profiles` — User profiles linked to `auth.users`
  - `journals`, `journal_members`, `journal_settings` — Multi-user ownership, cover metadata (`cover_id`, `cover_type` in `'palette' | 'preset' | 'custom'` via `202612180001_add_journal_cover_fields.sql`), unique 6-character CSPRNG `share_code` (`^[A-Z0-9]{6}$`, NULL when `private`), membership `status` (`'active' | 'removed'`), roles (`owner`/`editor`/`viewer`), owner-protection triggers, and individual `can_edit_others`/`can_delete_others` permissions enforced by RLS (`202612240001_shared_journal_collaboration.sql`)
  - `journal_invitations`, `notifications` — Pending/accepted/declined/cancelled/expired invitations & code-based join requests, deduplicated (`dedupe_key`) activity notifications, `13` authenticated `SECURITY DEFINER` RPCs, and Realtime publication (`202612240001_shared_journal_collaboration.sql`, `202612240002_collaboration_indexes_and_legacy_rpc.sql`)
  - `pages`, `elements`, `element_history`, `element_locks` — Persisted page documents, individual canvas rows (`text`, `image`, `sticker`, `sticky_note`, `drawing`, `decorative`) with `REPLICA IDENTITY FULL` & `trg_elements_touch_page_updated_at` (`202612270001_elements_realtime_delete_sync.sql`), edit snapshots, and exclusive real-time element locks (`UNIQUE(element_id)`, `REPLICA IDENTITY FULL`, 30s TTL, member-only SELECT RLS, `trg_elements_enforce_lock` mutation guard, and `5` atomic lock RPCs in `202612260001_element_locks.sql` & `202612260002_fix_acquire_element_lock_conflict.sql`)
  - **Storage Buckets**: Private `journal-images` (`<journalId>/<assetId>.<ext>`), `journal-covers`, and `user-avatars` protected by active-membership and invitation-participant RLS policies

---

## Android Release Size Optimization (`310.02 MB` → `53.59 MB`)

The Android release APK (`android/app/build/outputs/apk/release/app-release.apk`) was reduced by **256.43 MB (-82.7%)**—from **310.02 MB** (~371 MB installed) down to **53.59 MB**—without removing visual features:

| Optimization | Before | After | Change |
| :--- | ---: | ---: | --- |
| **Cover Artworks (`assets/covers/*.jpg`)** — 48 covers resized (`≤ 750 × 1050 px`, JPEG quality `82`) | `149.22 MB` | **`4.51 MB`** | **-144.71 MB** |
| **Native ABIs (`android/gradle.properties`)** — Target `arm64-v8a` instead of all 4 ABIs (`x86`, `x86_64`, `armeabi-v7a`, `arm64-v8a`), plus `expo.gif.enabled=false` / `expo.webp.enabled=false` & removed unused native Expo modules | `142.66 MB` (`29` libs × 4 ABIs) | **`36.78 MB`** (`26` libs, `arm64-v8a`) | **-105.88 MB** |
| **Icon Fonts (`metro.config.js` + `package.json`)** — Strip `17` unused `@expo/vector-icons` fonts & `expo-symbols` (`@expo-google-fonts/material-symbols`), keeping `Ionicons.ttf` & `Feather.ttf` | `4.82 MB` (`20` `.ttf`s) | **`0.42 MB`** (`2` `.ttf`s) | **-4.40 MB** |
| **R8 + Resource Shrinking & Unused Modules** — Enable `android.enableShrinkResourcesInReleaseBuilds=true`; remove unused `@expo/ui`, `expo-glass-effect`, `expo-symbols` | `9.94 MB` DEX / `1.66 MB` ARSC | **`5.98 MB`** DEX / **`0.80 MB`** ARSC | **-4.82 MB** |
| **Total Release APK (`app-release.apk`)** | **`310.02 MB`** | **`53.59 MB`** | **-256.43 MB** |

*(For Play Store releases or 32-bit device support, override ABIs cleanly via `./gradlew bundleRelease -PreactNativeArchitectures=armeabi-v7a,arm64-v8a` or `./gradlew assembleRelease -PreactNativeArchitectures=armeabi-v7a,arm64-v8a -PenableAbiSplits=true`.)*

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
