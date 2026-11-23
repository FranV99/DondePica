import { Logo } from '../components/Iconos.jsx'

export default function Cargando({ texto = 'Cargando…' }) {
  return (
    <div className="pagina-cargando" role="status">
      <Logo className="pc-logo" />
      <span>{texto}</span>
    </div>
  )
}
