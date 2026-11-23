import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { IcoCerrar } from './Iconos.jsx'

/** Foto a pantalla completa con su autor y licencia. foto = { url, autor, licencia, fuente } */
export default function VisorFoto({ foto, titulo, subtitulo, cerrar }) {
  // versión más grande en iNaturalist; en Commons se pide una miniatura mayor
  // de mayor a menor: miniatura grande, archivo original de Commons y, por último, la foto tal cual
  const candidatas = [
    foto.url.replace(/\/(medium|small)\.(jpe?g|png)/i, '/large.$2').replace(/\/\d+px-/, '/1280px-'),
    foto.url.replace(/\/thumb\/(.+)\/\d+px-[^/]+$/, '/$1').replace('//thumb.wikimedia.org/', '//upload.wikimedia.org/'),
    foto.url,
  ].filter((u, i, l) => l.indexOf(u) === i)
  const [intento, setIntento] = useState(0)
  const src = candidatas[Math.min(intento, candidatas.length - 1)]
  useEffect(() => {
    const onKey = (ev) => {
      if (ev.key !== 'Escape') return
      ev.stopImmediatePropagation()
      cerrar()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [cerrar])
  // se dibuja en <body>: dentro de la carpeta (que tiene sombra con filter) «fixed» no ocuparía toda la pantalla
  return createPortal(
    <div className="visor-foto" role="dialog" aria-label={`Foto de ${titulo}`} onClick={cerrar}>
      <button className="visor-cerrar" onClick={cerrar} aria-label="Cerrar foto">
        <IcoCerrar />
      </button>
      <figure onClick={(ev) => ev.stopPropagation()}>
        <img src={src} alt={`${titulo} (${subtitulo})`} onError={() => intento < candidatas.length - 1 && setIntento(intento + 1)} />
        <figcaption>
          <b>{titulo}</b> <i>{subtitulo}</i>
          <span>
            Foto: {foto.autor} ·{' '}
            <a href={foto.fuente} target="_blank" rel="noreferrer">
              {foto.licencia}
            </a>
          </span>
        </figcaption>
      </figure>
    </div>,
    document.body,
  )
}
