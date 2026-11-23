import { v2 as cloudinary } from 'cloudinary'
import { ErrorNegocio } from './data.js'

// Firma para que el navegador suba la foto directo a Cloudinary sin exponer el API secret.
export function firmaDeSubida(carpeta = 'restaurante/menu') {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME
  const apiKey = process.env.CLOUDINARY_API_KEY
  const apiSecret = process.env.CLOUDINARY_API_SECRET
  if (!cloudName || !apiKey || !apiSecret) {
    throw new ErrorNegocio('Falta configurar Cloudinary en .env.local', 500)
  }
  const timestamp = Math.round(Date.now() / 1000)
  const signature = cloudinary.utils.api_sign_request({ timestamp, folder: carpeta }, apiSecret)
  return { cloudName, apiKey, timestamp, folder: carpeta, signature }
}
