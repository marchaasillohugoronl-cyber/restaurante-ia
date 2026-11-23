import { firmaDeSubida } from '@/lib/cloudinary'
import { json, ruta } from '@/lib/http'

export const dynamic = 'force-dynamic'

export const POST = ruta(['admin'], async () => json(firmaDeSubida()))
