import TransListScreen from '@/lib/TransListScreen';
import { app } from '@/lib/appTheme';

export default function SalesOrders() {
  return (
    <TransListScreen config={{
      moduleUID: 102,
      title: 'Sales Orders',
      icon: 'bag-check-outline',
      accent: app.teal,
      accentTint: app.tealTint,
      searchPlaceholder: 'Search customer or order no.',
      emptyText: 'No sales orders found',
    }} />
  );
}
