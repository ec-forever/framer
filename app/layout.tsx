import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Instacart Retailer Eligibility',
  description: 'Eligibility checker for farms and local stores.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen">
        {children}
      </body>
    </html>
  );
}
