import type { ProviderProfile } from './types';

type ProviderLogoFields = Pick<ProviderProfile, 'logo' | 'profileImage'>;

/** Business logo for artist/salon branding — never the personal profile image. */
export function resolveProviderLogoUrl(
  profile: ProviderLogoFields | null | undefined
): string | null {
  const logo = profile?.logo?.trim();
  if (logo) return logo;

  const legacy = profile?.profileImage?.trim();
  if (legacy) return legacy;

  return null;
}
