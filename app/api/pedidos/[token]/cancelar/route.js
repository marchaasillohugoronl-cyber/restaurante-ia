import { db } from '@/lib/db'
import { json, ruta } from '@/lib/http'

export const dynamic = 'force-dynamic'

export const POST = ruta(null, async (request, { params }) => {
  const { token } = await params
  await db().cancelarPorToken(token)
  return json({ ok: true })
})
