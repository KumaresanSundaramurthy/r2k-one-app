import TransDetailScreen from '@/lib/TransDetailScreen';

export default function QuotationDetailRoute() {
  return (
    <TransDetailScreen
      config={{
        moduleUID: 101,
        noun: 'Quotation',
        partyLabel: 'Customer',
        dueLabel: 'Valid Until',
        fallbackRoute: '/modules/quotations',
      }}
    />
  );
}
