'use client'
import { useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'

const PUESTOS = [
  { rol: 'caja', nombre: 'Caja', destino: '/caja' },
  { rol: 'cocina', nombre: 'Cocina', destino: '/cocina' },
  { rol: 'mesero', nombre: 'Mesero', destino: '/mesero' },
  { rol: 'admin', nombre: 'Administración', destino: '/admin' },
]

export default function LoginForm() {
  const router = useRouter()
  const next = useSearchParams().get('next')
  const [rol, setRol] = useState('caja')
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(false)

  async function entrar(e) {
    e.preventDefault()
    setCargando(true)
    setError('')
    try {
      const r = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rol, pin }),
      })
      const cuerpo = await r.json()
      if (!r.ok) {
        setError(cuerpo.error || 'No se pudo entrar')
        return
      }
      const propio = PUESTOS.find((p) => p.rol === rol).destino
      // Solo se acepta el destino interno del puesto elegido (administración puede abrir cualquiera).
      const destinoValido = next && next.startsWith('/') && !next.startsWith('//')
      const seguro = destinoValido && (rol === 'admin' || next === propio) ? next : propio
      router.push(seguro)
      router.refresh()
    } catch {
      setError('Sin conexión. Intenta de nuevo.')
    } finally {
      setCargando(false)
    }
  }

  return (
    <form className="stack" onSubmit={entrar}>
      <div className="campo">
        <label htmlFor="rol">Puesto</label>
        <select id="rol" className="input" value={rol} onChange={(e) => setRol(e.target.value)}>
          {PUESTOS.map((p) => (
            <option key={p.rol} value={p.rol}>{p.nombre}</option>
          ))}
        </select>
      </div>
      <div className="campo">
        <label htmlFor="pin">PIN</label>
        <input
          id="pin"
          className="input"
          type="password"
          inputMode="numeric"
          autoComplete="off"
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          required
        />
      </div>
      {error && <p className="aviso" role="alert">{error}</p>}
      <button className="btn primario" disabled={cargando || !pin}>
        {cargando ? 'Entrando…' : 'Entrar'}
      </button>
    </form>
  )
}
