import TransListScreen from '@/lib/TransListScreen';
import { app } from '@/lib/appTheme';

export default function PurchaseOrders() {
  return (
    <TransListScreen config={{
      moduleUID: 104,
      title: 'Purchase Orders',
      icon: 'basket-outline',
      accent: app.violet,
      accentTint: app.violetTint,
      searchPlaceholder: 'Search vendor or PO no.',
      emptyText: 'No purchase orders found',
    }} />
  );
}
