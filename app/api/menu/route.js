import { db } from '@/lib/db'
import { json, ruta } from '@/lib/http'

export const dynamic = 'force-dynamic'

export const GET = ruta(null, async () => json(await db().menu()))
