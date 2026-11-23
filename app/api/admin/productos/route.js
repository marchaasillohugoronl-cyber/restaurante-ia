import { db } from '@/lib/db'
import { json, leerJson, ruta } from '@/lib/http'

export const dynamic = 'force-dynamic'

export const GET = ruta(['admin'], async () => json(await db().productosAdmin()))

export const POST = ruta(['admin'], async (request) => {
  const r = await db().crearProducto(await leerJson(request))
  return json(r, 201)
})
