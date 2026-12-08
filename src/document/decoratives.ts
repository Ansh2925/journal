import { DecorativePreset } from './types';

export const DECORATIVE_PRESETS: DecorativePreset[] = [
  {
    id: 'washi-blush',
    name: 'Blush Washi',
    variant: 'washi_tape',
    primaryColor: '#EBB6BE',
    secondaryColor: '#F7DDE1',
    defaultWidth: 260,
    defaultHeight: 54,
  },
  {
    id: 'washi-sage',
    name: 'Sage Gingham',
    variant: 'washi_tape',
    primaryColor: '#B5CCB3',
    secondaryColor: '#DCEAD9',
    defaultWidth: 260,
    defaultHeight: 54,
  },
  {
    id: 'washi-kraft',
    name: 'Kraft Tape',
    variant: 'washi_tape',
    primaryColor: '#CEAD84',
    secondaryColor: '#E3CCB0',
    defaultWidth: 260,
    defaultHeight: 54,
  },
  {
    id: 'ribbon-cream',
    name: 'Label Banner',
    variant: 'ribbon_banner',
    primaryColor: '#EFE4D0',
    secondaryColor: '#C8A97E',
    label: 'Highlight',
    defaultWidth: 340,
    defaultHeight: 82,
  },
  {
    id: 'wax-seal-terracotta',
    name: 'Wax Seal',
    variant: 'wax_seal',
    primaryColor: '#C26D53',
    secondaryColor: '#E8A893',
    defaultWidth: 120,
    defaultHeight: 120,
  },
  {
    id: 'paper-clip-brass',
    name: 'Brass Clip',
    variant: 'paper_clip',
    primaryColor: '#B8924C',
    secondaryColor: '#E6CC8F',
    defaultWidth: 72,
    defaultHeight: 150,
  },
  {
    id: 'divider-botanical',
    name: 'Page Divider',
    variant: 'divider_line',
    primaryColor: '#8B7763',
    secondaryColor: '#C8B59F',
    defaultWidth: 580,
    defaultHeight: 36,
  },
];

export function getDecorativePresetById(id: string): DecorativePreset | undefined {
  return DECORATIVE_PRESETS.find((item) => item.id === id);
}
