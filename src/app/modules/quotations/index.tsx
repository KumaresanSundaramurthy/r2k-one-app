import TransListScreen from '@/lib/TransListScreen';
import { app } from '@/lib/appTheme';

export default function Quotations() {
  return (
    <TransListScreen config={{
      moduleUID: 101,
      title: 'Quotations',
      icon: 'clipboard-outline',
      accent: app.amber,
      accentTint: app.amberTint,
      searchPlaceholder: 'Search customer or quote no.',
      emptyText: 'No quotations found',
    }} />
  );
}
