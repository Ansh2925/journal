import { Skia, SkTypefaceFontProvider } from '@shopify/react-native-skia';
import * as ExpoFont from 'expo-font';
import type { FontFamilyDefinition } from 'expo-font';
import { useSyncExternalStore } from 'react';
import { Image, Platform } from 'react-native';
import { TextFontCategory, TextFontId } from '@/document/types';

export type SupportedFontWeight = 400 | 700;
export type SupportedFontStyle = 'normal' | 'italic';

export interface FontFaceAsset {
  weight: SupportedFontWeight;
  style: SupportedFontStyle;
  source: number;
}

export interface TextFontDefinition {
  id: TextFontId;
  label: string;
  previewText: string;
  category: TextFontCategory;
  /** True for the 4 built-in platform/system font presets preserved from v1. */
  isSystemPreset?: boolean;
  /** Registered custom font family name for both Expo Font and Skia. */
  nativeFamily?: string;
  supportsBold: boolean;
  supportsItalic: boolean;
  supportedWeights: SupportedFontWeight[];
  charWidthFactor: number;
  faces?: FontFaceAsset[];
}

export const DEFAULT_TEXT_FONT_ID: TextFontId = 'handwriting';

export const FONT_CATEGORY_OPTIONS: {
  id: 'all' | TextFontCategory;
  label: string;
}[] = [
  { id: 'all', label: 'All' },
  { id: 'serif', label: 'Serif' },
  { id: 'handwriting', label: 'Script' },
  { id: 'sans', label: 'Sans' },
  { id: 'typewriter', label: 'Typewriter' },
];

export const TEXT_FONT_REGISTRY: TextFontDefinition[] = [
  // Existing built-in presets (IDs and rendering preserved intact)
  {
    id: 'handwriting',
    label: 'Handwritten',
    previewText: 'Warm diary notes',
    category: 'handwriting',
    isSystemPreset: true,
    supportsBold: true,
    supportsItalic: true,
    supportedWeights: [400, 700],
    charWidthFactor: 0.51,
  },
  {
    id: 'script',
    label: 'Script',
    previewText: 'Golden afternoon',
    category: 'handwriting',
    isSystemPreset: true,
    supportsBold: true,
    supportsItalic: true,
    supportedWeights: [400, 700],
    charWidthFactor: 0.52,
  },
  {
    id: 'serif',
    label: 'Editorial',
    previewText: 'Chapter One',
    category: 'serif',
    isSystemPreset: true,
    supportsBold: true,
    supportsItalic: true,
    supportedWeights: [400, 700],
    charWidthFactor: 0.56,
  },
  {
    id: 'clean',
    label: 'Clean Sans',
    previewText: 'Simple & clear',
    category: 'sans',
    isSystemPreset: true,
    supportsBold: true,
    supportsItalic: true,
    supportedWeights: [400, 700],
    charWidthFactor: 0.54,
  },

  // Elegant / Serif
  {
    id: 'playfair-display',
    label: 'Playfair Display',
    previewText: 'Timeless prose',
    category: 'serif',
    nativeFamily: 'PlayfairDisplay',
    supportsBold: true,
    supportsItalic: true,
    supportedWeights: [400, 700],
    charWidthFactor: 0.54,
    faces: [
      { weight: 400, style: 'normal', source: require('../../assets/fonts/PlayfairDisplay-Regular.ttf') },
      { weight: 700, style: 'normal', source: require('../../assets/fonts/PlayfairDisplay-Bold.ttf') },
      { weight: 400, style: 'italic', source: require('../../assets/fonts/PlayfairDisplay-Italic.ttf') },
      { weight: 700, style: 'italic', source: require('../../assets/fonts/PlayfairDisplay-BoldItalic.ttf') },
    ],
  },
  {
    id: 'lora',
    label: 'Lora',
    previewText: 'Quiet evening',
    category: 'serif',
    nativeFamily: 'Lora',
    supportsBold: true,
    supportsItalic: true,
    supportedWeights: [400, 700],
    charWidthFactor: 0.55,
    faces: [
      { weight: 400, style: 'normal', source: require('../../assets/fonts/Lora-Regular.ttf') },
      { weight: 700, style: 'normal', source: require('../../assets/fonts/Lora-Bold.ttf') },
      { weight: 400, style: 'italic', source: require('../../assets/fonts/Lora-Italic.ttf') },
      { weight: 700, style: 'italic', source: require('../../assets/fonts/Lora-BoldItalic.ttf') },
    ],
  },
  {
    id: 'cormorant-garamond',
    label: 'Cormorant Garamond',
    previewText: 'Poetic letters',
    category: 'serif',
    nativeFamily: 'CormorantGaramond',
    supportsBold: true,
    supportsItalic: true,
    supportedWeights: [400, 700],
    charWidthFactor: 0.47,
    faces: [
      { weight: 400, style: 'normal', source: require('../../assets/fonts/CormorantGaramond-Regular.ttf') },
      { weight: 700, style: 'normal', source: require('../../assets/fonts/CormorantGaramond-Bold.ttf') },
      { weight: 400, style: 'italic', source: require('../../assets/fonts/CormorantGaramond-Italic.ttf') },
      { weight: 700, style: 'italic', source: require('../../assets/fonts/CormorantGaramond-BoldItalic.ttf') },
    ],
  },
  {
    id: 'merriweather',
    label: 'Merriweather',
    previewText: 'Warm & readable',
    category: 'serif',
    nativeFamily: 'Merriweather',
    supportsBold: true,
    supportsItalic: true,
    supportedWeights: [400, 700],
    charWidthFactor: 0.58,
    faces: [
      { weight: 400, style: 'normal', source: require('../../assets/fonts/Merriweather-Regular.ttf') },
      { weight: 700, style: 'normal', source: require('../../assets/fonts/Merriweather-Bold.ttf') },
      { weight: 400, style: 'italic', source: require('../../assets/fonts/Merriweather-Italic.ttf') },
      { weight: 700, style: 'italic', source: require('../../assets/fonts/Merriweather-BoldItalic.ttf') },
    ],
  },
  {
    id: 'libre-baskerville',
    label: 'Libre Baskerville',
    previewText: 'Classic book',
    category: 'serif',
    nativeFamily: 'LibreBaskerville',
    supportsBold: true,
    supportsItalic: true,
    supportedWeights: [400, 700],
    charWidthFactor: 0.58,
    faces: [
      { weight: 400, style: 'normal', source: require('../../assets/fonts/LibreBaskerville-Regular.ttf') },
      { weight: 700, style: 'normal', source: require('../../assets/fonts/LibreBaskerville-Bold.ttf') },
      { weight: 400, style: 'italic', source: require('../../assets/fonts/LibreBaskerville-Italic.ttf') },
      { weight: 700, style: 'italic', source: require('../../assets/fonts/LibreBaskerville-BoldItalic.ttf') },
    ],
  },

  // Handwriting / Script
  {
    id: 'dancing-script',
    label: 'Dancing Script',
    previewText: 'Sunny memories',
    category: 'handwriting',
    nativeFamily: 'DancingScript',
    supportsBold: true,
    supportsItalic: false,
    supportedWeights: [400, 700],
    charWidthFactor: 0.48,
    faces: [
      { weight: 400, style: 'normal', source: require('../../assets/fonts/DancingScript-Regular.ttf') },
      { weight: 700, style: 'normal', source: require('../../assets/fonts/DancingScript-Bold.ttf') },
    ],
  },
  {
    id: 'caveat',
    label: 'Caveat',
    previewText: 'Quick margin note',
    category: 'handwriting',
    nativeFamily: 'Caveat',
    supportsBold: true,
    supportsItalic: false,
    supportedWeights: [400, 700],
    charWidthFactor: 0.46,
    faces: [
      { weight: 400, style: 'normal', source: require('../../assets/fonts/Caveat-Regular.ttf') },
      { weight: 700, style: 'normal', source: require('../../assets/fonts/Caveat-Bold.ttf') },
    ],
  },
  {
    id: 'sacramento',
    label: 'Sacramento',
    previewText: 'Dear diary',
    category: 'handwriting',
    nativeFamily: 'Sacramento',
    supportsBold: false,
    supportsItalic: false,
    supportedWeights: [400],
    charWidthFactor: 0.44,
    faces: [
      { weight: 400, style: 'normal', source: require('../../assets/fonts/Sacramento-Regular.ttf') },
    ],
  },
  {
    id: 'pacifico',
    label: 'Pacifico',
    previewText: 'Coastal breeze',
    category: 'handwriting',
    nativeFamily: 'Pacifico',
    supportsBold: false,
    supportsItalic: false,
    supportedWeights: [400],
    charWidthFactor: 0.54,
    faces: [
      { weight: 400, style: 'normal', source: require('../../assets/fonts/Pacifico-Regular.ttf') },
    ],
  },
  {
    id: 'satisfy',
    label: 'Satisfy',
    previewText: 'Gentle brush',
    category: 'handwriting',
    nativeFamily: 'Satisfy',
    supportsBold: false,
    supportsItalic: false,
    supportedWeights: [400],
    charWidthFactor: 0.50,
    faces: [
      { weight: 400, style: 'normal', source: require('../../assets/fonts/Satisfy-Regular.ttf') },
    ],
  },
  {
    id: 'kalam',
    label: 'Kalam',
    previewText: 'Ink & pen',
    category: 'handwriting',
    nativeFamily: 'Kalam',
    supportsBold: true,
    supportsItalic: false,
    supportedWeights: [400, 700],
    charWidthFactor: 0.52,
    faces: [
      { weight: 400, style: 'normal', source: require('../../assets/fonts/Kalam-Regular.ttf') },
      { weight: 700, style: 'normal', source: require('../../assets/fonts/Kalam-Bold.ttf') },
    ],
  },
  {
    id: 'patrick-hand',
    label: 'Patrick Hand',
    previewText: 'Friendly print',
    category: 'handwriting',
    nativeFamily: 'PatrickHand',
    supportsBold: false,
    supportsItalic: false,
    supportedWeights: [400],
    charWidthFactor: 0.48,
    faces: [
      { weight: 400, style: 'normal', source: require('../../assets/fonts/PatrickHand-Regular.ttf') },
    ],
  },

  // Modern / Sans-serif
  {
    id: 'poppins',
    label: 'Poppins',
    previewText: 'Modern & neat',
    category: 'sans',
    nativeFamily: 'Poppins',
    supportsBold: true,
    supportsItalic: true,
    supportedWeights: [400, 700],
    charWidthFactor: 0.56,
    faces: [
      { weight: 400, style: 'normal', source: require('../../assets/fonts/Poppins-Regular.ttf') },
      { weight: 700, style: 'normal', source: require('../../assets/fonts/Poppins-Bold.ttf') },
      { weight: 400, style: 'italic', source: require('../../assets/fonts/Poppins-Italic.ttf') },
      { weight: 700, style: 'italic', source: require('../../assets/fonts/Poppins-BoldItalic.ttf') },
    ],
  },
  {
    id: 'nunito',
    label: 'Nunito',
    previewText: 'Soft rounded',
    category: 'sans',
    nativeFamily: 'Nunito',
    supportsBold: true,
    supportsItalic: true,
    supportedWeights: [400, 700],
    charWidthFactor: 0.54,
    faces: [
      { weight: 400, style: 'normal', source: require('../../assets/fonts/Nunito-Regular.ttf') },
      { weight: 700, style: 'normal', source: require('../../assets/fonts/Nunito-Bold.ttf') },
      { weight: 400, style: 'italic', source: require('../../assets/fonts/Nunito-Italic.ttf') },
      { weight: 700, style: 'italic', source: require('../../assets/fonts/Nunito-BoldItalic.ttf') },
    ],
  },
  {
    id: 'montserrat',
    label: 'Montserrat',
    previewText: 'Crisp headlines',
    category: 'sans',
    nativeFamily: 'Montserrat',
    supportsBold: true,
    supportsItalic: true,
    supportedWeights: [400, 700],
    charWidthFactor: 0.57,
    faces: [
      { weight: 400, style: 'normal', source: require('../../assets/fonts/Montserrat-Regular.ttf') },
      { weight: 700, style: 'normal', source: require('../../assets/fonts/Montserrat-Bold.ttf') },
      { weight: 400, style: 'italic', source: require('../../assets/fonts/Montserrat-Italic.ttf') },
      { weight: 700, style: 'italic', source: require('../../assets/fonts/Montserrat-BoldItalic.ttf') },
    ],
  },
  {
    id: 'raleway',
    label: 'Raleway',
    previewText: 'Light & airy',
    category: 'sans',
    nativeFamily: 'Raleway',
    supportsBold: true,
    supportsItalic: true,
    supportedWeights: [400, 700],
    charWidthFactor: 0.53,
    faces: [
      { weight: 400, style: 'normal', source: require('../../assets/fonts/Raleway-Regular.ttf') },
      { weight: 700, style: 'normal', source: require('../../assets/fonts/Raleway-Bold.ttf') },
      { weight: 400, style: 'italic', source: require('../../assets/fonts/Raleway-Italic.ttf') },
      { weight: 700, style: 'italic', source: require('../../assets/fonts/Raleway-BoldItalic.ttf') },
    ],
  },
  {
    id: 'quicksand',
    label: 'Quicksand',
    previewText: 'Playful clean',
    category: 'sans',
    nativeFamily: 'Quicksand',
    supportsBold: true,
    supportsItalic: false,
    supportedWeights: [400, 700],
    charWidthFactor: 0.55,
    faces: [
      { weight: 400, style: 'normal', source: require('../../assets/fonts/Quicksand-Regular.ttf') },
      { weight: 700, style: 'normal', source: require('../../assets/fonts/Quicksand-Bold.ttf') },
    ],
  },
  {
    id: 'josefin-sans',
    label: 'Josefin Sans',
    previewText: 'Geometric chic',
    category: 'sans',
    nativeFamily: 'JosefinSans',
    supportsBold: true,
    supportsItalic: true,
    supportedWeights: [400, 700],
    charWidthFactor: 0.52,
    faces: [
      { weight: 400, style: 'normal', source: require('../../assets/fonts/JosefinSans-Regular.ttf') },
      { weight: 700, style: 'normal', source: require('../../assets/fonts/JosefinSans-Bold.ttf') },
      { weight: 400, style: 'italic', source: require('../../assets/fonts/JosefinSans-Italic.ttf') },
      { weight: 700, style: 'italic', source: require('../../assets/fonts/JosefinSans-BoldItalic.ttf') },
    ],
  },

  // Typewriter / Vintage
  {
    id: 'special-elite',
    label: 'Special Elite',
    previewText: 'Vintage ink',
    category: 'typewriter',
    nativeFamily: 'SpecialElite',
    supportsBold: false,
    supportsItalic: false,
    supportedWeights: [400],
    charWidthFactor: 0.56,
    faces: [
      { weight: 400, style: 'normal', source: require('../../assets/fonts/SpecialElite-Regular.ttf') },
    ],
  },
  {
    id: 'courier-prime',
    label: 'Courier Prime',
    previewText: 'Typewriter draft',
    category: 'typewriter',
    nativeFamily: 'CourierPrime',
    supportsBold: true,
    supportsItalic: true,
    supportedWeights: [400, 700],
    charWidthFactor: 0.60,
    faces: [
      { weight: 400, style: 'normal', source: require('../../assets/fonts/CourierPrime-Regular.ttf') },
      { weight: 700, style: 'normal', source: require('../../assets/fonts/CourierPrime-Bold.ttf') },
      { weight: 400, style: 'italic', source: require('../../assets/fonts/CourierPrime-Italic.ttf') },
      { weight: 700, style: 'italic', source: require('../../assets/fonts/CourierPrime-BoldItalic.ttf') },
    ],
  },
  {
    id: 'ibm-plex-mono',
    label: 'IBM Plex Mono',
    previewText: 'Journal log 01',
    category: 'typewriter',
    nativeFamily: 'IBMPlexMono',
    supportsBold: true,
    supportsItalic: true,
    supportedWeights: [400, 700],
    charWidthFactor: 0.60,
    faces: [
      { weight: 400, style: 'normal', source: require('../../assets/fonts/IBMPlexMono-Regular.ttf') },
      { weight: 700, style: 'normal', source: require('../../assets/fonts/IBMPlexMono-Bold.ttf') },
      { weight: 400, style: 'italic', source: require('../../assets/fonts/IBMPlexMono-Italic.ttf') },
      { weight: 700, style: 'italic', source: require('../../assets/fonts/IBMPlexMono-BoldItalic.ttf') },
    ],
  },
  {
    id: 'jetbrains-mono',
    label: 'JetBrains Mono',
    previewText: 'Daily index',
    category: 'typewriter',
    nativeFamily: 'JetBrainsMono',
    supportsBold: true,
    supportsItalic: true,
    supportedWeights: [400, 700],
    charWidthFactor: 0.60,
    faces: [
      { weight: 400, style: 'normal', source: require('../../assets/fonts/JetBrainsMono-Regular.ttf') },
      { weight: 700, style: 'normal', source: require('../../assets/fonts/JetBrainsMono-Bold.ttf') },
      { weight: 400, style: 'italic', source: require('../../assets/fonts/JetBrainsMono-Italic.ttf') },
      { weight: 700, style: 'italic', source: require('../../assets/fonts/JetBrainsMono-BoldItalic.ttf') },
    ],
  },
];

const FONT_BY_ID = new Map<string, TextFontDefinition>(
  TEXT_FONT_REGISTRY.map((entry) => [entry.id, entry])
);

const DEFAULT_FONT_DEF =
  FONT_BY_ID.get(DEFAULT_TEXT_FONT_ID) ?? TEXT_FONT_REGISTRY[0];

export function getTextFontDefinition(
  fontId?: TextFontId | string | null
): TextFontDefinition {
  if (!fontId) return DEFAULT_FONT_DEF;
  return FONT_BY_ID.get(fontId) ?? DEFAULT_FONT_DEF;
}

const SYSTEM_DEFAULT_SKIA_FAMILIES =
  Platform.select({
    ios: ['Bradley Hand', 'Chalkboard SE', 'Avenir Next'],
    android: ['casual', 'sans-serif'],
    default: ['sans-serif'],
  }) ?? ['sans-serif'];

export function resolveSkiaFontFamilies(fontId?: TextFontId | string | null): string[] {
  const def = getTextFontDefinition(fontId);
  if (!def.isSystemPreset && def.nativeFamily) {
    return [def.nativeFamily, ...SYSTEM_DEFAULT_SKIA_FAMILIES];
  }

  switch (def.id) {
    case 'script':
      return (
        Platform.select({
          ios: ['Snell Roundhand', 'Bradley Hand', 'Georgia'],
          android: ['cursive', 'serif'],
          default: ['cursive', 'serif'],
        }) ?? ['cursive', 'serif']
      );
    case 'handwriting':
      return (
        Platform.select({
          ios: ['Bradley Hand', 'Chalkboard SE', 'Avenir Next'],
          android: ['casual', 'sans-serif'],
          default: ['sans-serif'],
        }) ?? ['sans-serif']
      );
    case 'serif':
      return (
        Platform.select({
          ios: ['Georgia', 'Times New Roman'],
          android: ['serif'],
          default: ['serif'],
        }) ?? ['serif']
      );
    case 'clean':
    default:
      return (
        Platform.select({
          ios: ['Avenir Next', 'Helvetica Neue'],
          android: ['sans-serif'],
          default: ['sans-serif'],
        }) ?? ['sans-serif']
      );
  }
}

export function resolveNativeFontFamily(
  fontId?: TextFontId | string | null
): string | undefined {
  const def = getTextFontDefinition(fontId);
  if (!def.isSystemPreset && def.nativeFamily) {
    return def.nativeFamily;
  }

  switch (def.id) {
    case 'script':
      return Platform.select({
        ios: 'Snell Roundhand',
        android: 'serif',
        default: 'serif',
      });
    case 'handwriting':
      return Platform.select({
        ios: 'Bradley Hand',
        android: 'sans-serif',
        default: 'sans-serif',
      });
    case 'serif':
      return Platform.select({
        ios: 'Georgia',
        android: 'serif',
        default: 'serif',
      });
    case 'clean':
    default:
      return undefined;
  }
}

export function resolveNativeFontStyleProps(
  fontId: TextFontId | string | undefined,
  options?: { bold?: boolean; italic?: boolean }
): {
  fontFamily: string | undefined;
  fontWeight: '400' | '600' | '700';
  fontStyle: 'normal' | 'italic';
} {
  const def = getTextFontDefinition(fontId);
  const fontFamily = resolveNativeFontFamily(def.id);

  if (def.isSystemPreset) {
    const fontWeight = options?.bold
      ? '700'
      : def.id === 'serif' || def.id === 'script'
        ? '600'
        : '400';
    const fontStyle =
      options?.italic || def.id === 'script' ? 'italic' : 'normal';
    return { fontFamily, fontWeight, fontStyle };
  }

  return {
    fontFamily,
    fontWeight: options?.bold && def.supportsBold ? '700' : '400',
    fontStyle: options?.italic && def.supportsItalic ? 'italic' : 'normal',
  };
}

function resolveAssetUri(source: number): string | null {
  if (Platform.OS === 'web') {
    if (typeof window === 'undefined') return null;
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { getAssetByID } = require('react-native/Libraries/Image/AssetRegistry');
      const asset = getAssetByID(source);
      if (asset?.httpServerLocation && asset?.name && asset?.type) {
        return `${asset.httpServerLocation}/${asset.name}.${asset.type}`;
      }
    } catch {
      // Fallback below
    }
  }
  const resolved = Image.resolveAssetSource(source);
  return resolved?.uri ?? null;
}

const EXPO_FONT_DEFINITIONS: FontFamilyDefinition[] = TEXT_FONT_REGISTRY.filter(
  (def): def is TextFontDefinition & { nativeFamily: string; faces: FontFaceAsset[] } =>
    Boolean(!def.isSystemPreset && def.nativeFamily && def.faces && def.faces.length > 0)
).map((def) => ({
  fontFamily: def.nativeFamily,
  fontDefinitions: def.faces.map((face) => ({
    path: face.source,
    weight: face.weight,
    style: face.style,
  })),
}));

let skiaFontProvider: SkTypefaceFontProvider | null = null;
let fontsLoaded = false;
let fontsLoadPromise: Promise<void> | null = null;
const readyListeners = new Set<() => void>();

export function areAppFontsReady(): boolean {
  return fontsLoaded;
}

export function getSkiaFontProvider(): SkTypefaceFontProvider | null {
  return skiaFontProvider;
}

async function registerSkiaFonts(): Promise<void> {
  if (skiaFontProvider) return;

  const provider = Skia.TypefaceFontProvider.Make();
  const customFonts = TEXT_FONT_REGISTRY.filter(
    (def) => !def.isSystemPreset && def.nativeFamily && def.faces && def.faces.length > 0
  );

  await Promise.allSettled(
    customFonts.flatMap((def) =>
      (def.faces ?? []).map(async (face) => {
        try {
          const uri = resolveAssetUri(face.source);
          if (!uri) return;
          const data = await Skia.Data.fromURI(uri);
          const typeface = Skia.Typeface.MakeFreeTypeFaceFromData(data);
          if (typeface && def.nativeFamily) {
            provider.registerFont(typeface, def.nativeFamily);
          }
        } catch (err) {
          if (__DEV__) {
            console.warn(
              `[fonts] Failed to register Skia typeface for ${def.id}:`,
              err
            );
          }
        }
      })
    )
  );

  skiaFontProvider = provider;
}

async function registerExpoFonts(): Promise<void> {
  const pending = EXPO_FONT_DEFINITIONS.filter(
    (def) => !ExpoFont.isLoaded(def.fontFamily)
  );
  if (pending.length === 0) return;

  await Promise.allSettled(
    pending.map(async (def) => {
      try {
        await ExpoFont.loadAsync([def]);
      } catch (err) {
        if (__DEV__) {
          console.warn(
            `[fonts] Failed to register Expo font family ${def.fontFamily}:`,
            err
          );
        }
      }
    })
  );
}

/**
 * Loads and registers all bundled fonts centrally for both Expo/React Native
 * text components and Skia Paragraph rendering. Idempotent across calls and navigation.
 */
export function ensureAppFontsLoaded(): Promise<void> {
  if (fontsLoaded) {
    return Promise.resolve();
  }
  if (Platform.OS === 'web' && typeof window === 'undefined') {
    return Promise.resolve();
  }
  if (fontsLoadPromise) {
    return fontsLoadPromise;
  }

  fontsLoadPromise = (async () => {
    await Promise.all([registerExpoFonts(), registerSkiaFonts()]);
    fontsLoaded = true;
    readyListeners.forEach((listener) => listener());
  })();

  return fontsLoadPromise;
}

function subscribeFontsReady(listener: () => void): () => void {
  readyListeners.add(listener);
  if (!fontsLoaded) {
    void ensureAppFontsLoaded();
  }
  return () => {
    readyListeners.delete(listener);
  };
}

export function useAppFonts(): boolean {
  return useSyncExternalStore(
    subscribeFontsReady,
    areAppFontsReady,
    areAppFontsReady
  );
}
