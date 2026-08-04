export const AVATAR_PALETTE = [
  { bg: '#ebe4f5', fg: '#6b5a94' },
  { bg: '#e8eef5', fg: '#4f6785' },
  { bg: '#f3e9e4', fg: '#8a6550' },
  { bg: '#e6f2ea', fg: '#4a7a5c' },
  { bg: '#f3e6ee', fg: '#84506a' },
] as const;

export const AVATAR_PALETTE_SIZE = AVATAR_PALETTE.length;

export function getPersonInitial(name?: string | null): string {
  const trimmed = (name || '').trim();
  return trimmed ? trimmed.charAt(0) : '؟';
}

export function pickRandomAvatarColorIndex(): number {
  return Math.floor(Math.random() * AVATAR_PALETTE_SIZE);
}

export function normalizeAvatarColorIndex(value: unknown): number | null {
  if (typeof value === 'number' && Number.isInteger(value)) {
    if (value >= 0 && value < AVATAR_PALETTE_SIZE) return value;
    return null;
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isInteger(parsed) && parsed >= 0 && parsed < AVATAR_PALETTE_SIZE) {
      return parsed;
    }
  }
  return null;
}

export function getAvatarColorsByIndex(index: number) {
  const normalized = normalizeAvatarColorIndex(index) ?? 0;
  return AVATAR_PALETTE[normalized] || AVATAR_PALETTE[0];
}

/** Stable fallback before a color is saved in Firestore. */
export function getAvatarColors(seed?: string | null) {
  const value = seed || '';
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash + value.charCodeAt(i) * (i + 1)) % AVATAR_PALETTE.length;
  }
  return AVATAR_PALETTE[hash] || AVATAR_PALETTE[0];
}

export function resolveAvatarColors(options: {
  colorIndex?: unknown;
  seed?: string | null;
}) {
  const persisted = normalizeAvatarColorIndex(options.colorIndex);
  if (persisted !== null) {
    return getAvatarColorsByIndex(persisted);
  }
  return getAvatarColors(options.seed);
}

export function resolveUserAvatarUrl(data: Record<string, unknown> | null | undefined): string | null {
  if (!data) return null;
  const candidates = [
    data.profileImage,
    data.photoURL,
    data.avatar,
    data.image,
    data.photo,
    data.profilePhoto,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim()) {
      return candidate.trim();
    }
  }
  return null;
}
