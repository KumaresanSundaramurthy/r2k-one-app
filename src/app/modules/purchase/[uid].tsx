import TransDetailScreen from '@/lib/TransDetailScreen';

export default function PurchaseDetailRoute() {
  return (
    <TransDetailScreen
      config={{
        moduleUID: 105,
        noun: 'Purchase',
        partyLabel: 'Vendor',
        dueLabel: 'Payment By',
        fallbackRoute: '/modules/purchase',
      }}
    />
  );
}
