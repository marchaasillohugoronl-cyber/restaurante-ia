import { db } from '@/lib/db'
import { json, leerJson, ruta } from '@/lib/http'

export const dynamic = 'force-dynamic'

export const GET = ruta(['mesero'], async () => json(await db().limpiezasMesero()))

export const PATCH = ruta(['mesero'], async (request) => {
  const { numero } = await leerJson(request)
  return json(await db().marcarMesaLimpia(numero))
})
