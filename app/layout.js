import './globals.css'

export const metadata = {
  title: 'Restaurante',
  description: 'Pide desde tu mesa, paga en caja y recibe tu pedido sin hacer cola.',
}

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#1c2140',
}

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  )
}
