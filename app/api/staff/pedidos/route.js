import { db } from '@/lib/db'
import { ErrorNegocio } from '@/lib/data'
import { json, ruta } from '@/lib/http'
import { rolParaApi } from '@/lib/auth'

export const dynamic = 'force-dynamic'

export const GET = ruta(['caja', 'cocina', 'mesero'], async (request) => {
  const vista = new URL(request.url).searchParams.get('vista')
  if (!['caja', 'cocina', 'mesero'].includes(vista)) throw new ErrorNegocio('Vista no válida')
  // Cada rol solo ve su propia vista (el administrador ve todas).
  if (!(await rolParaApi([vista]))) return json({ error: 'No tienes permiso para ver esto' }, 403)
  return json(await db().listarStaff(vista))
})
