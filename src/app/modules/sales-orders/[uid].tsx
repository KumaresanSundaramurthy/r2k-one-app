import TransDetailScreen from '@/lib/TransDetailScreen';

export default function SalesOrderDetailRoute() {
  return (
    <TransDetailScreen
      config={{
        moduleUID: 102,
        noun: 'Sales Order',
        partyLabel: 'Customer',
        dueLabel: 'Expected By',
        fallbackRoute: '/modules/sales-orders',
      }}
    />
  );
}
