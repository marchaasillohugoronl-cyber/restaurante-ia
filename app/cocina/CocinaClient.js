'use client'
import { useEffect, useRef, useState } from 'react'
import BarraPersonal from '@/components/BarraPersonal'
import { accionPedido, usePolling } from '@/lib/usePolling'
import { minutosDesde } from '@/lib/format'

function pitar() {
  try {
    const Audio = window.AudioContext || window.webkitAudioContext
    const ctx = new Audio()
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.connect(g)
    g.connect(ctx.destination)
    o.frequency.value = 880
    g.gain.setValueAtTime(0.25, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6)
    o.start()
    o.stop(ctx.currentTime + 0.6)
  } catch {}
}

export default function CocinaClient() {
  const { data, error, recargar } = usePolling('/api/staff/pedidos?vista=cocina', 3000)
  const [ahora, setAhora] = useState(() => Date.now())
  const [sonido, setSonido] = useState(false)
  const [ocupado, setOcupado] = useState(null)
  const vistos = useRef(null)

  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), 30000)
    return () => clearInterval(t)
  }, [])

  const nuevos = (data || []).filter((p) => p.estado === 'pagado')
  const enCurso = (data || []).filter((p) => p.estado === 'en_preparacion')

  // Suena cuando entra un pedido nuevo (si la cocina activó el sonido).
  useEffect(() => {
    if (!data) return
    const ids = new Set(nuevos.map((p) => p.id))
    if (vistos.current && sonido) {
      for (const id of ids) {
        if (!vistos.current.has(id)) {
          pitar()
          break
        }
      }
    }
    vistos.current = ids
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, sonido])

  async function ejecutar(p, accion) {
    setOcupado(p.id)
    await accionPedido(p.id, accion)
    await recargar()
    setOcupado(null)
  }

  function clase(p) {
    const m = minutosDesde(p.pagado_at, ahora)
    if (m >= 20) return 'comanda urgente'
    if (m >= 10) return 'comanda atencion'
    return 'comanda'
  }

  function Comanda({ p, boton, accion, estilo }) {
    return (
      <article className={clase(p)}>
        <div className="cabeza">
          <span className="cod">{p.codigo}</span>
          <span className="muted">Mesa {p.mesa} · hace {minutosDesde(p.pagado_at, ahora)} min</span>
        </div>
        <ul>
          {p.items.map((it, i) => (
            <li key={i}><b>{it.cantidad}×</b> <span>{it.nombre}</span></li>
          ))}
        </ul>
        {p.nota && <p className="nota-cliente" style={{ color: '#12142a' }}>{p.nota}</p>}
        <button className={`btn ${estilo}`} disabled={ocupado === p.id} onClick={() => ejecutar(p, accion)}>
          {boton}
        </button>
      </article>
    )
  }

  return (
    <div className="tema-cocina">
      <main className="personal">
        <BarraPersonal rol="cocina" titulo="Cocina" subtitulo="Solo aparecen pedidos ya pagados." error={error} />
        <div className="row no-imprimir" style={{ marginBottom: 8 }}>
          <button className="btn chico" aria-pressed={sonido} onClick={() => { setSonido((s) => !s); if (!sonido) pitar() }}>
            {sonido ? 'Sonido activado' : 'Activar sonido de pedidos nuevos'}
          </button>
        </div>

        <div className="seccion-titulo">
          <h2>Nuevos</h2>
          <span className="muted">{nuevos.length}</span>
        </div>
        {data && nuevos.length === 0 && <p className="vacio">No hay pedidos nuevos.</p>}
        <div className="rejilla">
          {nuevos.map((p) => <Comanda key={p.id} p={p} boton="Empezar a preparar" accion="preparar" estilo="aji" />)}
        </div>

        <div className="seccion-titulo">
          <h2>En preparación</h2>
          <span className="muted">{enCurso.length}</span>
        </div>
        {data && enCurso.length === 0 && <p className="vacio">Nada en preparación.</p>}
        <div className="rejilla">
          {enCurso.map((p) => <Comanda key={p.id} p={p} boton="Marcar como listo" accion="listo" estilo="ok" />)}
        </div>
      </main>
    </div>
  )
}
