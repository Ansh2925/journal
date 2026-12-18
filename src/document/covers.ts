import { CoverStyle } from './types';

export type JournalCoverTone = 'light' | 'dark';

export interface JournalCoverAsset {
  id: string;
  name: string;
  asset: number;
  aspectRatio: number;
  tone: JournalCoverTone;
  fallbackColor: string;
  recommendedAccent: string;
  defaultCoverStyle: CoverStyle;
}

export const JOURNAL_COVER_ASPECT_RATIO = 5 / 7;

export const JOURNAL_COVERS: readonly JournalCoverAsset[] = [
  {
    id: 'watercolor-botanical-script',
    name: 'Botanical Wash',
    asset: require('../../assets/covers/watercolor-botanical-script.jpg'),
    aspectRatio: 2728 / 3816,
    tone: 'light',
    fallbackColor: '#E8E3DC',
    recommendedAccent: '#9A8C7E',
    defaultCoverStyle: 'linen',
  },
  {
    id: 'rose-ribbon-scrapbook',
    name: 'Rose Scrapbook',
    asset: require('../../assets/covers/rose-ribbon-scrapbook.jpg'),
    aspectRatio: 2300 / 3220,
    tone: 'light',
    fallbackColor: '#EFE3DF',
    recommendedAccent: '#B57B82',
    defaultCoverStyle: 'pastel',
  },
  {
    id: 'ivory-celestial-moons',
    name: 'Ivory Celestial',
    asset: require('../../assets/covers/ivory-celestial-moons.jpg'),
    aspectRatio: 1472 / 2060,
    tone: 'light',
    fallbackColor: '#F6F3EB',
    recommendedAccent: '#485B78',
    defaultCoverStyle: 'linen',
  },
  {
    id: 'kraft-single-heart',
    name: 'Kraft Heart',
    asset: require('../../assets/covers/kraft-single-heart.jpg'),
    aspectRatio: 2304 / 4096,
    tone: 'light',
    fallbackColor: '#D6C4A8',
    recommendedAccent: '#7D2929',
    defaultCoverStyle: 'kraft',
  },
  {
    id: 'knit-clouds-and-stars',
    name: 'Knit Clouds',
    asset: require('../../assets/covers/knit-clouds-and-stars.jpg'),
    aspectRatio: 2300 / 3220,
    tone: 'light',
    fallbackColor: '#F3ECE0',
    recommendedAccent: '#C99E4E',
    defaultCoverStyle: 'pastel',
  },
  {
    id: 'hanging-sunflower-vines',
    name: 'Sunflower Vines',
    asset: require('../../assets/covers/hanging-sunflower-vines.jpg'),
    aspectRatio: 2292 / 3212,
    tone: 'light',
    fallbackColor: '#EADBC1',
    recommendedAccent: '#6E8B6D',
    defaultCoverStyle: 'linen',
  },
  {
    id: 'burgundy-cozy-cats',
    name: 'Cozy Cats',
    asset: require('../../assets/covers/burgundy-cozy-cats.jpg'),
    aspectRatio: 2300 / 3220,
    tone: 'dark',
    fallbackColor: '#3B1D22',
    recommendedAccent: '#C98991',
    defaultCoverStyle: 'leather',
  },
  {
    id: 'dark-cherry-ribbon',
    name: 'Dark Cherry Bow',
    asset: require('../../assets/covers/dark-cherry-ribbon.jpg'),
    aspectRatio: 1472 / 2060,
    tone: 'dark',
    fallbackColor: '#2A0F12',
    recommendedAccent: '#D8A2A8',
    defaultCoverStyle: 'leather',
  },
  {
    id: 'blue-check-bear-tulip',
    name: 'Blue Check Bear',
    asset: require('../../assets/covers/blue-check-bear-tulip.jpg'),
    aspectRatio: 1644 / 2300,
    tone: 'light',
    fallbackColor: '#DDE6EC',
    recommendedAccent: '#7C94A6',
    defaultCoverStyle: 'pastel',
  },
  {
    id: 'butter-gingham-tulips',
    name: 'Butter Tulip Check',
    asset: require('../../assets/covers/butter-gingham-tulips.jpg'),
    aspectRatio: 2292 / 3212,
    tone: 'light',
    fallbackColor: '#F4E9BF',
    recommendedAccent: '#8DA37E',
    defaultCoverStyle: 'pastel',
  },
  {
    id: 'impasto-mauve-peonies',
    name: 'Impasto Peonies',
    asset: require('../../assets/covers/impasto-mauve-peonies.jpg'),
    aspectRatio: 2292 / 3212,
    tone: 'light',
    fallbackColor: '#D6CCC4',
    recommendedAccent: '#6D494D',
    defaultCoverStyle: 'linen',
  },
  {
    id: 'antique-rose-toile-bows',
    name: 'Rose Toile Bows',
    asset: require('../../assets/covers/antique-rose-toile-bows.jpg'),
    aspectRatio: 2300 / 3220,
    tone: 'light',
    fallbackColor: '#DFD6CE',
    recommendedAccent: '#8D666A',
    defaultCoverStyle: 'linen',
  },
  {
    id: 'blush-chalk-hearts',
    name: 'Blush Chalk Hearts',
    asset: require('../../assets/covers/blush-chalk-hearts.jpg'),
    aspectRatio: 1800 / 2520,
    tone: 'light',
    fallbackColor: '#F5ECE5',
    recommendedAccent: '#C9989B',
    defaultCoverStyle: 'pastel',
  },
  {
    id: 'blush-gingham-hearts',
    name: 'Blush Gingham',
    asset: require('../../assets/covers/blush-gingham-hearts.jpg'),
    aspectRatio: 1396 / 2260,
    tone: 'light',
    fallbackColor: '#EFE1E3',
    recommendedAccent: '#C2939B',
    defaultCoverStyle: 'pastel',
  },
  {
    id: 'butter-impasto-daisies',
    name: 'Butter Daisies',
    asset: require('../../assets/covers/butter-impasto-daisies.jpg'),
    aspectRatio: 2284 / 3200,
    tone: 'light',
    fallbackColor: '#F2E7BE',
    recommendedAccent: '#D2AA59',
    defaultCoverStyle: 'pastel',
  },
  {
    id: 'charcoal-tartan-bows',
    name: 'Tartan Ribbon',
    asset: require('../../assets/covers/charcoal-tartan-bows.jpg'),
    aspectRatio: 2300 / 3220,
    tone: 'dark',
    fallbackColor: '#6C5E5D',
    recommendedAccent: '#521E28',
    defaultCoverStyle: 'leather',
  },
  {
    id: 'cocoa-textured-hearts',
    name: 'Cocoa Hearts',
    asset: require('../../assets/covers/cocoa-textured-hearts.jpg'),
    aspectRatio: 2048 / 2868,
    tone: 'light',
    fallbackColor: '#DDD1C3',
    recommendedAccent: '#7C5D43',
    defaultCoverStyle: 'kraft',
  },
  {
    id: 'cozy-duckling-doodles',
    name: 'Cozy Ducklings',
    asset: require('../../assets/covers/cozy-duckling-doodles.jpg'),
    aspectRatio: 1344 / 1880,
    tone: 'light',
    fallbackColor: '#F6EFE1',
    recommendedAccent: '#D6A85C',
    defaultCoverStyle: 'pastel',
  },
  {
    id: 'crimson-edge-ribbon-bow',
    name: 'Crimson Border Bow',
    asset: require('../../assets/covers/crimson-edge-ribbon-bow.jpg'),
    aspectRatio: 2284 / 3200,
    tone: 'light',
    fallbackColor: '#EDE6D8',
    recommendedAccent: '#781E22',
    defaultCoverStyle: 'linen',
  },
  {
    id: 'crimson-kisses-love-you',
    name: 'Crimson Kisses',
    asset: require('../../assets/covers/crimson-kisses-love-you.jpg'),
    aspectRatio: 2300 / 3220,
    tone: 'light',
    fallbackColor: '#D6CFC7',
    recommendedAccent: '#862B31',
    defaultCoverStyle: 'kraft',
  },
  {
    id: 'crimson-line-art-hearts',
    name: 'Contour Hearts',
    asset: require('../../assets/covers/crimson-line-art-hearts.jpg'),
    aspectRatio: 1344 / 1880,
    tone: 'light',
    fallbackColor: '#F2EBE5',
    recommendedAccent: '#9E4654',
    defaultCoverStyle: 'linen',
  },
  {
    id: 'dark-espresso-plaid',
    name: 'Espresso Plaid',
    asset: require('../../assets/covers/dark-espresso-plaid.jpg'),
    aspectRatio: 2284 / 3200,
    tone: 'dark',
    fallbackColor: '#2B221C',
    recommendedAccent: '#9F8671',
    defaultCoverStyle: 'leather',
  },
  {
    id: 'denim-hearts-clouds',
    name: 'Cloudy Denim Hearts',
    asset: require('../../assets/covers/denim-hearts-clouds.jpg'),
    aspectRatio: 2284 / 3200,
    tone: 'light',
    fallbackColor: '#EAE6DB',
    recommendedAccent: '#364A6C',
    defaultCoverStyle: 'linen',
  },
  {
    id: 'espresso-satin-bows',
    name: 'Espresso Bows',
    asset: require('../../assets/covers/espresso-satin-bows.jpg'),
    aspectRatio: 2300 / 3220,
    tone: 'light',
    fallbackColor: '#E3DCD6',
    recommendedAccent: '#5C3A33',
    defaultCoverStyle: 'pastel',
  },
  {
    id: 'heart-spine-border',
    name: 'Heart Spine',
    asset: require('../../assets/covers/heart-spine-border.jpg'),
    aspectRatio: 1344 / 1880,
    tone: 'light',
    fallbackColor: '#F0E4D4',
    recommendedAccent: '#A65D43',
    defaultCoverStyle: 'kraft',
  },
  {
    id: 'kraft-gingham-hearts',
    name: 'Kraft Gingham',
    asset: require('../../assets/covers/kraft-gingham-hearts.jpg'),
    aspectRatio: 2300 / 3220,
    tone: 'light',
    fallbackColor: '#DFD2BE',
    recommendedAccent: '#966A46',
    defaultCoverStyle: 'kraft',
  },
  {
    id: 'mauve-impasto-hearts',
    name: 'Mauve Impasto',
    asset: require('../../assets/covers/mauve-impasto-hearts.jpg'),
    aspectRatio: 2300 / 3220,
    tone: 'light',
    fallbackColor: '#CBB1BC',
    recommendedAccent: '#864F60',
    defaultCoverStyle: 'pastel',
  },
  {
    id: 'mauve-sakura-blossoms',
    name: 'Mauve Sakura',
    asset: require('../../assets/covers/mauve-sakura-blossoms.jpg'),
    aspectRatio: 2300 / 3220,
    tone: 'dark',
    fallbackColor: '#A98E8E',
    recommendedAccent: '#F4ECEB',
    defaultCoverStyle: 'pastel',
  },
  {
    id: 'minimal-black-pixel-hearts',
    name: 'Minimal Sparkle Hearts',
    asset: require('../../assets/covers/minimal-black-pixel-hearts.jpg'),
    aspectRatio: 1064 / 1488,
    tone: 'light',
    fallbackColor: '#EFECE7',
    recommendedAccent: '#2C2A29',
    defaultCoverStyle: 'linen',
  },
  {
    id: 'mocha-bows-and-hearts',
    name: 'Mocha Bows',
    asset: require('../../assets/covers/mocha-bows-and-hearts.jpg'),
    aspectRatio: 2000 / 2800,
    tone: 'light',
    fallbackColor: '#EAE2DA',
    recommendedAccent: '#63433B',
    defaultCoverStyle: 'linen',
  },
  {
    id: 'oat-plaid-hearts',
    name: 'Oat Plaid Hearts',
    asset: require('../../assets/covers/oat-plaid-hearts.jpg'),
    aspectRatio: 1484 / 2076,
    tone: 'light',
    fallbackColor: '#DFD2BF',
    recommendedAccent: '#7C5740',
    defaultCoverStyle: 'kraft',
  },
  {
    id: 'parchment-scattered-hearts',
    name: 'Parchment Hearts',
    asset: require('../../assets/covers/parchment-scattered-hearts.jpg'),
    aspectRatio: 2300 / 3220,
    tone: 'light',
    fallbackColor: '#E3D9CB',
    recommendedAccent: '#5C1B1E',
    defaultCoverStyle: 'kraft',
  },
  {
    id: 'pastel-pink-bows-paper',
    name: 'Pastel Bow Paper',
    asset: require('../../assets/covers/pastel-pink-bows-paper.jpg'),
    aspectRatio: 2300 / 3220,
    tone: 'light',
    fallbackColor: '#F3EEEC',
    recommendedAccent: '#C98991',
    defaultCoverStyle: 'pastel',
  },
  {
    id: 'periwinkle-impasto-hearts',
    name: 'Periwinkle Impasto',
    asset: require('../../assets/covers/periwinkle-impasto-hearts.jpg'),
    aspectRatio: 2268 / 3176,
    tone: 'light',
    fallbackColor: '#CFD4DE',
    recommendedAccent: '#7F8AA8',
    defaultCoverStyle: 'linen',
  },
  {
    id: 'sage-stripes-red-hearts',
    name: 'Striped Hearts',
    asset: require('../../assets/covers/sage-stripes-red-hearts.jpg'),
    aspectRatio: 1628 / 2284,
    tone: 'light',
    fallbackColor: '#E5E5D9',
    recommendedAccent: '#8F2927',
    defaultCoverStyle: 'linen',
  },
  {
    id: 'silk-whisper-heart',
    name: 'Silk Whisper',
    asset: require('../../assets/covers/silk-whisper-heart.jpg'),
    aspectRatio: 2300 / 3220,
    tone: 'light',
    fallbackColor: '#ECE7E2',
    recommendedAccent: '#B58994',
    defaultCoverStyle: 'pastel',
  },
  {
    id: 'sketch-you-and-me',
    name: 'You & Me Sketch',
    asset: require('../../assets/covers/sketch-you-and-me.jpg'),
    aspectRatio: 2120 / 2968,
    tone: 'light',
    fallbackColor: '#F2EEE7',
    recommendedAccent: '#23201E',
    defaultCoverStyle: 'linen',
  },
  {
    id: 'sky-blue-single-daisy',
    name: 'Sky Blue Daisy',
    asset: require('../../assets/covers/sky-blue-single-daisy.jpg'),
    aspectRatio: 2300 / 3220,
    tone: 'light',
    fallbackColor: '#C9DCE7',
    recommendedAccent: '#759BB2',
    defaultCoverStyle: 'pastel',
  },
  {
    id: 'sky-stripe-daisies',
    name: 'Sky Stripe Daisies',
    asset: require('../../assets/covers/sky-stripe-daisies.jpg'),
    aspectRatio: 1980 / 2856,
    tone: 'light',
    fallbackColor: '#EDF1F2',
    recommendedAccent: '#7D9AB4',
    defaultCoverStyle: 'pastel',
  },
  {
    id: 'soft-blush-tulips',
    name: 'Soft Tulips',
    asset: require('../../assets/covers/soft-blush-tulips.jpg'),
    aspectRatio: 2496 / 3496,
    tone: 'light',
    fallbackColor: '#F7F3ED',
    recommendedAccent: '#C9989E',
    defaultCoverStyle: 'pastel',
  },
  {
    id: 'sunny-cloud-doodles',
    name: 'Sunny Clouds',
    asset: require('../../assets/covers/sunny-cloud-doodles.jpg'),
    aspectRatio: 2292 / 3212,
    tone: 'light',
    fallbackColor: '#EEDEC9',
    recommendedAccent: '#D4A84E',
    defaultCoverStyle: 'pastel',
  },
  {
    id: 'taupe-fuzzy-hearts',
    name: 'Taupe Fuzzy Hearts',
    asset: require('../../assets/covers/taupe-fuzzy-hearts.jpg'),
    aspectRatio: 1472 / 2060,
    tone: 'light',
    fallbackColor: '#DDD9D3',
    recommendedAccent: '#8E8477',
    defaultCoverStyle: 'linen',
  },
  {
    id: 'taupe-gingham-bows',
    name: 'Taupe Gingham Bows',
    asset: require('../../assets/covers/taupe-gingham-bows.jpg'),
    aspectRatio: 2112 / 2960,
    tone: 'light',
    fallbackColor: '#D8CFC2',
    recommendedAccent: '#63534A',
    defaultCoverStyle: 'linen',
  },
  {
    id: 'velvet-hearts-butterflies',
    name: 'Velvet Butterflies',
    asset: require('../../assets/covers/velvet-hearts-butterflies.jpg'),
    aspectRatio: 2300 / 3220,
    tone: 'light',
    fallbackColor: '#E6DDD1',
    recommendedAccent: '#6D2C2B',
    defaultCoverStyle: 'leather',
  },
  {
    id: 'vintage-collage-love-you',
    name: 'Vintage Love Zine',
    asset: require('../../assets/covers/vintage-collage-love-you.jpg'),
    aspectRatio: 2300 / 3220,
    tone: 'dark',
    fallbackColor: '#5B5650',
    recommendedAccent: '#B5897D',
    defaultCoverStyle: 'kraft',
  },
  {
    id: 'vintage-violet-gears',
    name: 'Vintage Clockwork',
    asset: require('../../assets/covers/vintage-violet-gears.jpg'),
    aspectRatio: 2284 / 3200,
    tone: 'dark',
    fallbackColor: '#8B817C',
    recommendedAccent: '#584B5C',
    defaultCoverStyle: 'leather',
  },
  {
    id: 'violet-textured-hearts',
    name: 'Violet Hearts',
    asset: require('../../assets/covers/violet-textured-hearts.jpg'),
    aspectRatio: 2300 / 3220,
    tone: 'light',
    fallbackColor: '#DFDACD',
    recommendedAccent: '#5A3275',
    defaultCoverStyle: 'linen',
  },
  {
    id: 'woodland-mushroom-doodles',
    name: 'Woodland Mushrooms',
    asset: require('../../assets/covers/woodland-mushroom-doodles.jpg'),
    aspectRatio: 1472 / 2060,
    tone: 'light',
    fallbackColor: '#F3EEE4',
    recommendedAccent: '#8F463D',
    defaultCoverStyle: 'kraft',
  },
] as const;

export const DEFAULT_COVER: JournalCoverAsset = JOURNAL_COVERS[0];
export const DEFAULT_COVER_ID: string = DEFAULT_COVER.id;

const COVERS_BY_ID: Record<string, JournalCoverAsset> = Object.fromEntries(
  JOURNAL_COVERS.map((cover) => [cover.id, cover])
);

export function getCoverById(
  coverId?: string | null
): JournalCoverAsset | undefined {
  if (!coverId) return undefined;
  return COVERS_BY_ID[coverId];
}

/**
 * Resolves a cover identifier to a bundled asset, falling back gracefully
 * to the default cover when the identifier is missing or unrecognized.
 */
export function resolveCoverAsset(
  coverId?: string | null
): JournalCoverAsset {
  if (coverId && COVERS_BY_ID[coverId]) {
    return COVERS_BY_ID[coverId];
  }
  return DEFAULT_COVER;
}

export interface ResolvedJournalCoverSource {
  kind: 'preset' | 'uri' | 'palette';
  source?: number | { uri: string };
  presetCover?: JournalCoverAsset;
}

/**
 * Centralizes cover image resolution across cards, lists, previews, and detail screens.
 */
export function resolveJournalCoverSource(params: {
  coverId?: string | null;
  coverType?: string | null;
  coverImageUri?: string | null;
}): ResolvedJournalCoverSource {
  const { coverId, coverType, coverImageUri } = params;

  if (coverType === 'palette') {
    return { kind: 'palette' };
  }

  if (coverId) {
    const resolved = resolveCoverAsset(coverId);
    return {
      kind: 'preset',
      source: resolved.asset,
      presetCover: resolved,
    };
  }

  if (coverType === 'preset') {
    return {
      kind: 'preset',
      source: DEFAULT_COVER.asset,
      presetCover: DEFAULT_COVER,
    };
  }

  if (coverImageUri) {
    return {
      kind: 'uri',
      source: { uri: coverImageUri },
    };
  }

  return { kind: 'palette' };
}
