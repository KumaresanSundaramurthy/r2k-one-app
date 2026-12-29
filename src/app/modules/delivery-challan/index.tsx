import TransListScreen from '@/lib/TransListScreen';
import { app } from '@/lib/appTheme';

export default function DeliveryChallan() {
  return (
    <TransListScreen config={{
      moduleUID: 112,
      title: 'Delivery Challan',
      icon: 'car-outline',
      accent: app.teal,
      accentTint: app.tealTint,
      searchPlaceholder: 'Search customer or challan no.',
      emptyText: 'No challans found',
    }} />
  );
}
