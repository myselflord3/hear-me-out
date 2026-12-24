import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Anton, Inter } from 'next/font/google'
import './globals.css'

const anton = Anton({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-anton',
  display: 'swap',
})

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'Hear Me Out - Resolutions are Illusions | M08',
  description:
    'Join Hear Me Out on 27 December 2026 at Monkey Cafe, Ahmedabad for our final debate of the year: Resolutions are Illusions. New year, new promises, same old habits?',
  generator: 'v0.app',
  openGraph: {
    title: 'Hear Me Out - Resolutions are Illusions (M08)',
    description:
      'Final debate of the year on 27 December, 4-6 PM at Monkey Cafe, Ahmedabad. Two opposing teams, rebuttals, unexpected scenarios, and audience participation.',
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
    <html lang="en" className={`${anton.variable} ${inter.variable}`} suppressHydrationWarning>
      <body className="antialiased" suppressHydrationWarning>
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
