import { PAPER_BACKGROUNDS } from './constants';
import { PageObject, PageTemplate } from './types';

function createId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export const PAGE_TEMPLATES: PageTemplate[] = [
  {
    id: 'blank-warm',
    name: 'Blank Page',
    description: 'Clean warm cream paper ready for freeform notes.',
    pageType: 'freeform',
    background: PAPER_BACKGROUNDS[0],
    createObjects: (): PageObject[] => [],
  },
  {
    id: 'daily-reflection',
    name: 'Daily Diary',
    description: 'Handwritten title, gratitude prompt, and a cozy sticky note.',
    pageType: 'diary',
    background: PAPER_BACKGROUNDS[3],
    createObjects: (): PageObject[] => [
      {
        id: createId('txt'),
        objectType: 'text',
        position: { x: 430, y: 170 },
        dimensions: { width: 700, height: 110 },
        rotation: 0,
        layerOrder: 1,
        opacity: 1,
        content: {
          text: 'Today’s Quiet Moments',
          fontId: 'script',
          fontSize: 54,
          color: '#3A2F28',
          align: 'left',
          highlightColor: '#F6E2B3',
        },
      },
      {
        id: createId('txt'),
        objectType: 'text',
        position: { x: 450, y: 470 },
        dimensions: { width: 740, height: 420 },
        rotation: 0,
        layerOrder: 2,
        opacity: 1,
        content: {
          text: 'Write down what stayed with you today—small conversations, morning coffee, or a thought worth keeping.',
          fontId: 'handwriting',
          fontSize: 34,
          color: '#5A4D45',
          align: 'left',
        },
      },
      {
        id: createId('note'),
        objectType: 'sticky_note',
        position: { x: 760, y: 1090 },
        dimensions: { width: 340, height: 300 },
        rotation: -0.05,
        layerOrder: 3,
        opacity: 1,
        content: {
          text: 'Little reminder:\nGo at your own gentle pace.',
          noteColor: '#FCECA8',
          textColor: '#4A3B2C',
          fontId: 'handwriting',
          style: 'taped',
        },
      },
      {
        id: createId('stk'),
        objectType: 'sticker',
        position: { x: 220, y: 1140 },
        dimensions: { width: 170, height: 170 },
        rotation: -0.08,
        layerOrder: 4,
        opacity: 1,
        content: {
          stickerId: 'warm-tea-mug',
        },
      },
    ],
  },
  {
    id: 'monthly-scrapbook',
    name: 'Scrapbook Grid',
    description: 'Grid paper with header card, favorite notes, and botanical accents.',
    pageType: 'scrapbook',
    background: PAPER_BACKGROUNDS[1],
    createObjects: (): PageObject[] => [
      {
        id: createId('note'),
        objectType: 'sticky_note',
        position: { x: 310, y: 210 },
        dimensions: { width: 420, height: 160 },
        rotation: -0.02,
        layerOrder: 1,
        opacity: 1,
        content: {
          text: 'Monthly Highlights',
          noteColor: '#FADCE0',
          textColor: '#563339',
          fontId: 'serif',
          style: 'taped',
        },
      },
      {
        id: createId('txt'),
        objectType: 'text',
        position: { x: 760, y: 510 },
        dimensions: { width: 380, height: 340 },
        rotation: 0,
        layerOrder: 2,
        opacity: 1,
        content: {
          text: 'Favourites lately\n• Warm morning tea\n• Slow walks outside\n• Reading before bed',
          fontId: 'handwriting',
          fontSize: 30,
          color: '#3A2F28',
          align: 'left',
        },
      },
      {
        id: createId('stk'),
        objectType: 'sticker',
        position: { x: 830, y: 200 },
        dimensions: { width: 165, height: 190 },
        rotation: 0.12,
        layerOrder: 3,
        opacity: 1,
        content: {
          stickerId: 'pressed-herb',
        },
      },
      {
        id: createId('stk'),
        objectType: 'sticker',
        position: { x: 240, y: 1080 },
        dimensions: { width: 180, height: 180 },
        rotation: -0.06,
        layerOrder: 4,
        opacity: 1,
        content: {
          stickerId: 'sunflower-bloom',
        },
      },
    ],
  },
  {
    id: 'midnight-dream',
    name: 'Starry Night',
    description: 'Deep indigo dotted page with chalk typography and crescent moon.',
    pageType: 'diary',
    background: PAPER_BACKGROUNDS[7],
    createObjects: (): PageObject[] => [
      {
        id: createId('txt'),
        objectType: 'text',
        position: { x: 540, y: 240 },
        dimensions: { width: 780, height: 130 },
        rotation: 0,
        layerOrder: 1,
        opacity: 1,
        content: {
          text: 'Late Night Reflections',
          fontId: 'script',
          fontSize: 56,
          color: '#FBF6EE',
          align: 'center',
        },
      },
      {
        id: createId('txt'),
        objectType: 'text',
        position: { x: 540, y: 590 },
        dimensions: { width: 780, height: 420 },
        rotation: 0,
        layerOrder: 2,
        opacity: 0.94,
        content: {
          text: 'Before the day ends, let go of what felt heavy and write down one quiet thing you are grateful for.',
          fontId: 'handwriting',
          fontSize: 36,
          color: '#E6E9F5',
          align: 'center',
        },
      },
      {
        id: createId('stk'),
        objectType: 'sticker',
        position: { x: 540, y: 1140 },
        dimensions: { width: 190, height: 190 },
        rotation: 0,
        layerOrder: 3,
        opacity: 1,
        content: {
          stickerId: 'crescent-moon',
        },
      },
    ],
  },
];

export function getTemplateById(templateId: string): PageTemplate | undefined {
  return PAGE_TEMPLATES.find((template) => template.id === templateId);
}
