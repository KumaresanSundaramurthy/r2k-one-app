import { useLocalSearchParams } from 'expo-router';

import { InvoiceFormScreen } from '@/lib/InvoiceFormScreen';

/** Dedicated edit route for an existing invoice (footer auto-hides on /edit paths). */
export default function InvoiceEditRoute() {
  const { uid } = useLocalSearchParams<{ uid: string }>();
  const transUID = Number(uid);
  if (!Number.isFinite(transUID) || transUID <= 0) {
    return <InvoiceFormScreen transUID={-1} />;
  }
  return <InvoiceFormScreen transUID={transUID} />;
}
