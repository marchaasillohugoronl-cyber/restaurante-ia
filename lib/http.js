import { NextResponse } from 'next/server'
import { ErrorNegocio } from './data.js'
import { leerRol, rolParaApi } from './auth.js'

export function json(datos, status = 200) {
  return NextResponse.json(datos, { status, headers: { 'Cache-Control': 'no-store' } })
}

// Envuelve un handler: controla permisos y convierte errores en respuestas JSON claras.
export function ruta(roles, fn) {
  return async (request, contexto) => {
    try {
      let rol = null
      if (roles) {
        rol = await rolParaApi(roles)
        if (!rol) {
          // Con sesión pero sin permiso es 403. Sin sesión es 401 (y la pantalla manda al login).
          return (await leerRol())
            ? json({ error: 'No tienes permiso para esto' }, 403)
            : json({ error: 'Inicia sesión para continuar' }, 401)
        }
      }
      return await fn(request, contexto, rol)
    } catch (e) {
      if (e instanceof ErrorNegocio) return json({ error: e.message }, e.status)
      console.error(e)
      if (e?.code === '42703' || e?.code === '42P01') {
        return json({ error: 'La base de datos necesita actualizarse. Ejecuta npm run db:setup y vuelve a cargar la página.' }, 503)
      }
      return json({ error: 'Algo salió mal. Intenta de nuevo en unos segundos.' }, 500)
    }
  }
}

export async function leerJson(request) {
  try {
    return await request.json()
  } catch {
    throw new ErrorNegocio('Los datos enviados no son válidos')
  }
}
