import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Hear Me Out - What Are We, Anyways? | M07',
  description:
    'Hear Me Out is back on 29 November 2026 at Monkey Cafe, Ahmedabad. Debate: Labels don\'t define relationships, they limit relationships - followed by a lecture by psychologist Trapti Gandhi (Founder, Ekagra).',
  generator: 'v0.app',
  openGraph: {
    title: 'Hear Me Out - What Are We, Anyways? (M07)',
    description:
      'Labels, situationships, commitment, expectations. Join the live debate and lecture with Trapti Gandhi on 29 November, 4-6 PM at Monkey Cafe, Ahmedabad.',
    type: 'website',
  },
  icons: {
    icon: [{ url: '/icon.svg?v=2', type: 'image/svg+xml' }],
    apple: '/icon.svg?v=2',
  },
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#e4472e',
  userScalable: false,
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased" suppressHydrationWarning>
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
