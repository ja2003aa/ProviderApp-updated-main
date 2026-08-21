import { useEffect } from 'react';
import { useRouter } from 'expo-router';

/** Legacy route — registration now lives on the sign-in screen. */
export default function ProviderRegisterScreen() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/provider-sign-in');
  }, [router]);

  return null;
}
