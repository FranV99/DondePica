import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import Cabecera from '../components/Cabecera.jsx'
import {
  IcoAportar,
  IcoBuscar,
  IcoCamara,
  IcoDocumento,
  IcoGithub,
  IcoGota,
  IcoMapa,
  IcoMosca,
  IcoPez,
  IcoPin,
  Logo,
} from '../components/Iconos.jsx'
import { useAuth } from '../lib/sesion.js'
import { PROYECTO } from '../lib/contribuir.js'
import { ESPECIES } from '../data/especies.js'
import { FOTOS } from '../data/fotos.js'

const base = import.meta.env.BASE_URL

// especies para la tira de fotos de la portada
const ESCAPARATE = ['trucha', 'barbo_comun', 'black_bass', 'carpa', 'lucio', 'boga_tajo', 'tenca', 'salmon', 'anguila', 'siluro']

const PUBLICOS = [
  {
    icono: IcoMosca,
    titulo: 'Si empiezas a pescar',
    texto:
      'Qué caña, qué línea y qué cebo usar para cada pez, en qué época y a qué hora. Explicado como te lo contaría alguien que lleva años en el río.',
  },
  {
    icono: IcoPez,
    titulo: 'Si ya pescas y quieres más',
    texto:
      'Descubre especies que no sabías que tenías cerca, prueba modalidades nuevas y encuentra ríos y embalses donde no has estado nunca.',
  },
  {
    icono: IcoGota,
    titulo: 'Si te gusta la naturaleza',
    texto:
      'Peces endémicos que solo viven aquí, especies amenazadas y especies invasoras: conoce los ríos de España y por qué hay que cuidarlos.',
  },
  {
    icono: IcoAportar,
    titulo: 'Si quieres aportar',
    texto: 'Un pez que falta, una foto de tu captura o un truco que funciona. El mapa es abierto y lo mejoramos entre todos.',
  },
]

const FUNCIONES = [
  {
    icono: IcoBuscar,
    titulo: 'Busca cualquier agua',
    texto: 'Más de 7.000 ríos, embalses, lagos, lagunas y balsas. Búscalos por nombre, por pueblo o por comunidad autónoma.',
  },
  {
    icono: IcoPez,
    titulo: `${ESPECIES.length} especies`,
    texto: 'Fichas con fotos, variedades, familia, origen y estado de conservación (UICN y Catálogo Español de Especies Amenazadas).',
  },
  {
    icono: IcoPin,
    titulo: 'Dónde vive cada pez',
    texto: 'Elige una especie y el mapa te enseña las aguas donde vive, con su foto encima de cada sitio.',
  },
  {
    icono: IcoMosca,
    titulo: 'Técnicas, cebos y señuelos',
    texto: 'Modalidades de pesca para cada especie: caña, carrete, línea, anzuelos, montajes y cebos con fotos.',
  },
  {
    icono: IcoMapa,
    titulo: 'Zonas de pesca',
    texto: 'Refugios donde está prohibido pescar, tramos libres o sin muerte y cotos, con la regulación de cada tramo.',
  },
  {
    icono: IcoDocumento,
    titulo: 'Normativa por comunidad',
    texto: 'Licencias, vedas, tallas y cupos de las 15 comunidades peninsulares, con enlace a la norma oficial.',
  },
  {
    icono: IcoGota,
    titulo: 'Mejor época y hora',
    texto: 'Calendario de cada especie: cuándo se pesca mejor y en qué momento del día está más activa.',
  },
  {
    icono: IcoCamara,
    titulo: 'Comparte tus capturas',
    texto: 'Sube la foto de lo que has pescado y ayuda a completar el mapa (con tu nombre en los créditos).',
  },
]

const VENTAJAS = [
  ['Contribuye al mapa', 'Envía capturas con foto, peces que faltan, masas de agua nuevas y trucos de pesca.'],
  ['Guarda tus favoritos', 'Ten a mano tus ríos, embalses y especies favoritas para volver a ellos con un clic.'],
  ['Sigue tus aportaciones', 'Mira si tus aportaciones están pendientes de revisar, aprobadas o necesitan algún cambio.'],
  ['Aparece en los créditos', 'Tus fotos y aportaciones aprobadas se publican con tu alias.'],
]

export default function Landing() {
  const { hayCuentas, usuario } = useAuth()
  // quien llega desde la portada ya sabe de qué va: el visor no le enseña la bienvenida
  useEffect(() => {
    try {
      localStorage.setItem('dondepica-bienvenida-vista', '1')
    } catch {
      /* sin almacenamiento */
    }
  }, [])
  const fotos = ESCAPARATE.map((id) => ({ id, e: ESPECIES.find((x) => x.id === id), f: FOTOS[id] })).filter((x) => x.e && x.f)
  return (
    <div className="pagina landing">
      <Cabecera
        enlaces={[
          ['#que-es', 'Qué es'],
          ['#para-quien', 'Para quién'],
          ['#funciones', 'Funciones'],
          ...(hayCuentas ? [['#cuenta', 'Tu cuenta']] : []),
          ['#abierto', 'Código abierto'],
        ]}
      />

      <main>
        {/* ─── portada */}
        <section className="lp-hero">
          <div className="lp-hero-texto">
            <p className="lp-antetitulo">Pesca continental · España</p>
            <h1>
              Descubre qué pica <em>en cada río</em>
            </h1>
            <p className="lp-entradilla">
              {PROYECTO.nombre} es el mapa abierto de la pesca en España: qué peces viven en cada río, embalse y laguna, cómo se pescan y qué normas
              hay en cada tramo. Gratis, sin anuncios y hecho entre todos.
            </p>
            <div className="lp-botones">
              <Link className="lp-btn lp-btn-principal" to="/mapa">
                <IcoMapa width={19} height={19} /> Abrir el mapa
              </Link>
              {hayCuentas && !usuario && (
                <Link className="lp-btn" to="/registro">
                  Crear cuenta gratis
                </Link>
              )}
              {usuario && (
                <Link className="lp-btn" to="/perfil">
                  Ir a mi perfil
                </Link>
              )}
            </div>
            <p className="lp-sin-cuenta">El mapa se usa sin registrarse. La cuenta solo hace falta para contribuir y guardar favoritos.</p>
          </div>
          <figure className="lp-captura">
            <span className="lp-clip" aria-hidden />
            <img
              src={`${base}img/landing/mapa.jpg`}
              alt="El mapa de DóndePica con los ríos, embalses y lagunas de toda España"
              loading="eager"
            />
            <figcaption>El visor: ríos, embalses y lagunas de toda España.</figcaption>
          </figure>
        </section>

        <section className="lp-cifras" aria-label="DóndePica en cifras">
          <div>
            <b>+7.000</b>
            <span>masas de agua</span>
          </div>
          <div>
            <b>{ESPECIES.length}</b>
            <span>especies de peces</span>
          </div>
          <div>
            <b>15</b>
            <span>comunidades con su normativa</span>
          </div>
          <div>
            <b>100 %</b>
            <span>abierto y gratuito</span>
          </div>
        </section>

        {/* ─── qué es */}
        <section className="lp-seccion" id="que-es">
          <div className="lp-cab-seccion">
            <p className="lp-antetitulo">Qué es</p>
            <h2>Un cuaderno de campo para los ríos de España</h2>
            <p>
              Reunimos en un solo mapa lo que normalmente está repartido entre atlas científicos, boletines oficiales y conversaciones en la
              orilla: dónde vive cada especie, cómo se pesca y qué está permitido en cada sitio.
            </p>
          </div>
          {fotos.length > 0 && (
            <ul className="lp-tira" aria-label="Algunas de las especies">
              {fotos.map(({ id, e, f }) => (
                <li key={id}>
                  <img src={f.url} alt={e.comun} loading="lazy" onError={(ev) => (ev.currentTarget.parentElement.style.display = 'none')} />
                  <span>{e.comun}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* ─── para quién */}
        <section className="lp-seccion lp-papel" id="para-quien">
          <div className="lp-cab-seccion">
            <p className="lp-antetitulo">Para quién</p>
            <h2>Para quien pesca, para quien empieza y para quien quiere aprender</h2>
          </div>
          <div className="lp-publicos">
            {PUBLICOS.map(({ icono: I, titulo, texto }) => (
              <article key={titulo}>
                <span className="medallon" aria-hidden>
                  <I />
                </span>
                <h3>{titulo}</h3>
                <p>{texto}</p>
              </article>
            ))}
          </div>
        </section>

        {/* ─── funciones */}
        <section className="lp-seccion" id="funciones">
          <div className="lp-cab-seccion">
            <p className="lp-antetitulo">Funciones</p>
            <h2>Todo lo que puedes hacer en el mapa</h2>
          </div>
          <div className="lp-funciones">
            {FUNCIONES.map(({ icono: I, titulo, texto }) => (
              <article key={titulo}>
                <I width={22} height={22} />
                <div>
                  <h3>{titulo}</h3>
                  <p>{texto}</p>
                </div>
              </article>
            ))}
          </div>
          <div className="lp-centro">
            <Link className="lp-btn lp-btn-principal" to="/mapa">
              <IcoMapa width={19} height={19} /> Probar el mapa ahora
            </Link>
          </div>
        </section>

        {/* ─── cuenta */}
        {hayCuentas && (
          <section className="lp-seccion lp-cuenta" id="cuenta">
            <div className="lp-cuenta-caja">
              <div className="lp-cab-seccion">
                <p className="lp-antetitulo">Tu cuenta</p>
                <h2>Regístrate para contribuir y sacarle más partido</h2>
                <p>El mapa siempre se podrá usar sin cuenta. Con una cuenta gratuita, además:</p>
              </div>
              <ol className="lp-ventajas">
                {VENTAJAS.map(([t, d]) => (
                  <li key={t}>
                    <b>{t}</b>
                    <span>{d}</span>
                  </li>
                ))}
              </ol>
              <div className="lp-botones">
                {usuario ? (
                  <Link className="lp-btn lp-btn-principal" to="/perfil">
                    Ir a mi perfil
                  </Link>
                ) : (
                  <>
                    <Link className="lp-btn lp-btn-principal" to="/registro">
                      Crear cuenta gratis
                    </Link>
                    <Link className="lp-btn" to="/entrar">
                      Ya tengo cuenta
                    </Link>
                  </>
                )}
              </div>
            </div>
          </section>
        )}

        {/* ─── código abierto */}
        <section className="lp-seccion lp-abierto" id="abierto">
          <div className="lp-cab-seccion">
            <p className="lp-antetitulo">Código abierto</p>
            <h2>Abierto, como un río</h2>
            <p>
              El código es libre ({PROYECTO.licenciaCodigo}) y los datos se publican con licencia {PROYECTO.licenciaDatos}. Puedes verlo,
              copiarlo, mejorarlo y usarlo en tus propios proyectos. Usamos datos públicos del IGN, de los servicios de pesca de las
              comunidades autónomas y de atlas científicos, siempre citando la fuente.
            </p>
          </div>
          <div className="lp-botones lp-centro">
            <a className="lp-btn" href={PROYECTO.repo} target="_blank" rel="noreferrer">
              <IcoGithub width={18} height={18} /> Ver el código en GitHub
            </a>
          </div>
        </section>
      </main>

      <footer className="lp-pie">
        <div className="lp-pie-marca">
          <Logo className="lp-pie-logo" />
          <span>
            <b className="marca-logo">
              Dónde<span>Pica</span>
            </b>
            <small>{PROYECTO.lema}</small>
          </span>
        </div>
        <nav>
          <Link to="/mapa">Mapa</Link>
          {hayCuentas && <Link to={usuario ? '/perfil' : '/entrar'}>{usuario ? 'Mi perfil' : 'Entrar'}</Link>}
          <a href={PROYECTO.repo} target="_blank" rel="noreferrer">
            GitHub
          </a>
        </nav>
        <p>
          Información orientativa: antes de pescar consulta siempre la normativa vigente de tu comunidad. Mapas: IGN, © colaboradores de
          OpenStreetMap y Esri. Fotos: Wikimedia Commons e iNaturalist.
        </p>
      </footer>
    </div>
  )
}
