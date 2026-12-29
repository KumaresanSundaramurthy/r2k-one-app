import TransListScreen from '@/lib/TransListScreen';
import { app } from '@/lib/appTheme';

export default function SalesReturn() {
  return (
    <TransListScreen config={{
      moduleUID: 106,
      title: 'Sales Return',
      icon: 'return-down-back-outline',
      accent: app.green,
      accentTint: app.greenTint,
      searchPlaceholder: 'Search customer or return no.',
      emptyText: 'No returns found',
    }} />
  );
}
