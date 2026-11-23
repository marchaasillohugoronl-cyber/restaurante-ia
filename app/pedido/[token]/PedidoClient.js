'use client'
import { useState } from 'react'
import { usePolling } from '@/lib/usePolling'
import { soles } from '@/lib/format'

const PASOS = [
  { estados: ['pendiente_pago'], titulo: 'Paga en caja', detalle: 'Dile tu código al cajero y paga el total.' },
  { estados: ['pagado', 'en_preparacion'], titulo: 'Lo estamos preparando', detalle: 'La cocina ya tiene tu pedido.' },
  { estados: ['listo'], titulo: 'Listo', detalle: 'El mesero lo está revisando para llevarlo.' },
  { estados: ['entregado'], titulo: 'En tu mesa', detalle: '¡Buen provecho!' },
]

export default function PedidoClient({ token }) {
  const { data: p, error, recargar } = usePolling(`/api/pedidos/${token}`, 3000)
  const [cancelando, setCancelando] = useState(false)
  const [errorCancelar, setErrorCancelar] = useState('')

  async function cancelar() {
    if (!confirm('¿Cancelar este pedido?')) return
    setCancelando(true)
    setErrorCancelar('')
    try {
      const r = await fetch(`/api/pedidos/${token}/cancelar`, { method: 'POST' })
      if (!r.ok) setErrorCancelar((await r.json()).error || 'No se pudo cancelar')
      await recargar()
    } catch {
      setErrorCancelar('Sin conexión. Intenta de nuevo.')
    } finally {
      setCancelando(false)
    }
  }

  if (error && !p) {
    return (
      <main className="cliente">
        <h1>No encontramos tu pedido</h1>
        <p className="muted" style={{ marginTop: 8 }}>{error}</p>
      </main>
    )
  }

  if (!p) {
    return (
      <main className="cliente">
        <p className="muted">Cargando tu pedido…</p>
      </main>
    )
  }

  if (p.estado === 'cancelado') {
    return (
      <main className="cliente">
        <h1>Pedido cancelado</h1>
        <p className="muted" style={{ margin: '8px 0 18px' }}>
          El pedido {p.codigo} se canceló (por ti, por caja o por falta de pago a tiempo). No se cobró nada.
        </p>
        <a className="btn aji" href={`/mesa/${p.mesa}`}>Hacer un pedido nuevo</a>
      </main>
    )
  }

  const actual = PASOS.findIndex((paso) => paso.estados.includes(p.estado))
  const minutos = Math.ceil((p.segundos_restantes || 0) / 60)

  return (
    <main className="cliente">
      <div className="ticket">
        <div className="small" style={{ fontWeight: 700 }}>Mesa {p.mesa} · Tu código</div>
        <div className="codigo" aria-label={`Código ${p.codigo}`}>{p.codigo}</div>
        <div className="corte">
          <div className="small">Total a pagar</div>
          <div className="monto">{soles(p.total)}</div>
        </div>
      </div>

      {p.estado === 'pendiente_pago' && (
        <div className="stack" style={{ marginBottom: 18 }}>
          <p>
            <strong>Acércate a caja, di tu código y paga {soles(p.total)}.</strong> Cuando el cajero confirme,
            tu pedido pasa a cocina y esta pantalla se actualiza sola.
          </p>
          <p className="muted small">Si no pagas en {minutos} {minutos === 1 ? 'minuto' : 'minutos'}, el pedido se cancela solo.</p>
          {errorCancelar && <p className="aviso" role="alert">{errorCancelar}</p>}
          <button className="btn peligro" onClick={cancelar} disabled={cancelando}>
            {cancelando ? 'Cancelando…' : 'Cancelar pedido'}
          </button>
        </div>
      )}

      <div className="pasos" aria-label="Estado del pedido">
        {PASOS.map((paso, i) => (
          <div key={paso.titulo} className={`paso ${i < actual ? 'hecho' : ''} ${i === actual ? 'actual' : ''}`}>
            <span className="punto" aria-hidden="true" />
            <div>
              <div>{paso.titulo}</div>
              {i === actual && <div className="muted small" style={{ fontWeight: 400 }}>{paso.detalle}</div>}
            </div>
          </div>
        ))}
      </div>

      <h2 style={{ marginBottom: 8 }}>Tu pedido</h2>
      {p.items.map((it, i) => (
        <div className="resumen-linea" key={i}>
          <span>{it.cantidad} × {it.nombre}</span>
        </div>
      ))}
      {p.nota && <p className="muted small" style={{ marginTop: 10 }}>Nota: {p.nota}</p>}
      {error && <p className="muted small" style={{ marginTop: 12 }}>{error}</p>}
    </main>
  )
}
