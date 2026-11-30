'use client'
import { useCallback, useEffect, useState } from 'react'
import BarraPersonal from '@/components/BarraPersonal'
import { emojiDe, foto, soles } from '@/lib/format'

const VACIO = { id: null, nombre: '', descripcion: '', categoria: '', precio: '', imagen_url: '', disponible: true }

async function pedir(url, opciones) {
  const r = await fetch(url, opciones)
  const cuerpo = await r.json().catch(() => ({}))
  if (r.status === 401) {
    window.location.href = '/login?next=/admin'
    throw new Error('Sesión caducada')
  }
  if (!r.ok) throw new Error(cuerpo.error || 'No se pudo completar la acción')
  return cuerpo
}

function Menu() {
  const [productos, setProductos] = useState(null)
  const [form, setForm] = useState(null)
  const [error, setError] = useState('')
  const [subiendo, setSubiendo] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [eliminando, setEliminando] = useState(null)

  const cargar = useCallback(async () => {
    try {
      setProductos(await pedir('/api/admin/productos', { cache: 'no-store' }))
    } catch (e) {
      setError(e.message)
    }
  }, [])

  useEffect(() => { cargar() }, [cargar])

  const categorias = [...new Set((productos || []).map((p) => p.categoria))]

  async function subirFoto(archivo) {
    if (!archivo) return
    setSubiendo(true)
    setError('')
    try {
      const f = await pedir('/api/admin/cloudinary', { method: 'POST' })
      const datos = new FormData()
      datos.append('file', archivo)
      datos.append('api_key', f.apiKey)
      datos.append('timestamp', f.timestamp)
      datos.append('folder', f.folder)
      datos.append('signature', f.signature)
      const r = await fetch(`https://api.cloudinary.com/v1_1/${f.cloudName}/image/upload`, { method: 'POST', body: datos })
      const cuerpo = await r.json()
      if (!r.ok) throw new Error(cuerpo.error?.message || 'No se pudo subir la foto')
      setForm((x) => ({ ...x, imagen_url: cuerpo.secure_url }))
    } catch (e) {
      setError(e.message)
    } finally {
      setSubiendo(false)
    }
  }

  async function guardar(e) {
    e.preventDefault()
    setGuardando(true)
    setError('')
    try {
      const cuerpo = {
        nombre: form.nombre,
        descripcion: form.descripcion,
        categoria: form.categoria,
        precio: form.precio,
        imagen_url: form.imagen_url,
        disponible: form.disponible,
      }
      if (form.id) {
        await pedir(`/api/admin/productos/${form.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(cuerpo),
        })
      } else {
        await pedir('/api/admin/productos', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(cuerpo),
        })
      }
      setForm(null)
      await cargar()
    } catch (e2) {
      setError(e2.message)
    } finally {
      setGuardando(false)
    }
  }

  async function alternar(p) {
    setError('')
    try {
      await pedir(`/api/admin/productos/${p.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ disponible: !p.disponible }),
      })
      await cargar()
    } catch (e) {
      setError(e.message)
    }
  }

  async function eliminar(p) {
    if (!window.confirm(`¿Eliminar «${p.nombre}»? Si ya aparece en pedidos anteriores, se conservará oculto para mantener el historial.`)) return
    setError('')
    setEliminando(p.id)
    try {
      const resultado = await pedir(`/api/admin/productos/${p.id}`, { method: 'DELETE' })
      if (resultado.archivado) {
        setError(`«${p.nombre}» tiene pedidos anteriores. Se ocultó del menú y se conservó para el historial.`)
      }
      await cargar()
    } catch (e) {
      setError(e.message)
    } finally {
      setEliminando(null)
    }
  }

  return (
    <div>
      <div className="row between" style={{ marginBottom: 14 }}>
        <h2>Platos y bebidas</h2>
        {!form && <button className="btn aji" onClick={() => setForm({ ...VACIO })}>Agregar plato</button>}
      </div>

      {error && <p className="aviso" role="alert" style={{ marginBottom: 12 }}>{error}</p>}

      {form && (
        <form className="formulario stack" onSubmit={guardar}>
          <h3>{form.id ? 'Editar plato' : 'Plato nuevo'}</h3>
          <div className="dos">
            <div className="campo">
              <label htmlFor="nombre">Nombre</label>
              <input id="nombre" className="input" required maxLength={80} value={form.nombre}
                onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
            </div>
            <div className="campo">
              <label htmlFor="precio">Precio (S/)</label>
              <input id="precio" className="input" required type="number" min="0" step="0.10" inputMode="decimal" value={form.precio}
                onChange={(e) => setForm({ ...form, precio: e.target.value })} />
            </div>
          </div>
          <div className="campo">
            <label htmlFor="categoria">Categoría</label>
            <input id="categoria" className="input" required maxLength={40} list="categorias" placeholder="Ej. Bebidas" value={form.categoria}
              onChange={(e) => setForm({ ...form, categoria: e.target.value })} />
            <datalist id="categorias">{categorias.map((c) => <option key={c} value={c} />)}</datalist>
            <span className="muted small">Las sugerencias de bebida usan la categoría que empieza con "Bebida".</span>
          </div>
          <div className="campo">
            <label htmlFor="descripcion">Descripción</label>
            <textarea id="descripcion" className="input" maxLength={300} value={form.descripcion || ''}
              onChange={(e) => setForm({ ...form, descripcion: e.target.value })} />
          </div>
          <div className="campo">
            <label htmlFor="foto">Foto</label>
            <div className="row">
              {form.imagen_url
                ? <img className="mini" src={foto(form.imagen_url, 120)} alt="" width={52} height={52} style={{ borderRadius: 8, objectFit: 'cover' }} />
                : <div className="mini" style={{ width: 52, height: 52, display: 'grid', placeItems: 'center', background: '#ece9dd', borderRadius: 8 }}>{emojiDe(form.categoria)}</div>}
              <input id="foto" type="file" accept="image/*" onChange={(e) => subirFoto(e.target.files?.[0])} />
            </div>
            {subiendo && <span className="muted small">Subiendo foto…</span>}
          </div>
          <label className="check-linea">
            <input type="checkbox" checked={form.disponible} onChange={(e) => setForm({ ...form, disponible: e.target.checked })} />
            <span>Disponible para pedir</span>
          </label>
          <div className="row">
            <button className="btn primario" disabled={guardando || subiendo}>{guardando ? 'Guardando…' : 'Guardar'}</button>
            <button type="button" className="btn" onClick={() => { setForm(null); setError('') }}>Cancelar</button>
          </div>
        </form>
      )}

      {productos && productos.length === 0 && <p className="vacio">Todavía no hay platos. Agrega el primero.</p>}
      {(productos || []).map((p) => (
        <div className={`fila-producto ${p.disponible ? '' : 'oculto'}`} key={p.id}>
          {p.imagen_url
            ? <img className="mini" src={foto(p.imagen_url, 120)} alt="" width={52} height={52} loading="lazy" />
            : <div className="mini" aria-hidden="true">{emojiDe(p.categoria)}</div>}
          <div className="grow">
            <strong>{p.nombre}</strong>
            <div className="muted small">{p.categoria} · {soles(p.precio)}{p.disponible ? '' : ' · Oculto'}</div>
          </div>
          <button className="btn chico" disabled={eliminando === p.id} onClick={() => setForm({ ...p, precio: String(p.precio), descripcion: p.descripcion || '', imagen_url: p.imagen_url || '' })}>Editar</button>
          <button className="btn chico" disabled={eliminando === p.id} onClick={() => alternar(p)}>{p.disponible ? 'Ocultar' : 'Mostrar'}</button>
          <button className="btn chico peligro" disabled={eliminando === p.id} onClick={() => eliminar(p)}>{eliminando === p.id ? 'Eliminando…' : 'Eliminar'}</button>
        </div>
      ))}
    </div>
  )
}

function Mesas() {
  const [mesas, setMesas] = useState(null)
  const [cantidad, setCantidad] = useState('')
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  const cargar = useCallback(async () => {
    try {
      const m = await pedir('/api/admin/mesas', { cache: 'no-store' })
      setMesas(m)
      setCantidad((c) => c || String(m.filter((x) => x.activa).length || 10))
    } catch (e) {
      setError(e.message)
    }
  }, [])

  useEffect(() => { cargar() }, [cargar])

  async function guardar(e) {
    e.preventDefault()
    setGuardando(true)
    setError('')
    try {
      await pedir('/api/admin/mesas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cantidad: Number(cantidad) }),
      })
      await cargar()
    } catch (e2) {
      setError(e2.message)
    } finally {
      setGuardando(false)
    }
  }

  const activas = (mesas || []).filter((m) => m.activa)

  return (
    <div>
      <form className="row no-imprimir" onSubmit={guardar} style={{ alignItems: 'flex-end', flexWrap: 'wrap', marginBottom: 14 }}>
        <div className="campo">
          <label htmlFor="cantidad">Cantidad de mesas</label>
          <input id="cantidad" className="input" type="number" min="1" max="200" value={cantidad}
            onChange={(e) => setCantidad(e.target.value)} style={{ width: 140 }} />
        </div>
        <button className="btn primario" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</button>
        <button type="button" className="btn aji" onClick={() => window.print()}>Imprimir códigos QR</button>
      </form>
      {error && <p className="aviso" role="alert" style={{ marginBottom: 12 }}>{error}</p>}
      <p className="muted small no-imprimir" style={{ marginBottom: 14 }}>
        Cada QR abre el menú de su mesa. Imprímelos y pégalos en cada mesa.
      </p>
      <div className="rejilla">
        {activas.map((m) => (
          <div className="mesa-qr" key={m.numero}>
            <div className="num">Mesa {m.numero}</div>
            <img src={`/api/qr/${m.numero}`} alt={`Código QR de la mesa ${m.numero}`} width={220} height={220} />
          </div>
        ))}
      </div>
    </div>
  )
}

export default function AdminClient() {
  const [pestana, setPestana] = useState('menu')
  return (
    <main className="personal">
      <BarraPersonal rol="admin" titulo="Administración" subtitulo="Menú, mesas y códigos QR." />
      <div className="pestanas no-imprimir" role="group" aria-label="Secciones">
        <button className="btn" aria-pressed={pestana === 'menu'} onClick={() => setPestana('menu')}>Menú</button>
        <button className="btn" aria-pressed={pestana === 'mesas'} onClick={() => setPestana('mesas')}>Mesas y QR</button>
      </div>
      {pestana === 'menu' ? <Menu /> : <Mesas />}
    </main>
  )
}
