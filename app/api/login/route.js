import { crearSesion, pinValido } from '@/lib/auth'
import { json, leerJson, ruta } from '@/lib/http'

export const dynamic = 'force-dynamic'

export const POST = ruta(null, async (request) => {
  const { rol, pin } = await leerJson(request)
  if (!pinValido(rol, String(pin ?? ''))) {
    await new Promise((r) => setTimeout(r, 500)) // frena los intentos al azar
    return json({ error: 'PIN incorrecto' }, 401)
  }
  await crearSesion(rol)
  return json({ ok: true, rol })
})
