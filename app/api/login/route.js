import { crearSesion, pinValido } from '@/lib/auth'
import { json, leerJson, ruta } from '@/lib/http'

export const dynamic = 'force-dynamic'

export const POST = ruta(null, async (request) => {
  const { rol, pin } = await leerJson(request)
  if (!pinValido(rol, String(pin ?? ''))) {
    await new Promise((r) => setTimeout(r, 500)) // frena los intentos al azar
    return json({ error: 'PIN incorrecto' }, 401)
  }
  try {
    await crearSesion(rol)
  } catch (e) {
    if (e instanceof Error && e.message.includes('AUTH_SECRET')) {
      return json({ error: 'La sesión no está configurada. Define AUTH_SECRET con al menos 16 caracteres en el entorno del servidor.' }, 500)
    }
    throw e
  }
  return json({ ok: true, rol })
})
