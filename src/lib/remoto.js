// Cambios hechos desde el panel de gestión (especies y señuelos/cebos guardados en la base de
// datos) aplicados sobre los datos que trae el código. Se aplican una vez antes de abrir el
// visor; como modifican los objetos en su sitio, el resto de la app no tiene que saber nada.
import { ESPECIES, ESPECIES_POR_ID } from '../data/especies.js'
import { FOTOS } from '../data/fotos.js'
import { FOTOS_CEBOS } from '../data/fotosCebos.js'
import { api, HAY_CUENTAS } from './api.js'
import { norm } from './util.js'
import { setCitas } from './catalogo.js'

// campos de una especie que se pueden editar desde la gestión
export const CAMPOS_ESPECIE = ['comun', 'cientifico', 'alias', 'familia', 'origen', 'uicn', 'ceea', 'nota', 'notaEEI']

// copia de los datos originales (para poder deshacer y para saber qué se ha cambiado)
const ORIGINAL = {
  especies: Object.fromEntries(ESPECIES.map((e) => [e.id, { ...e }])),
  fotos: Object.fromEntries(Object.entries(FOTOS).map(([k, v]) => [k, { ...v }])),
  cebos: Object.fromEntries(Object.entries(FOTOS_CEBOS).map(([k, v]) => [k, { ...v }])),
}
export const especieOriginal = (id) => ORIGINAL.especies[id] || null
export const fotoOriginal = (id) => ORIGINAL.fotos[id] || null
export const ceboOriginal = (id) => ORIGINAL.cebos[id] || null
export const IDS_CEBOS_ORIGINALES = Object.keys(ORIGINAL.cebos)

let aplicado = null

/** Señuelos y cebos nuevos (creados en la gestión): su nombre se busca en los textos de las técnicas */
export const CEBOS_EXTRA = []

/** Aplica sobre los datos locales las filas de la base de datos */
export function aplicar(especies = [], cebos = []) {
  // primero se vuelve al original (por si se aplica más de una vez)
  for (const [id, e] of Object.entries(ORIGINAL.especies)) {
    const actual = ESPECIES_POR_ID[id]
    for (const k of Object.keys(actual)) if (!(k in e)) delete actual[k]
    Object.assign(actual, e)
  }
  for (let i = ESPECIES.length - 1; i >= 0; i--)
    if (!ORIGINAL.especies[ESPECIES[i].id]) {
      delete ESPECIES_POR_ID[ESPECIES[i].id]
      ESPECIES.splice(i, 1)
    }
  for (const k of Object.keys(FOTOS)) if (!ORIGINAL.fotos[k]) delete FOTOS[k]
  Object.assign(FOTOS, structuredClone(ORIGINAL.fotos))
  for (const k of Object.keys(FOTOS_CEBOS)) if (!ORIGINAL.cebos[k]) delete FOTOS_CEBOS[k]
  Object.assign(FOTOS_CEBOS, structuredClone(ORIGINAL.cebos))

  for (const { id, datos } of especies) {
    if (!id || !datos) continue
    const { foto, ...resto } = datos
    const campos = Object.fromEntries(Object.entries(resto).filter(([k]) => CAMPOS_ESPECIE.includes(k)))
    if (ESPECIES_POR_ID[id]) Object.assign(ESPECIES_POR_ID[id], campos)
    else if (campos.comun && campos.cientifico && campos.origen) {
      const nueva = { id, familia: '', uicn: null, ...campos, nueva: true }
      ESPECIES.push(nueva)
      ESPECIES_POR_ID[id] = nueva
    }
    if (foto?.url) FOTOS[id] = { url: foto.url, autor: foto.autor || '', licencia: foto.licencia || '', fuente: foto.fuente || foto.url }
  }
  CEBOS_EXTRA.length = 0
  for (const c of cebos) {
    if (!c?.id) continue
    if (c.foto?.url)
      FOTOS_CEBOS[c.id] = {
        url: c.foto.url,
        autor: c.foto.autor || '',
        licencia: c.foto.licencia || '',
        fuente: c.foto.fuente || c.foto.url,
        editado: true,
      }
    if (!ORIGINAL.cebos[c.id] && c.nombre && norm(c.nombre).length >= 3) CEBOS_EXTRA.push({ id: c.id, clave: norm(c.nombre) })
  }
  // los nombres más largos primero: «cucharilla mepps» antes que «cucharilla»
  CEBOS_EXTRA.sort((a, b) => b.clave.length - a.clave.length)
}

/** Descarga los cambios y los aplica (una vez; con `forzar`, otra vez). No tarda más de 3 s. */
export function cargarDatosRemotos(forzar = false) {
  if (!HAY_CUENTAS) return Promise.resolve()
  if (aplicado && !forzar) return aplicado
  const pedir = Promise.all([api.especiesRemotas().catch(() => []), api.cebosRemotos().catch(() => []), api.citas().catch(() => [])]).then(
    ([e, c, ci]) => {
      aplicar(e, c)
      setCitas(ci) // después: las citas pueden ser de especies nuevas
    },
  )
  const limite = new Promise((r) => setTimeout(r, 3000))
  aplicado = Promise.race([pedir, limite])
  return aplicado
}
