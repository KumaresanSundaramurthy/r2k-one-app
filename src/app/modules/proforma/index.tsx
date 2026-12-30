import TransListScreen from '@/lib/TransListScreen';
import { app } from '@/lib/appTheme';

export default function ProformaInvoices() {
  return (
    <TransListScreen config={{
      moduleUID: 113,
      title: 'Proforma',
      icon: 'reader-outline',
      accent: app.teal,
      accentTint: app.tealTint,
      searchPlaceholder: 'Search customer or proforma no.',
      emptyText: 'No proforma invoices found',
    }} />
  );
}
