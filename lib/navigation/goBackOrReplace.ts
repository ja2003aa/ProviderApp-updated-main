import type { Router } from 'expo-router';

/** Pop the stack when possible; otherwise land on a safe parent route. */
export function goBackOrReplace(router: Router, fallbackHref: string) {
  if (router.canGoBack()) {
    router.back();
    return;
  }
  router.replace(fallbackHref as never);
}
