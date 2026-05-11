import Constants from 'expo-constants';

/**
 * Support / onboarding contact configuration.
 *
 * Read from `app.json` -> `expo.extra.support`. Override per env in EAS / runtime
 * configuration without touching code.
 */
type SupportConfig = {
  whatsappNumber: string;
};

const DEFAULT_SUPPORT: SupportConfig = {
  // Saudi Arabia E.164 placeholder; replace via app.json `extra.support.whatsappNumber`.
  whatsappNumber: '+966500000000',
};

function readExtraSupport(): Partial<SupportConfig> | undefined {
  const extra =
    (Constants.expoConfig?.extra as { support?: Partial<SupportConfig> } | undefined) ||
    ((Constants as any).manifest?.extra as { support?: Partial<SupportConfig> } | undefined);
  return extra?.support;
}

export function getSupportConfig(): SupportConfig {
  const fromExtra = readExtraSupport();
  return {
    whatsappNumber:
      fromExtra?.whatsappNumber && fromExtra.whatsappNumber.trim().length > 0
        ? fromExtra.whatsappNumber
        : DEFAULT_SUPPORT.whatsappNumber,
  };
}

/**
 * Strip any non-digit characters. WhatsApp deep links (`https://wa.me/<digits>`)
 * require digits only — no leading `+`, no spaces, no dashes.
 */
export function whatsappNumberToDigits(raw: string): string {
  return raw.replace(/\D+/g, '');
}
