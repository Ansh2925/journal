export const DIARY_THEME = {
  bgDesk: '#F7F1E7',
  bgCard: '#FFFDF8',
  bgSoft: '#EFE6D8',
  bgPill: '#F2E9DB',
  borderWarm: '#E4D8C5',
  borderStrong: '#D3C2A8',
  inkPrimary: '#3A2E25',
  inkSecondary: '#6F5E50',
  inkMuted: '#9B8979',
  accentTerracotta: '#C26D53',
  accentSage: '#6E8B6D',
  accentGold: '#C99E4E',
  accentDanger: '#B84A4A',
  shadowColor: '#3A281A',
} as const;

export function getTextColorForBackground(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return DIARY_THEME.inkPrimary;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.45 ? '#FBF5EC' : '#3A2E25';
}
