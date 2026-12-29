import TransListScreen from '@/lib/TransListScreen';
import { app } from '@/lib/appTheme';

export default function Purchase() {
  return (
    <TransListScreen config={{
      moduleUID: 105,
      title: 'Purchase',
      icon: 'cart-outline',
      accent: app.violet,
      accentTint: app.violetTint,
      searchPlaceholder: 'Search vendor or purchase no.',
      emptyText: 'No purchases found',
    }} />
  );
}
