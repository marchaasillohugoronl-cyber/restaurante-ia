import { neon } from '@neondatabase/serverless'
import { makeData } from './data.js'

let data

// Conexión perezosa: el build de Next.js no necesita DATABASE_URL, solo el servidor en ejecución.
export function db() {
  if (!data) {
    if (!process.env.DATABASE_URL) {
      throw new Error('Falta DATABASE_URL. Revisa tu archivo .env.local')
    }
    data = makeData(neon(process.env.DATABASE_URL))
  }
  return data
}
