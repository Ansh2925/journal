# Sticker Pack Asset Structure

All sticker illustrations in this folder are bundled **512×512 RGBA transparent PNGs** (`colorType = 6`, zero rectangular background, smooth anti-aliased edges, ~12–15% margin around each illustration).

## Directory Layout

```text
assets/stickers/<collectionId>/<stickerId>.png
```

## Adding a New Sticker Pack

1. Place `512×512` (or `1024×1024`) RGBA transparent PNG files into `assets/stickers/<collectionId>/`.
2. Register the static `require(...)` entries in `src/assets/stickerModules.ts`.
3. Add the collection and sticker metadata entries to `STICKER_COLLECTIONS` and `STICKER_CATALOG` in `src/document/stickers.ts`.
4. No UI or canvas component changes are needed; the Sticker Picker and Skia renderer pick up new packs automatically from the catalog.
