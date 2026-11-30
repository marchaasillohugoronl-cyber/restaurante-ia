import { db } from '@/lib/db'
import { json, leerJson, ruta } from '@/lib/http'

export const dynamic = 'force-dynamic'

export const GET = ruta(['caja'], async () => json(await db().mesasCaja()))

export const PATCH = ruta(['caja'], async (request) => {
  const { numero, accion } = await leerJson(request)
  return json(await db().actualizarMesaCaja(numero, accion))
})
