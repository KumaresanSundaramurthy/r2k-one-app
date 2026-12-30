import TransDetailScreen from '@/lib/TransDetailScreen';

export default function PurchaseOrderDetailRoute() {
  return (
    <TransDetailScreen
      config={{
        moduleUID: 104,
        noun: 'Purchase Order',
        partyLabel: 'Vendor',
        dueLabel: 'Payment By',
        fallbackRoute: '/modules/purchase-orders',
      }}
    />
  );
}
