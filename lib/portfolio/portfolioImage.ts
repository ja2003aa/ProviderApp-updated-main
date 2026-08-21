/**
 * Portfolio / work photo with LinkedIn-style focus metadata.
 * Original image URL is kept; scale + focal point drive cover positioning
 * in every frame size (profile hero, home card, etc.).
 */

export type PortfolioImageEntry = {
  url: string;
  /** Zoom multiplier on top of cover-fit. 1 = cover, >1 = zoomed in. */
  scale?: number;
  /** Horizontal focal point in image coords (0 = left, 1 = right). Default 0.5 */
  focalX?: number;
  /** Vertical focal point in image coords (0 = top, 1 = bottom). Default 0.5 */
  focalY?: number;
};

export type PortfolioImageInput = string | PortfolioImageEntry | null | undefined;

export const DEFAULT_PORTFOLIO_FOCUS = {
  scale: 1,
  focalX: 0.5,
  focalY: 0.5,
} as const;

/** Profile hero approx. frame (customer app). */
export const PROFILE_PREVIEW = { width: 390, height: 360 } as const;
/** Home card approx. frame (customer app). */
export const HOME_CARD_PREVIEW = { width: 358, height: 136 } as const;

/** Reject uploads below this short edge (px). */
export const MIN_PORTFOLIO_SHORT_EDGE = 640;
/** Reject uploads below this long edge (px). */
export const MIN_PORTFOLIO_LONG_EDGE = 960;

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

export function normalizePortfolioImage(input: PortfolioImageInput): PortfolioImageEntry | null {
  if (!input) return null;
  if (typeof input === 'string') {
    const url = input.trim();
    if (!url) return null;
    return { url, ...DEFAULT_PORTFOLIO_FOCUS };
  }
  if (typeof input === 'object' && typeof input.url === 'string') {
    const url = input.url.trim();
    if (!url) return null;
    const scale = Number(input.scale);
    const focalX = Number(input.focalX);
    const focalY = Number(input.focalY);
    return {
      url,
      scale: Number.isFinite(scale) && scale >= 1 ? clamp(scale, 1, 4) : 1,
      focalX: Number.isFinite(focalX) ? clamp(focalX, 0, 1) : 0.5,
      focalY: Number.isFinite(focalY) ? clamp(focalY, 0, 1) : 0.5,
    };
  }
  return null;
}

export function normalizePortfolioImages(
  inputs: PortfolioImageInput[] | null | undefined
): PortfolioImageEntry[] {
  if (!Array.isArray(inputs)) return [];
  return inputs.map(normalizePortfolioImage).filter((x): x is PortfolioImageEntry => !!x);
}

export function getPortfolioImageUrl(input: PortfolioImageInput): string | null {
  return normalizePortfolioImage(input)?.url ?? null;
}

export function portfolioImagesToUrlList(
  inputs: PortfolioImageInput[] | null | undefined
): string[] {
  return normalizePortfolioImages(inputs).map((entry) => entry.url);
}

export type CoverLayout = {
  width: number;
  height: number;
  translateX: number;
  translateY: number;
};

/**
 * Compute cover layout for a frame given image size + focus metadata.
 */
export function computeCoverLayout(
  imageWidth: number,
  imageHeight: number,
  frameWidth: number,
  frameHeight: number,
  focus: Pick<PortfolioImageEntry, 'scale' | 'focalX' | 'focalY'> = DEFAULT_PORTFOLIO_FOCUS
): CoverLayout {
  if (imageWidth <= 0 || imageHeight <= 0 || frameWidth <= 0 || frameHeight <= 0) {
    return { width: frameWidth, height: frameHeight, translateX: 0, translateY: 0 };
  }

  const scaleMul = clamp(Number(focus.scale) || 1, 1, 4);
  const focalX = clamp(Number(focus.focalX) ?? 0.5, 0, 1);
  const focalY = clamp(Number(focus.focalY) ?? 0.5, 0, 1);

  const coverScale = Math.max(frameWidth / imageWidth, frameHeight / imageHeight);
  const displayScale = coverScale * scaleMul;
  const width = imageWidth * displayScale;
  const height = imageHeight * displayScale;

  let translateX = frameWidth / 2 - focalX * width;
  let translateY = frameHeight / 2 - focalY * height;

  // Keep frame fully covered
  const minX = frameWidth - width;
  const minY = frameHeight - height;
  translateX = clamp(translateX, Math.min(0, minX), 0);
  translateY = clamp(translateY, Math.min(0, minY), 0);

  return { width, height, translateX, translateY };
}

export function validatePortfolioResolution(
  width: number,
  height: number
): { valid: boolean; message?: string } {
  const shortEdge = Math.min(width, height);
  const longEdge = Math.max(width, height);
  if (shortEdge < MIN_PORTFOLIO_SHORT_EDGE || longEdge < MIN_PORTFOLIO_LONG_EDGE) {
    return {
      valid: false,
      message: `جودة الصورة منخفضة. الرجاء اختيار صورة أوضح (على الأقل ${MIN_PORTFOLIO_LONG_EDGE}×${MIN_PORTFOLIO_SHORT_EDGE} بكسل).`,
    };
  }
  return { valid: true };
}
