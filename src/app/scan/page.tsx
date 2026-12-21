import { ScannerApp } from '@/components/scan/scanner-app';

/** Door scanner (signed-in staff only: proxy.ts sends visitors without a session to sign in). */
export default function ScanPage() {
  return <ScannerApp />;
}
