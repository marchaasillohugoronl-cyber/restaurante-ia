import { db } from '@/lib/db'
import { ACCIONES, ErrorNegocio } from '@/lib/data'
import { json, leerJson, ruta } from '@/lib/http'
import { rolParaApi } from '@/lib/auth'

export const dynamic = 'force-dynamic'

export const PATCH = ruta(['caja', 'cocina', 'mesero'], async (request, { params }) => {
  const { id } = await params
  const { accion, metodo } = await leerJson(request)
  const def = ACCIONES[accion]
  if (!def) throw new ErrorNegocio('Acción no válida')
  if (!(await rolParaApi(def.roles))) return json({ error: 'No tienes permiso para esta acción' }, 403)
  const r = await db().transicion(id, accion, metodo)
  return json(r)
})
