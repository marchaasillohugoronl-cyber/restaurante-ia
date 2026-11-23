// Crea las tablas y carga datos de ejemplo en Neon.
// Uso: npm run db:setup   (lee DATABASE_URL desde .env.local)
import { readFileSync } from 'node:fs'
import { neon } from '@neondatabase/serverless'

if (!process.env.DATABASE_URL) {
  console.error('Falta DATABASE_URL. Copia .env.example a .env.local y pega tu cadena de conexión de Neon.')
  process.exit(1)
}

const sql = neon(process.env.DATABASE_URL)

function sentencias(archivo) {
  const texto = readFileSync(new URL(`../db/${archivo}`, import.meta.url), 'utf8')
  return texto
    .split('\n')
    .filter((linea) => !linea.trim().startsWith('--'))
    .join('\n')
    .split(/;\s*(?:\n|$)/)
    .map((s) => s.trim())
    .filter(Boolean)
}

for (const archivo of ['schema.sql', 'seed.sql']) {
  const lista = sentencias(archivo)
  for (const s of lista) {
    await sql.query(s)
  }
  console.log(`✔ ${archivo} (${lista.length} sentencias)`)
}

console.log('Listo. Base de datos preparada.')
