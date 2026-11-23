import { db } from '@/lib/db'
import { json, leerJson, ruta } from '@/lib/http'

export const dynamic = 'force-dynamic'

export const GET = ruta(['admin'], async () => json(await db().mesas()))

export const POST = ruta(['admin'], async (request) => {
  const { cantidad } = await leerJson(request)
  await db().definirMesas(cantidad)
  return json({ ok: true })
})
