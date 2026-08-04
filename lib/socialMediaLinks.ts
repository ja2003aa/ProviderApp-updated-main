export type SocialPlatform = 'instagram' | 'tiktok' | 'snapchat';

const URL_PREFIXES: Record<SocialPlatform, string> = {
  instagram: 'https://instagram.com/',
  tiktok: 'https://tiktok.com/@',
  snapchat: 'https://snapchat.com/add/',
};

/**
 * Extract plain username from a stored URL, @handle, or raw username.
 */
export function extractSocialUsername(
  platform: SocialPlatform,
  value?: string | null
): string {
  const trimmed = value?.trim();
  if (!trimmed) return '';

  if (!/^https?:\/\//i.test(trimmed)) {
    return trimmed.replace(/^@/, '');
  }

  try {
    const url = new URL(trimmed);
    const segments = url.pathname.split('/').filter(Boolean);

    switch (platform) {
      case 'instagram':
        return segments[0]?.replace(/^@/, '') || '';
      case 'tiktok':
        return segments[0]?.replace(/^@/, '') || '';
      case 'snapchat':
        if (segments[0] === 'add' && segments[1]) {
          return segments[1];
        }
        return segments[segments.length - 1]?.replace(/^@/, '') || '';
      default:
        return trimmed.replace(/^@/, '');
    }
  } catch {
    return trimmed.replace(/^@/, '');
  }
}

/**
 * Normalize a social handle or partial URL into a full https link.
 * Accepts full URLs, @username, or plain username.
 */
export function toSocialMediaUrl(
  platform: SocialPlatform,
  value?: string | null
): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  const handle = trimmed.replace(/^@/, '').replace(/\/$/, '');
  if (!handle) return null;

  return `${URL_PREFIXES[platform]}${handle}`;
}

export type SocialMediaLinks = {
  instagram?: string | null;
  tiktok?: string | null;
  snapchat?: string | null;
};

export type SocialMediaUsernames = {
  instagram?: string;
  tiktok?: string;
  snapchat?: string;
};

export function buildSocialMediaPayload(usernames: SocialMediaUsernames): {
  socialMedia: SocialMediaLinks;
  contact: {
    instagramUrl: string | null;
    tiktokUrl: string | null;
    snapchatUrl: string | null;
  };
} {
  const instagram = toSocialMediaUrl('instagram', usernames.instagram);
  const tiktok = toSocialMediaUrl('tiktok', usernames.tiktok);
  const snapchat = toSocialMediaUrl('snapchat', usernames.snapchat);

  return {
    socialMedia: { instagram, tiktok, snapchat },
    contact: {
      instagramUrl: instagram,
      tiktokUrl: tiktok,
      snapchatUrl: snapchat,
    },
  };
}

export function resolveSocialMediaLinks(
  socialMedia?: SocialMediaLinks | null,
  contact?: {
    instagramUrl?: string | null;
    tiktokUrl?: string | null;
    snapchatUrl?: string | null;
  } | null
): { instagram: string | null; tiktok: string | null; snapchat: string | null } {
  return {
    instagram: toSocialMediaUrl(
      'instagram',
      contact?.instagramUrl ?? socialMedia?.instagram
    ),
    tiktok: toSocialMediaUrl('tiktok', contact?.tiktokUrl ?? socialMedia?.tiktok),
    snapchat: toSocialMediaUrl(
      'snapchat',
      contact?.snapchatUrl ?? socialMedia?.snapchat
    ),
  };
}
