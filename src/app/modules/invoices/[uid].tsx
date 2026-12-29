import { useLocalSearchParams } from 'expo-router';

import { InvoiceFormScreen } from '@/lib/InvoiceFormScreen';

/** Open / edit an existing invoice by TransUID. */
export default function InvoiceDetailRoute() {
  const { uid } = useLocalSearchParams<{ uid: string }>();
  const transUID = Number(uid);
  if (!Number.isFinite(transUID) || transUID <= 0) {
    return <InvoiceFormScreen transUID={-1} />;
  }
  return <InvoiceFormScreen transUID={transUID} />;
}
