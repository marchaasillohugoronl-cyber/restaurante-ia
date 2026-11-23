import crypto from 'node:crypto'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

const COOKIE = 'staff_session'
const DURACION_SEG = 60 * 60 * 12

export const ROLES = ['caja', 'cocina', 'mesero', 'admin']

function secreto() {
  const s = process.env.AUTH_SECRET
  if (!s || s.length < 16) throw new Error('Falta AUTH_SECRET en .env.local (mínimo 16 caracteres)')
  return s
}

function firmar(texto) {
  return crypto.createHmac('sha256', secreto()).update(texto).digest('base64url')
}

function igual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest()
  const hb = crypto.createHash('sha256').update(String(b)).digest()
  return crypto.timingSafeEqual(ha, hb)
}

export function pinValido(rol, pin) {
  if (!ROLES.includes(rol)) return false
  const esperado = process.env[`PIN_${rol.toUpperCase()}`]
  if (!esperado) return false
  return igual(pin ?? '', esperado)
}

export async function crearSesion(rol) {
  const payload = Buffer.from(JSON.stringify({ rol, exp: Date.now() + DURACION_SEG * 1000 })).toString('base64url')
  const jar = await cookies()
  jar.set(COOKIE, `${payload}.${firmar(payload)}`, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: DURACION_SEG,
  })
}

export async function cerrarSesion() {
  const jar = await cookies()
  jar.delete(COOKIE)
}

export async function leerRol() {
  const jar = await cookies()
  const valor = jar.get(COOKIE)?.value
  if (!valor) return null
  const [payload, firma] = valor.split('.')
  if (!payload || !firma || !igual(firma, firmar(payload))) return null
  try {
    const { rol, exp } = JSON.parse(Buffer.from(payload, 'base64url').toString())
    if (!ROLES.includes(rol) || typeof exp !== 'number' || exp < Date.now()) return null
    return rol
  } catch {
    return null
  }
}

// El administrador puede entrar a todo.
function permitido(rol, roles) {
  return rol && (rol === 'admin' || roles.includes(rol))
}

// Para páginas: si no hay sesión válida, manda al login.
export async function requerirRol(roles, destino) {
  const rol = await leerRol()
  if (!permitido(rol, roles)) redirect(`/login?next=${encodeURIComponent(destino)}`)
  return rol
}

// Para APIs: devuelve el rol o null.
export async function rolParaApi(roles) {
  const rol = await leerRol()
  return permitido(rol, roles) ? rol : null
}
