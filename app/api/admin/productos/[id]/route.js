import { db } from '@/lib/db'
import { json, leerJson, ruta } from '@/lib/http'

export const dynamic = 'force-dynamic'

export const PATCH = ruta(['admin'], async (request, { params }) => {
  const { id } = await params
  await db().actualizarProducto(id, await leerJson(request))
  return json({ ok: true })
})
