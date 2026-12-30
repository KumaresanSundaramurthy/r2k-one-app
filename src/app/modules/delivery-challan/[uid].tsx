import TransDetailScreen from '@/lib/TransDetailScreen';

export default function DeliveryChallanDetailRoute() {
  return (
    <TransDetailScreen
      config={{
        moduleUID: 112,
        noun: 'Delivery Challan',
        partyLabel: 'Customer',
        dueLabel: 'Delivery By',
        fallbackRoute: '/modules/delivery-challan',
      }}
    />
  );
}
