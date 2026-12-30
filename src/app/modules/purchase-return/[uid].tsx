import TransDetailScreen from '@/lib/TransDetailScreen';

export default function PurchaseReturnDetailRoute() {
  return (
    <TransDetailScreen
      config={{
        moduleUID: 108,
        noun: 'Purchase Return',
        partyLabel: 'Vendor',
        dueLabel: 'Due Date',
        fallbackRoute: '/modules/purchase-return',
      }}
    />
  );
}
