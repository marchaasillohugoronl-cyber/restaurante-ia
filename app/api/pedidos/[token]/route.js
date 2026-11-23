import { db } from '@/lib/db'
import { json, ruta } from '@/lib/http'

export const dynamic = 'force-dynamic'

export const GET = ruta(null, async (request, { params }) => {
  const { token } = await params
  return json(await db().pedidoPorToken(token))
})
