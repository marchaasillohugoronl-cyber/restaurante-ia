'use client'
import { useCallback, useEffect, useRef, useState } from 'react'

// Pide la URL cada `ms` milisegundos (y al volver a la pestaña). Si la sesión caducó, manda al login.
export function usePolling(url, ms = 3000) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const activo = useRef(true)
  const revision = useRef(0)

  const cargar = useCallback(async () => {
    const miRevision = ++revision.current
    try {
      const r = await fetch(url, { cache: 'no-store' })
      if (!activo.current || miRevision !== revision.current) return
      if (r.status === 401) {
        window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`
        return
      }
      const cuerpo = await r.json()
      if (!activo.current || miRevision !== revision.current) return
      if (!r.ok) {
        setError(cuerpo.error || 'No se pudo cargar')
        return
      }
      setData(cuerpo)
      setError(null)
    } catch {
      if (activo.current && miRevision === revision.current) setError('Sin conexión. Reintentando…')
    }
  }, [url])

  const actualizar = useCallback((nuevo) => {
    revision.current += 1
    setData(nuevo)
  }, [])

  useEffect(() => {
    activo.current = true
    cargar()
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') cargar()
    }, ms)
    const alVolver = () => document.visibilityState === 'visible' && cargar()
    document.addEventListener('visibilitychange', alVolver)
    return () => {
      activo.current = false
      clearInterval(t)
      document.removeEventListener('visibilitychange', alVolver)
    }
  }, [cargar, ms])

  return { data, error, recargar: cargar, setData: actualizar }
}

// Ejecuta una acción sobre un pedido (cobrar, preparar, listo, entregar...).
export async function accionPedido(id, accion, extra = {}) {
  const r = await fetch(`/api/staff/pedidos/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ accion, ...extra }),
  })
  if (r.ok) return true
  const cuerpo = await r.json().catch(() => ({}))
  alert(cuerpo.error || 'No se pudo completar la acción')
  return false
}
