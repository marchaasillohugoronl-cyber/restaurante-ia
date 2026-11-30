import crypto from 'node:crypto'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

const COOKIE = 'staff_session'
const COOKIE_ROL = (rol) => `${COOKIE}_${rol}`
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
  if (!ROLES.includes(rol)) throw new Error('Puesto no válido')
  const jar = await cookies()
  const opciones = {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: DURACION_SEG,
  }
  const valorAnterior = jar.get(COOKIE)?.value
  const rolAnterior = rolDeCookie(valorAnterior)
  if (rolAnterior) jar.set(COOKIE_ROL(rolAnterior), valorAnterior, opciones)
  jar.delete(COOKIE)

  const payload = Buffer.from(JSON.stringify({ rol, exp: Date.now() + DURACION_SEG * 1000 })).toString('base64url')
  jar.set(COOKIE_ROL(rol), `${payload}.${firmar(payload)}`, opciones)
}

function rolDeCookie(valor) {
  if (!valor) return null
  try {
    const [payload, firma] = valor.split('.')
    if (!payload || !firma || !igual(firma, firmar(payload))) return null
    const { rol, exp } = JSON.parse(Buffer.from(payload, 'base64url').toString())
    if (!ROLES.includes(rol) || typeof exp !== 'number' || exp < Date.now()) return null
    return rol
  } catch {
    return null
  }
}

export async function cerrarSesion(rol) {
  const jar = await cookies()
  if (ROLES.includes(rol)) {
    jar.delete(COOKIE_ROL(rol))
    if (rolDeCookie(jar.get(COOKIE)?.value) === rol) jar.delete(COOKIE)
    return
  }
  jar.delete(COOKIE)
  for (const puesto of ROLES) jar.delete(COOKIE_ROL(puesto))
}

export async function leerRoles() {
  const jar = await cookies()
  const roles = new Set()
  const rolAnterior = rolDeCookie(jar.get(COOKIE)?.value)
  if (rolAnterior) roles.add(rolAnterior)
  for (const rol of ROLES) {
    if (rolDeCookie(jar.get(COOKIE_ROL(rol))?.value) === rol) roles.add(rol)
  }
  return [...roles]
}

export async function leerRol() {
  const roles = await leerRoles()
  return roles[roles.length - 1] || null
}

// Para páginas: si no hay sesión válida, manda al login.
export async function requerirRol(roles, destino) {
  const rol = await rolParaApi(roles)
  if (!rol) redirect(`/login?next=${encodeURIComponent(destino)}`)
  return rol
}

// Para APIs: devuelve el rol o null.
export async function rolParaApi(roles) {
  const sesiones = await leerRoles()
  if (sesiones.includes('admin')) return 'admin'
  return roles.find((rol) => sesiones.includes(rol)) || null
}
