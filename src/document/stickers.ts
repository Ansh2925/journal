import { StickerCategory, StickerCollection, StickerDefinition } from './types';

export const STICKER_CATEGORIES: { id: StickerCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'flowers', label: 'Flowers' },
  { id: 'plants', label: 'Plants' },
  { id: 'cute', label: 'Cute' },
  { id: 'weather_seasons', label: 'Weather & Seasons' },
  { id: 'work', label: 'Work' },
  { id: 'entertainment', label: 'Entertainment' },
  { id: 'study', label: 'Study' },
  { id: 'agenda', label: 'Agenda' },
  { id: 'festival', label: 'Festival' },
  { id: 'love', label: 'Love' },
  { id: 'party', label: 'Party' },
  { id: 'fashion', label: 'Fashion' },
  { id: 'text', label: 'Text' },
  { id: 'activities', label: 'Activities' },
  { id: 'alphabets', label: 'Alphabets'},
];

interface CollectionSeed {
  id: string;
  name: string;
  category: StickerCategory;
  cardColor: string;
  items: { id: string; name: string }[];
}

const COLLECTION_SEEDS: CollectionSeed[] = [
  {
    id: 'tulip',
    name: 'Tulip',
    category: 'flowers',
    cardColor: '#F7DFE7',
    items: [
      { id: 'tulip-pink', name: 'Pink Tulip' },
      { id: 'tulip-coral', name: 'Coral Tulip' },
      { id: 'tulip-yellow', name: 'Butter Tulip' },
      { id: 'tulip-lilac', name: 'Lilac Tulip' },
    ],
  },
  {
    id: 'roses',
    name: 'Roses',
    category: 'flowers',
    cardColor: '#EBE8D8',
    items: [
      { id: 'rose-blush', name: 'Blush Rose' },
      { id: 'rose-crimson', name: 'Velvet Rose' },
      { id: 'rose-peach', name: 'Peach Rose' },
      { id: 'rose-bud', name: 'Rose Bud' },
    ],
  },
  {
    id: 'sun-plant',
    name: 'Sun Plant',
    category: 'flowers',
    cardColor: '#F7DFE7',
    items: [
      { id: 'sunflower-happy', name: 'Sunny Bloom' },
      { id: 'sunflower-bloom', name: 'Sunflower' },
      { id: 'sunflower-sprout', name: 'Mini Sun' },
      { id: 'daisy-sunny', name: 'Meadow Daisy' },
    ],
  },
  {
    id: 'cactus',
    name: 'Cactus',
    category: 'plants',
    cardColor: '#EBE8D8',
    items: [
      { id: 'cactus-pot', name: 'Potted Cactus' },
      { id: 'cactus-tall', name: 'Saguaro' },
      { id: 'cactus-mint', name: 'Mint Pot' },
      { id: 'succulent-bowl', name: 'Succulent' },
    ],
  },
  {
    id: 'garden-plant',
    name: 'Garden Plant',
    category: 'plants',
    cardColor: '#F7DFE7',
    items: [
      { id: 'pressed-herb', name: 'Pressed Herb' },
      { id: 'monstera-pot', name: 'Monstera' },
      { id: 'autumn-leaf', name: 'Autumn Leaf' },
      { id: 'watering-can', name: 'Watering Can' },
    ],
  },
  {
    id: 'coffee',
    name: 'Coffee',
    category: 'cute',
    cardColor: '#F7DFE7',
    items: [
      { id: 'iced-latte', name: 'Iced Latte' },
      { id: 'warm-tea-mug', name: 'Warm Mug' },
      { id: 'croissant-cute', name: 'Croissant' },
      { id: 'matcha-cup', name: 'Matcha Latte' },
    ],
  },
  {
    id: 'cat',
    name: 'Cat',
    category: 'cute',
    cardColor: '#EBE8D8',
    items: [
      { id: 'tabby-cat', name: 'Sleepy Cat' },
      { id: 'cat-calico', name: 'Cream Kitty' },
      { id: 'cat-grey', name: 'Misty Cat' },
      { id: 'cat-pink', name: 'Blush Kitty' },
    ],
  },
  {
    id: 'bear',
    name: 'Bear',
    category: 'cute',
    cardColor: '#F7DFE7',
    items: [
      { id: 'bear-heart', name: 'Love Bear' },
      { id: 'bear-honey', name: 'Honey Bear' },
      { id: 'bear-polar', name: 'Polar Cub' },
      { id: 'bear-cocoa', name: 'Cocoa Bear' },
    ],
  },
  {
    id: 'cherry',
    name: 'Cherry',
    category: 'cute',
    cardColor: '#EBE8D8',
    items: [
      { id: 'cherry-smile', name: 'Twin Cherries' },
      { id: 'cherry-blush', name: 'Shy Cherries' },
      { id: 'strawberry-cute', name: 'Berry Smile' },
      { id: 'peach-happy', name: 'Peachy' },
    ],
  },
  {
    id: 'rainbow',
    name: 'Rainbow',
    category: 'weather_seasons',
    cardColor: '#F7DFE7',
    items: [
      { id: 'rainbow-cloud', name: 'Cloud Rainbow' },
      { id: 'rainbow-sun', name: 'Sunny Arc' },
      { id: 'rainbow-star', name: 'Starry Arc' },
      { id: 'crescent-moon', name: 'Crescent Moon' },
    ],
  },
  {
    id: 'snow',
    name: 'Snow',
    category: 'weather_seasons',
    cardColor: '#EBE8D8',
    items: [
      { id: 'snow-cloud', name: 'Snow Cloud' },
      { id: 'snowman-scarf', name: 'Cozy Snowman' },
      { id: 'snowflake-cute', name: 'Snowflake' },
      { id: 'holiday-pine', name: 'Winter Pine' },
    ],
  },
  {
    id: 'rain',
    name: 'Rain',
    category: 'weather_seasons',
    cardColor: '#F7DFE7',
    items: [
      { id: 'rain-cloud', name: 'Rain Cloud' },
      { id: 'raindrop-happy', name: 'Raindrop' },
      { id: 'umbrella-pastel', name: 'Umbrella' },
      { id: 'rain-boots', name: 'Rain Boots' },
    ],
  },
  {
    id: 'school',
    name: 'School',
    category: 'study',
    cardColor: '#EBE8D8',
    items: [
      { id: 'backpack-mint', name: 'Backpack' },
      { id: 'book-stack', name: 'Book Stack' },
      { id: 'pencil-cup', name: 'Pencil Jar' },
      { id: 'globe-pastel', name: 'Study Globe' },
    ],
  },
  {
    id: 'music',
    name: 'Music',
    category: 'entertainment',
    cardColor: '#F7DFE7',
    items: [
      { id: 'headphones-pink', name: 'Headphones' },
      { id: 'vinyl-record', name: 'Vinyl Record' },
      { id: 'music-notes', name: 'Melody Notes' },
      { id: 'cassette-retro', name: 'Retro Tape' },
      { id: 'love-music-timeline', name: 'Love Music Timeline' },
    ],
  },
  {
    id: 'bookmarks',
    name: 'Bookmarks',
    category: 'agenda',
    cardColor: '#EBE8D8',
    items: [
      { id: 'bookmark-ribbon', name: 'Ribbon Mark' },
      { id: 'calendar-mini', name: 'Day Planner' },
      { id: 'clock-desk', name: 'Alarm Clock' },
      { id: 'sticky-tab', name: 'Checklist' },
    ],
  },
  {
    id: 'love',
    name: 'Love',
    category: 'love',
    cardColor: '#F7DFE7',
    items: [
      { id: 'mood-cozy-heart', name: 'Warm Heart' },
      { id: 'love-letter', name: 'Love Letter' },
      { id: 'sparkle-hearts', name: 'Twin Hearts' },
      { id: 'wax-heart-seal', name: 'Wax Seal' },
      { id: 'love-ballons', name: 'Love Ballons' },
      { id: 'love-cats', name: 'Love Cats' },
      { id: '11-11', name: '11-11' },
      { id: 'love-hands', name: 'Love Hands' },
    ],
  },
  {
    id: 'work-desk',
    name: 'Work Desk',
    category: 'work',
    cardColor: '#EBE8D8',
    items: [
      { id: 'laptop-cozy', name: 'Laptop' },
      { id: 'camera-vintage', name: 'Camera' },
      { id: 'notepad-pen', name: 'Journal Pad' },
      { id: 'desk-lamp', name: 'Desk Lamp' },
    ],
  },
  {
    id: 'festival',
    name: 'Festival',
    category: 'festival',
    cardColor: '#F7DFE7',
    items: [
      { id: 'mood-sparkles', name: 'Golden Stars' },
      { id: 'lantern-glow', name: 'Paper Lantern' },
      { id: 'firework-spark', name: 'Sparkler' },
      { id: 'star-garland', name: 'Bunting Flag' },
    ],
  },
  {
    id: 'party',
    name: 'Party',
    category: 'party',
    cardColor: '#EBE8D8',
    items: [
      { id: 'strawberry-cake', name: 'Birthday Cake' },
      { id: 'party-balloons', name: 'Balloons' },
      { id: 'gift-box', name: 'Gift Box' },
      { id: 'confetti-popper', name: 'Party Popper' },
    ],
  },
  {
    id: 'fashion',
    name: 'Fashion',
    category: 'fashion',
    cardColor: '#F7DFE7',
    items: [
      { id: 'sunglasses-retro', name: 'Sunglasses' },
      { id: 'tote-bag', name: 'Canvas Tote' },
      { id: 'ribbon-bow', name: 'Satin Bow' },
      { id: 'beret-hat', name: 'Cozy Beret' },
    ],
  },
  {
    id: 'text',
    name: 'Text',
    category: 'text',
    cardColor: '#F7DFE7',
    items: [
      { id: 'memories', name: 'Memories' },
      { id: 'cutie-pie', name: 'Cutie Pie' },

    ],
  },
  {
    id: 'activities',
    name: 'Activities',
    category: 'activities',
    cardColor: '#EBE8D8',
    items: [
      { id: 'bicycle-mint', name: 'City Bike' },
      { id: 'picnic-basket', name: 'Picnic Basket' },
      { id: 'paint-palette', name: 'Paint Palette' },
      { id: 'camping-tent', name: 'Cozy Tent' },
    ],
  },
  {
    id: 'alphabets',
    name: 'Alphabets',
    category: 'alphabets',
    cardColor: '#F7DFE7',
    items: [
      { id: 'A', name: 'A' },
      { id: 'B', name: 'B' },
      { id: 'C', name: 'C' },
      { id: 'D', name: 'D' },
      { id: 'E', name: 'E' },
      // { id: 'F', name: 'F' },
      { id: 'G', name: 'G' },
      // { id: 'H', name: 'H' },
      { id: 'I', name: 'I' },
      { id: 'J', name: 'J' },
      { id: 'K', name: 'K' },
      { id: 'L', name: 'L' },
      { id: 'M', name: 'M' },
      { id: 'N', name: 'N' },
      { id: 'O', name: 'O' },
      { id: 'P', name: 'P' },
      { id: 'Q', name: 'Q' },
      { id: 'R', name: 'R' },
      { id: 'S', name: 'S' },
      // { id: 'T', name: 'T' },
      { id: 'U', name: 'U' },
      { id: 'V', name: 'V' },
      { id: 'W', name: 'W' },
      { id: 'X', name: 'X' },
      { id: 'Y', name: 'Y' },
      { id: 'Z', name: 'Z' }
    ]
  }
];

export const STICKER_COLLECTIONS: StickerCollection[] = COLLECTION_SEEDS.map(
  (col) => ({
    id: col.id,
    name: col.name,
    category: col.category,
    cardColor: col.cardColor,
    previewStickerIds: col.items.map((item) => item.id),
    stickerIds: col.items.map((item) => item.id),
  })
);

export const STICKER_CATALOG: StickerDefinition[] = COLLECTION_SEEDS.flatMap(
  (col) =>
    col.items.map((item) => ({
      id: item.id,
      collectionId: col.id,
      name: item.name,
      category: col.category,
      assetPath: `assets/stickers/${col.id}/${item.id}.png`,
      sourceWidth: 512,
      sourceHeight: 512,
      defaultWidth: 200,
      defaultHeight: 200,
    }))
);

const LEGACY_STICKER_ALIAS: Record<string, string> = {
  'washi-rose-grid': 'love-letter',
  'washi-kraft-strip': 'notepad-pen',
  'washi-sage-dot': 'ribbon-bow',
  'mood-sunny': 'sunflower-happy',
  'butterfly-meadow': 'tulip-pink',
  'cherry-blossom': 'rose-blush',
  'amber-candle': 'lantern-glow',
};

export function resolveStickerId(stickerId: string): string {
  return LEGACY_STICKER_ALIAS[stickerId] ?? stickerId;
}

export function getStickerById(stickerId: string): StickerDefinition | undefined {
  const resolved = resolveStickerId(stickerId);
  return STICKER_CATALOG.find((item) => item.id === resolved);
}

export function getCollectionById(
  collectionId: string
): StickerCollection | undefined {
  return STICKER_COLLECTIONS.find((col) => col.id === collectionId);
}

export function getStickersByCollection(
  collectionId: string
): StickerDefinition[] {
  return STICKER_CATALOG.filter((item) => item.collectionId === collectionId);
}

export function filterCollections(
  category: StickerCategory | 'all',
  query: string
): StickerCollection[] {
  const q = query.trim().toLowerCase();
  return STICKER_COLLECTIONS.filter((col) => {
    if (category !== 'all' && col.category !== category) return false;
    if (!q) return true;
    if (col.name.toLowerCase().includes(q)) return true;
    return col.stickerIds.some((id) => {
      const st = getStickerById(id);
      return st ? st.name.toLowerCase().includes(q) : false;
    });
  });
}

export function searchStickers(
  category: StickerCategory | 'all',
  query: string
): StickerDefinition[] {
  const q = query.trim().toLowerCase();
  return STICKER_CATALOG.filter((st) => {
    if (category !== 'all' && st.category !== category) return false;
    if (!q) return true;
    const col = getCollectionById(st.collectionId);
    return (
      st.name.toLowerCase().includes(q) ||
      (col?.name.toLowerCase().includes(q) ?? false)
    );
  });
}
