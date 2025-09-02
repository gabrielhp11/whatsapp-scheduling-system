import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { AuthProvider } from '../lib/hooks/useAuth'
import { NotificationProvider } from '../lib/hooks/useNotifications'
import NotificationContainer from '../components/ui/NotificationContainer'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'WhatsApp Scheduling System',
  description: 'Sistema completo de agendamento multiempresa via WhatsApp',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="pt-BR">
      <body className={inter.className}>
        <AuthProvider>
          <NotificationProvider>
            <div className="min-h-screen bg-gray-50">
              {children}
            </div>
            <NotificationContainer />
          </NotificationProvider>
        </AuthProvider>
      </body>
    </html>
  )
}
