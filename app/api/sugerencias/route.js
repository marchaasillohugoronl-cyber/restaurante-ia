import { db } from '@/lib/db'
import { json, ruta } from '@/lib/http'

export const dynamic = 'force-dynamic'

export const GET = ruta(null, async (request) => {
  const ids = (new URL(request.url).searchParams.get('ids') || '').split(',').filter(Boolean)
  return json(await db().sugerencias(ids))
})
