export function soles(n) {
  return `S/ ${Number(n).toFixed(2)}`
}

// Pide a Cloudinary una versión liviana y recortada de la foto.
export function foto(url, ancho = 400) {
  if (!url || !url.includes('/upload/')) return url
  return url.replace('/upload/', `/upload/w_${ancho},h_${ancho},c_fill,q_auto,f_auto/`)
}

export function emojiDe(categoria = '') {
  const c = categoria.toLowerCase()
  if (c.includes('beb')) return '🥤'
  if (c.includes('post')) return '🍮'
  if (c.includes('entr')) return '🥗'
  return '🍽️'
}

export const ESTADO_TEXTO = {
  pendiente_pago: 'Esperando pago',
  pagado: 'Pagado',
  en_preparacion: 'En preparación',
  listo: 'Listo',
  entregado: 'Entregado',
  cancelado: 'Cancelado',
}

export function minutosDesde(fecha, ahora = Date.now()) {
  if (!fecha) return 0
  return Math.max(0, Math.floor((ahora - new Date(fecha).getTime()) / 60000))
}
