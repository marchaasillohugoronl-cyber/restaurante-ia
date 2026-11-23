import { db } from '@/lib/db'
import { json, leerJson, ruta } from '@/lib/http'

export const dynamic = 'force-dynamic'

export const POST = ruta(null, async (request) => {
  const cuerpo = await leerJson(request)
  const pedido = await db().crearPedido({ mesa: cuerpo.mesa, items: cuerpo.items, nota: cuerpo.nota })
  return json(pedido, 201)
})
