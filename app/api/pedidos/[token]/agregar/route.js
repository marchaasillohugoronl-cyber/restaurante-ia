import { db } from '@/lib/db'
import { json, leerJson, ruta } from '@/lib/http'

export const dynamic = 'force-dynamic'

export const POST = ruta(null, async (request, { params }) => {
  const { token } = await params
  const cuerpo = await leerJson(request)
  await db().agregarProductoPedido(token, cuerpo.productoId)
  return json(await db().pedidoPorToken(token))
})
