import { cerrarSesion } from '@/lib/auth'
import { json, ruta } from '@/lib/http'

export const dynamic = 'force-dynamic'

export const POST = ruta(null, async (request) => {
  const cuerpo = await request.json().catch(() => ({}))
  await cerrarSesion(cuerpo.rol)
  return json({ ok: true })
})
