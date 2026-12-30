import { Redirect } from 'expo-router';

/* Legacy Stocks route merged into Products (same catalog & inventory API). */
export default function StockRedirect() {
  return <Redirect href="/modules/products" />;
}
