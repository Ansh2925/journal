import {
  CoverStyle,
  PageDimensions,
  PageObjectType,
  PaperBackground,
  TextFontId,
} from './types';

export const LOGICAL_PAGE_DIMENSIONS: PageDimensions = {
  width: 1080,
  height: 1520,
};

export interface ObjectSizeLimit {
  minWidth: number;
  maxWidth: number;
  minHeight: number;
  maxHeight: number;
}

export const OBJECT_SIZE_LIMITS: Record<PageObjectType, ObjectSizeLimit> = {
  text: { minWidth: 140, maxWidth: 1020, minHeight: 64, maxHeight: 1100 },
  photo: { minWidth: 140, maxWidth: 980, minHeight: 140, maxHeight: 1320 },
  sticker: { minWidth: 80, maxWidth: 520, minHeight: 80, maxHeight: 520 },
  sticky_note: { minWidth: 180, maxWidth: 760, minHeight: 140, maxHeight: 760 },
  drawing: { minWidth: 60, maxWidth: 1020, minHeight: 60, maxHeight: 1400 },
  decorative: { minWidth: 48, maxWidth: 960, minHeight: 28, maxHeight: 600 },
};

export interface CoverPreset {
  id: string;
  name: string;
  coverStyle: CoverStyle;
  coverColor: string;
  accentColor: string;
  textColor: string;
}

export const COVER_PRESETS: CoverPreset[] = [
  {
    id: 'oat-linen',
    name: 'Oatmeal Linen',
    coverStyle: 'linen',
    coverColor: '#EFE6D5',
    accentColor: '#C8A97E',
    textColor: '#4A3B2C',
  },
  {
    id: 'sage-cloth',
    name: 'Sage Cloth',
    coverStyle: 'linen',
    coverColor: '#D6E2D4',
    accentColor: '#7A9579',
    textColor: '#2F4030',
  },
  {
    id: 'blush-pastel',
    name: 'Rosewood Blush',
    coverStyle: 'pastel',
    coverColor: '#F3D8DA',
    accentColor: '#C98991',
    textColor: '#563339',
  },
  {
    id: 'butter-cream',
    name: 'Warm Butter',
    coverStyle: 'pastel',
    coverColor: '#F7E7B8',
    accentColor: '#D2AA59',
    textColor: '#534121',
  },
  {
    id: 'espresso-leather',
    name: 'Espresso Leather',
    coverStyle: 'leather',
    coverColor: '#5D4337',
    accentColor: '#D6B17C',
    textColor: '#FBF5EC',
  },
  {
    id: 'midnight-indigo',
    name: 'Starry Indigo',
    coverStyle: 'leather',
    coverColor: '#2B3654',
    accentColor: '#E5C67E',
    textColor: '#F5F2EA',
  },
  {
    id: 'kraft-vintage',
    name: 'Vintage Kraft',
    coverStyle: 'kraft',
    coverColor: '#C8A986',
    accentColor: '#8B6240',
    textColor: '#3B2818',
  },
];

export const PAPER_BACKGROUNDS: PaperBackground[] = [
  {
    backgroundId: 'cream-warm',
    label: 'Warm Cream',
    color: '#FAF4E8',
    pattern: 'plain',
    patternColor: '#E6DBC6',
    textureOpacity: 0.25,
  },
  {
    backgroundId: 'cream-grid',
    label: 'Soft Grid',
    color: '#FBF7EE',
    pattern: 'grid',
    patternColor: '#E2D8C8',
    textureOpacity: 0.2,
  },
  {
    backgroundId: 'ivory-dots',
    label: 'Bullet Dots',
    color: '#FDF9F1',
    pattern: 'dots',
    patternColor: '#CEC3B0',
    textureOpacity: 0.18,
  },
  {
    backgroundId: 'classic-lined',
    label: 'Notebook Lined',
    color: '#F9F3E7',
    pattern: 'lined',
    patternColor: '#D8CFC2',
    textureOpacity: 0.22,
  },
  {
    backgroundId: 'blush-grid',
    label: 'Blush Grid',
    color: '#FBF0F1',
    pattern: 'grid',
    patternColor: '#EAD5D8',
    textureOpacity: 0.18,
  },
  {
    backgroundId: 'mint-gingham',
    label: 'Mint Gingham',
    color: '#EEF6F1',
    pattern: 'grid',
    patternColor: '#CFE4D7',
    textureOpacity: 0.18,
  },
  {
    backgroundId: 'butter-note',
    label: 'Honey Pastel',
    color: '#FCF4D9',
    pattern: 'plain',
    patternColor: '#EADCAF',
    textureOpacity: 0.2,
  },
  {
    backgroundId: 'midnight-sky',
    label: 'Midnight Sky',
    color: '#192344',
    pattern: 'dots',
    patternColor: '#3B4A78',
    textureOpacity: 0.15,
  },
];

export const TEXT_FONT_OPTIONS: {
  id: TextFontId;
  label: string;
  previewText: string;
}[] = [
  { id: 'handwriting', label: 'Handwritten', previewText: 'Warm diary notes' },
  { id: 'script', label: 'Script', previewText: 'Golden afternoon' },
  { id: 'serif', label: 'Editorial', previewText: 'Chapter One' },
  { id: 'clean', label: 'Clean Sans', previewText: 'Simple & clear' },
];

export const INK_COLOR_PALETTE: string[] = [
  '#3A2F28', // Espresso ink
  '#5A4D45', // Warm charcoal
  '#1F3A52', // Fountain blue
  '#7D4E57', // Dusty plum
  '#4E6B53', // Forest sage
  '#A65D43', // Terracotta
  '#FBF6EE', // Chalk cream (for dark paper)
];

export const STICKY_NOTE_COLORS: string[] = [
  '#FCECA8', // Butter yellow
  '#FADCE0', // Soft blush
  '#DCECE2', // Mint sage
  '#E4E2F6', // Lavender mist
  '#F8E3CC', // Peach cream
];

export const DRAWING_STROKE_WIDTHS: number[] = [4, 8, 14, 22];

export const TEXT_HIGHLIGHT_PALETTE: (string | undefined)[] = [
  undefined,
  '#FFF2A6', // Sunny highlighter
  '#FADCE0', // Blush tint
  '#DCECE2', // Mint highlight
  '#DDF0FA', // Sky highlight
  '#E8E0F7', // Lavender highlight
];

export const TEXT_FONT_SIZES: number[] = [18, 24, 30, 38, 46, 56, 72];


