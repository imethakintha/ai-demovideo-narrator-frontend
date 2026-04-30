import { Space_Mono, JetBrains_Mono } from 'next/font/google'
import './globals.css'

const spaceMono = Space_Mono({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-head',
})

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['300', '400', '500', '700'],
  variable: '--font-mono',
})

export const metadata = {
  title: 'AI Demo Narrator',
  description: 'Silent demo videos වලට AI voice narration automatically add කරනවා',
}

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${spaceMono.variable} ${jetbrainsMono.variable}`}>
      <body>{children}</body>
    </html>
  )
}
