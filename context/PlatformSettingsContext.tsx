import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_PLATFORM_SETTINGS,
  subscribePlatformSettings,
  type PlatformSettings,
} from '../lib/platform/platformSettings';

const PlatformSettingsContext = createContext<PlatformSettings>(DEFAULT_PLATFORM_SETTINGS);

export function PlatformSettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<PlatformSettings>(DEFAULT_PLATFORM_SETTINGS);

  useEffect(() => {
    return subscribePlatformSettings(setSettings);
  }, []);

  const value = useMemo(() => settings, [settings]);

  return (
    <PlatformSettingsContext.Provider value={value}>{children}</PlatformSettingsContext.Provider>
  );
}

export function usePlatformSettings() {
  return useContext(PlatformSettingsContext);
}
