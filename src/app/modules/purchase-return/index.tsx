import TransListScreen from '@/lib/TransListScreen';
import { app } from '@/lib/appTheme';

export default function PurchaseReturn() {
  return (
    <TransListScreen config={{
      moduleUID: 108,
      title: 'Purchase Return',
      icon: 'return-up-back-outline',
      accent: app.red,
      accentTint: app.redTint,
      searchPlaceholder: 'Search vendor or return no.',
      emptyText: 'No purchase returns found',
    }} />
  );
}
