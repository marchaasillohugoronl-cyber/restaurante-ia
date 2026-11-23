import QRCode from 'qrcode'

export const dynamic = 'force-dynamic'

export async function GET(request, { params }) {
  const { numero } = await params
  const n = Number(numero)
  if (!Number.isInteger(n) || n < 1 || n > 999) {
    return new Response('Mesa no válida', { status: 400 })
  }
  const origen = new URL(request.url).origin
  const svg = await QRCode.toString(`${origen}/mesa/${n}`, { type: 'svg', margin: 1, width: 280 })
  return new Response(svg, { headers: { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'public, max-age=3600' } })
}
