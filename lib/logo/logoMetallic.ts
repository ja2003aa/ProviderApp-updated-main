export type LogoFinish = 'flat' | 'matte' | 'glossy';

type GradientStop = {
  offset: string;
  color: string;
  opacity?: number;
};

function isLightLogoColor(color: string): boolean {
  const normalized = color.trim().toLowerCase();
  return normalized === '#fff' || normalized === '#ffffff' || normalized === 'white';
}

/** Platinum / silver metallic ramp for white marks on purple backgrounds. */
function platinumMetallicStops(finish: Exclude<LogoFinish, 'flat'>): GradientStop[] {
  if (finish === 'matte') {
    return [
      { offset: '0%', color: '#F4F4F7' },
      { offset: '42%', color: '#D8D8E0' },
      { offset: '100%', color: '#F0F0F5' },
    ];
  }

  return [
    { offset: '0%', color: '#FFFFFF' },
    { offset: '22%', color: '#ECECF2' },
    { offset: '48%', color: '#B8B8C6' },
    { offset: '62%', color: '#F5F5FA' },
    { offset: '100%', color: '#FFFFFF' },
  ];
}

/** Soft violet metallic ramp for the primary brand color. */
function violetMetallicStops(baseColor: string, finish: Exclude<LogoFinish, 'flat'>): GradientStop[] {
  if (finish === 'matte') {
    return [
      { offset: '0%', color: '#D9CFE8' },
      { offset: '50%', color: baseColor },
      { offset: '100%', color: '#B9A8CF' },
    ];
  }

  return [
    { offset: '0%', color: '#F0E9F8' },
    { offset: '18%', color: '#C9B8DC' },
    { offset: '42%', color: baseColor },
    { offset: '58%', color: '#6F5F86' },
    { offset: '78%', color: baseColor },
    { offset: '100%', color: '#E2D6F0' },
  ];
}

export function getMetallicStrokeStops(
  baseColor: string,
  finish: Exclude<LogoFinish, 'flat'>
): GradientStop[] {
  return isLightLogoColor(baseColor)
    ? platinumMetallicStops(finish)
    : violetMetallicStops(baseColor, finish);
}

export function getMetallicShadowColor(baseColor: string): string {
  return isLightLogoColor(baseColor) ? 'rgba(18, 12, 28, 0.22)' : 'rgba(42, 28, 58, 0.28)';
}

export function getGlossHighlightStops(): GradientStop[] {
  return [
    { offset: '0%', color: '#FFFFFF', opacity: 0.72 },
    { offset: '38%', color: '#FFFFFF', opacity: 0.18 },
    { offset: '100%', color: '#FFFFFF', opacity: 0 },
  ];
}

/** Linear gradient colors for masked / metallic text (platinum on auth screens). */
export function getPlatinumMetallicTextColors(finish: Exclude<LogoFinish, 'flat'> = 'glossy'): string[] {
  return getMetallicStrokeStops('#ffffff', finish).map((stop) => stop.color);
}

export const PLATINUM_METALLIC = {
  highlight: '#FFFFFF',
  midLight: '#ECECF2',
  mid: '#B8B8C6',
  midBright: '#F5F5FA',
  shadow: 'rgba(36, 28, 48, 0.38)',
  soft: 'rgba(236, 236, 242, 0.92)',
  muted: 'rgba(220, 220, 230, 0.82)',
} as const;
