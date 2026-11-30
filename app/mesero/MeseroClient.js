'use client'
import { useState } from 'react'
import BarraPersonal from '@/components/BarraPersonal'
import { accionPedido, usePolling } from '@/lib/usePolling'

function Listo({ p, onEntregar, ocupado }) {
  const [marcados, setMarcados] = useState({})
  const completo = p.items.every((_, i) => marcados[i])

  return (
    <article className="comanda atencion">
      <div className="cabeza">
        <span className="cod">{p.codigo}</span>
        <strong>Mesa {p.mesa}</strong>
      </div>
      <p className="muted small">Marca cada plato al revisarlo en el pase.</p>
      <div>
        {p.items.map((it, i) => (
          <label className="check-linea" key={i}>
            <input
              type="checkbox"
              checked={Boolean(marcados[i])}
              onChange={(e) => setMarcados((m) => ({ ...m, [i]: e.target.checked }))}
            />
            <span><b>{it.cantidad}×</b> {it.nombre}</span>
          </label>
        ))}
      </div>
      {p.nota && <p className="nota-cliente">{p.nota}</p>}
      <button className="btn ok" disabled={!completo || ocupado} onClick={onEntregar}>
        Entregado en la mesa {p.mesa}
      </button>
    </article>
  )
}

export default function MeseroClient() {
  const { data, error, recargar } = usePolling('/api/staff/pedidos?vista=mesero', 3000)
  const { data: solicitudesLimpieza, error: errorLimpieza, recargar: recargarLimpiezas } = usePolling('/api/mesero/limpiezas', 5000)
  const [ocupado, setOcupado] = useState(null)
  const [mesaMarcando, setMesaMarcando] = useState(null)
  const [errorAccionLimpieza, setErrorAccionLimpieza] = useState('')
  const [confirmacionLimpieza, setConfirmacionLimpieza] = useState('')

  const listos = (data || []).filter((p) => p.estado === 'listo')
  const enCocina = (data || []).filter((p) => p.estado === 'en_preparacion')

  async function entregar(p) {
    setOcupado(p.id)
    await accionPedido(p.id, 'entregar')
    await recargar()
    setOcupado(null)
  }

  async function marcarLimpia(numero) {
    setMesaMarcando(numero)
    setErrorAccionLimpieza('')
    setConfirmacionLimpieza('')
    try {
      const r = await fetch('/api/mesero/limpiezas', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ numero }),
      })
      const cuerpo = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(cuerpo.error || 'No se pudo actualizar la mesa.')
      await recargarLimpiezas()
      setConfirmacionLimpieza(`Mesa ${numero} limpia y libre.`)
    } catch (e) {
      setErrorAccionLimpieza(e instanceof Error ? e.message : 'No se pudo actualizar la mesa.')
    } finally {
      setMesaMarcando(null)
    }
  }

  return (
    <main className="personal">
      <BarraPersonal rol="mesero" titulo="Mesero" subtitulo="Revisa pedidos y avisos de limpieza de Caja." error={error || errorLimpieza} />
      {confirmacionLimpieza && <p className="confirmacion-limpieza" role="status">{confirmacionLimpieza}</p>}

      {(solicitudesLimpieza || []).length > 0 && (
        <section className="notificaciones-limpieza" aria-labelledby="titulo-limpiezas" aria-live="polite">
          <div className="seccion-titulo">
            <h2 id="titulo-limpiezas">Limpieza solicitada por Caja</h2>
            <span className="etiqueta espera">{solicitudesLimpieza.length}</span>
          </div>
          <div className="avisos-limpieza">
            {errorAccionLimpieza && <p className="aviso" role="alert">{errorAccionLimpieza}</p>}
            {solicitudesLimpieza.map(({ numero }) => (
              <article className="aviso-limpieza" key={numero}>
                <span className="aviso-limpieza-icono" aria-hidden="true">🧹</span>
                <div>
                  <strong>Mesa {numero}</strong>
                  <p>Caja pidió limpiar esta mesa. Al terminar, márcala como limpia para dejarla libre.</p>
                </div>
                <button className="btn ok chico" disabled={mesaMarcando === numero} onClick={() => marcarLimpia(numero)}>
                  {mesaMarcando === numero ? 'Actualizando…' : 'Marcar limpia'}
                </button>
              </article>
            ))}
          </div>
        </section>
      )}

      <div className="seccion-titulo">
        <h2>Listos para llevar</h2>
        <span className="etiqueta pago">{listos.length}</span>
      </div>
      {data && listos.length === 0 && <p className="vacio">Todavía no hay pedidos listos.</p>}
      <div className="rejilla">
        {listos.map((p) => (
          <Listo key={p.id} p={p} ocupado={ocupado === p.id} onEntregar={() => entregar(p)} />
        ))}
      </div>

      <div className="seccion-titulo">
        <h2>Se están preparando</h2>
        <span className="etiqueta">{enCocina.length}</span>
      </div>
      {enCocina.length > 0 ? (
        <div className="row" style={{ flexWrap: 'wrap' }}>
          {enCocina.map((p) => (
            <span className="etiqueta" key={p.id}>{p.codigo} · Mesa {p.mesa}</span>
          ))}
        </div>
      ) : (
        data && <p className="muted">Cocina no tiene pedidos en preparación.</p>
      )}
    </main>
  )
}
