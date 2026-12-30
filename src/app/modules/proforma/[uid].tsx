import TransDetailScreen from '@/lib/TransDetailScreen';

export default function ProformaDetailRoute() {
  return (
    <TransDetailScreen
      config={{
        moduleUID: 113,
        noun: 'Proforma',
        partyLabel: 'Customer',
        dueLabel: 'Valid Until',
        fallbackRoute: '/modules/proforma',
      }}
    />
  );
}
