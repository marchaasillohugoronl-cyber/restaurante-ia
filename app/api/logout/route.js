import { cerrarSesion } from '@/lib/auth'
import { json, ruta } from '@/lib/http'

export const dynamic = 'force-dynamic'

export const POST = ruta(null, async () => {
  await cerrarSesion()
  return json({ ok: true })
})
