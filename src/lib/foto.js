// Preparación de las fotos que se adjuntan a una aportación, todo en el navegador:
// se gira según la cámara, se reduce a un tamaño razonable y se vuelve a codificar, con lo
// que desaparecen los metadatos (ubicación GPS, modelo de cámara, fecha exacta…).

export const LADO_MAX = 1600 // píxeles del lado mayor
export const MAX_ORIGINAL = 25 * 1024 * 1024 // 25 MB

async function decodificar(archivo) {
  // createImageBitmap respeta la orientación EXIF (las fotos del móvil no salen tumbadas)
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(archivo, { imageOrientation: 'from-image' })
    } catch {
      /* algunos navegadores no aceptan la opción: se usa <img> */
    }
  }
  const url = URL.createObjectURL(archivo)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    return img
  } finally {
    URL.revokeObjectURL(url)
  }
}

const aBlob = (canvas, tipo, calidad) => new Promise((ok, mal) => canvas.toBlob((b) => (b ? ok(b) : mal(new Error('No se pudo convertir la imagen'))), tipo, calidad))

/**
 * Archivo de imagen → { jpeg, png, url, ancho, alto, nombre }
 *   jpeg: la foto final (para descargar, compartir o adjuntar)
 *   png:  la misma foto en PNG (es el formato que los navegadores dejan copiar al portapapeles)
 */
export async function prepararFoto(archivo, nombreBase = 'dondepica-foto') {
  if (!archivo || !archivo.type.startsWith('image/')) throw new Error('El archivo no es una imagen.')
  if (archivo.size > MAX_ORIGINAL) throw new Error('La imagen pesa demasiado (máximo 25 MB).')
  let img
  try {
    img = await decodificar(archivo)
  } catch {
    throw new Error('No se ha podido leer la imagen. Prueba con una foto JPG o PNG.')
  }
  const w0 = img.width || img.naturalWidth
  const h0 = img.height || img.naturalHeight
  const escala = Math.min(1, LADO_MAX / Math.max(w0, h0))
  const ancho = Math.round(w0 * escala)
  const alto = Math.round(h0 * escala)
  const canvas = document.createElement('canvas')
  canvas.width = ancho
  canvas.height = alto
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff' // las PNG con transparencia no quedan en negro al pasar a JPG
  ctx.fillRect(0, 0, ancho, alto)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, ancho, alto)
  img.close?.()
  const [jpeg, png] = await Promise.all([aBlob(canvas, 'image/jpeg', 0.86), aBlob(canvas, 'image/png')])
  const nombre = `${nombreBase}.jpg`
  return { jpeg, png, url: URL.createObjectURL(jpeg), ancho, alto, nombre, archivo: new File([jpeg], nombre, { type: 'image/jpeg' }) }
}

/** Copia la foto al portapapeles. Devuelve true si se ha podido. */
export async function copiarFoto(foto) {
  try {
    if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') return false
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': foto.png })])
    return true
  } catch {
    return false
  }
}

/** Descarga la foto con su nombre */
export function descargarFoto(foto) {
  const a = document.createElement('a')
  a.href = foto.url
  a.download = foto.nombre
  document.body.appendChild(a)
  a.click()
  a.remove()
}

/** ¿Se puede compartir la foto con el menú del sistema (móvil: correo, WhatsApp…)? */
export const puedeCompartirFoto = (foto) => {
  try {
    return !!foto && !!navigator.canShare?.({ files: [foto.archivo] })
  } catch {
    return false
  }
}

export const tamano = (bytes) => (bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB` : `${Math.round(bytes / 1024)} KB`)

/** Texto de un nombre para usarlo en el nombre del archivo */
export const slug = (t) =>
  String(t || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40)
