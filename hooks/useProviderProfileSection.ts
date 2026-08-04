import { useCallback, useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { providerFirebaseApi as providerApi } from '../lib/provider/firebase-provider-api';
import type { ProviderProfile } from '../lib/provider/types';

export function useProviderProfileSection() {
  const [profile, setProfile] = useState<ProviderProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const reload = useCallback(async () => {
    try {
      setLoading(true);
      const data = await providerApi.getProfile();
      setProfile(data);
    } catch {
      Alert.alert('خطأ', 'تعذّر تحميل الملف الشخصي');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const save = useCallback(
    async (updates: Partial<ProviderProfile>, successMessage = 'تم حفظ التغييرات بنجاح') => {
      try {
        setSaving(true);
        const updated = await providerApi.updateProfile(updates);
        setProfile(updated);
        Alert.alert('نجح', successMessage);
        return updated;
      } catch {
        Alert.alert('خطأ', 'تعذّر حفظ التغييرات');
        return null;
      } finally {
        setSaving(false);
      }
    },
    []
  );

  return { profile, loading, saving, reload, save, setProfile };
}
