import TransDetailScreen from '@/lib/TransDetailScreen';

export default function SalesReturnDetailRoute() {
  return (
    <TransDetailScreen
      config={{
        moduleUID: 106,
        noun: 'Sales Return',
        partyLabel: 'Customer',
        dueLabel: 'Return Date',
        fallbackRoute: '/modules/sales-return',
      }}
    />
  );
}
