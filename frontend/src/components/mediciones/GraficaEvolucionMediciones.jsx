import { useId, useMemo, useState } from 'react'
import { fechaMedicion, formatearNumero, valorNumerico } from '../../utils/mediciones'

const metricas = [
  { campo: 'peso', label: 'Peso', unidad: 'kg', color: '#246b55' },
  { campo: 'estatura', label: 'Estatura', unidad: 'm', color: '#4d816f', decimales: 2 },
  { campo: 'imc', label: 'IMC', unidad: '', color: '#a77951' },
  { campo: 'grasaCorporal', label: 'Grasa corporal', unidad: '%', color: '#9b6b57' },
  { campo: 'grasaVisceral', label: 'Grasa visceral', unidad: 'nivel', color: '#6c7f96' },
  { campo: 'masaMuscular', label: 'Masa muscular', unidad: 'kg', color: '#4f7c72' },
  { campo: 'masaOsea', label: 'Masa ósea', unidad: 'kg', color: '#8b7d6b' },
  { campo: 'proteina', label: 'Proteína', unidad: '%', color: '#7a6f9b' },
]

const fechaCorta = new Intl.DateTimeFormat('es-MX', { day: '2-digit', month: 'short' })
const fechaCompleta = new Intl.DateTimeFormat('es-MX', { day: '2-digit', month: 'short', year: 'numeric' })
const fechasPorPagina = 8
const maxPuntos = 120

function resumirSerie(serie) {
  if (serie.length <= maxPuntos) return serie
  // Conserva ambos extremos y los mínimos y máximos de cada tramo.
  const tramos = (maxPuntos - 2) / 2
  const reducida = [serie[0]]
  for (let tramo = 0; tramo < tramos; tramo++) {
    const inicio = 1 + Math.floor(tramo * (serie.length - 2) / tramos)
    const fin = 1 + Math.floor((tramo + 1) * (serie.length - 2) / tramos)
    let bajo = inicio
    let alto = inicio
    for (let i = inicio + 1; i < fin; i++) {
      if (serie[i].valor < serie[bajo].valor) bajo = i
      if (serie[i].valor > serie[alto].valor) alto = i
    }
    reducida.push(serie[Math.min(bajo, alto)])
    if (bajo !== alto) reducida.push(serie[Math.max(bajo, alto)])
  }
  reducida.push(serie.at(-1))
  return reducida
}

function GraficaEvolucionMediciones({ mediciones, onVerMedicion }) {
  const [campoActivo, setCampoActivo] = useState('peso')
  const metrica = metricas.find((item) => item.campo === campoActivo) || metricas[0]
  const [pagina, setPagina] = useState(0)
  const id = useId()
  const paginas = Math.max(1, Math.ceil(mediciones.length / fechasPorPagina))
  const paginaActual = Math.min(pagina, paginas - 1)
  const inicioPagina = paginaActual * fechasPorPagina
  const medicionesVisibles = mediciones.slice(inicioPagina, inicioPagina + fechasPorPagina)
  const serie = useMemo(() => mediciones
    .map(medicion => ({ tiempo: Date.parse(fechaMedicion(medicion)), valor: valorNumerico(medicion[campoActivo]) }))
    .filter(item => Number.isFinite(item.tiempo) && item.valor !== null)
    .sort((a, b) => a.tiempo - b.tiempo), [mediciones, campoActivo])
  const datos = resumirSerie(serie)

  const ancho = 620
  const alto = 220
  const margen = { arriba: 15, derecha: 18, abajo: 48, izquierda: 52 }
  const anchoGrafica = ancho - margen.izquierda - margen.derecha
  const altoGrafica = alto - margen.arriba - margen.abajo
  const valores = datos.map((item) => item.valor)
  const minimoReal = valores.length ? Math.min(...valores) : 0
  const maximoReal = valores.length ? Math.max(...valores) : 1
  const separacion = Math.max((maximoReal - minimoReal) * 0.12, maximoReal * 0.03, 0.5)
  const minimo = minimoReal - separacion
  const maximo = maximoReal + separacion
  const rango = maximo - minimo || 1
  const primerTiempo = datos[0]?.tiempo
  const periodo = datos.at(-1)?.tiempo - primerTiempo
  const puntos = datos.map((item, indice) => ({
    ...item,
    x: margen.izquierda + (periodo > 0 ? (item.tiempo - primerTiempo) / periodo : datos.length === 1 ? 0.5 : indice / (datos.length - 1)) * anchoGrafica,
    y: margen.arriba + altoGrafica - ((item.valor - minimo) / rango) * altoGrafica,
  }))
  const linea = puntos.map(punto => punto.x + ',' + punto.y).join(' ')
  const base = margen.arriba + altoGrafica
  const indicesFecha = new Set(
    datos.length <= 5
      ? datos.map((_, indice) => indice)
      : [0, Math.round((datos.length - 1) * 0.25), Math.round((datos.length - 1) * 0.5), Math.round((datos.length - 1) * 0.75), datos.length - 1],
  )

  return (
    <div className="min-w-0 overflow-hidden rounded-2xl border border-[#dce8e2] bg-white/70 p-4">
      {onVerMedicion && <div className="mb-5 border-b border-[#dce8e2] pb-5">
        <h3 id={id + "-tabla"} className="font-extrabold text-[#173f34]">Tabla de progreso</h3>
        <p className="mb-3 text-xs text-[#52716a]">Selecciona una fecha para abrir el registro. Desplaza la tabla para consultar más fechas.</p>
        <div role="region" aria-labelledby={id + "-tabla"} tabIndex={0}
          className="max-w-full overflow-x-auto rounded-xl border border-[#dce8e2] focus-visible:outline-2 focus-visible:outline-[#246b55]">
          <table aria-labelledby={id + "-tabla"} className="w-full border-separate border-spacing-0 text-sm">
            <thead>
              <tr className="bg-[#edf5ef] text-[#173f34]">
                <th scope="col" className="sticky left-0 z-10 bg-[#edf5ef] px-3 py-2 text-left">Indicador</th>
                {medicionesVisibles.map(medicion => {
                  const fecha = fechaMedicion(medicion)
                  const etiqueta = fecha && Number.isFinite(Date.parse(fecha))
                    ? fechaCompleta.format(new Date(fecha))
                    : 'Sin fecha'
                  return <th key={medicion._id} scope="col" className="whitespace-nowrap px-2 py-1">
                    <button type="button" onClick={() => onVerMedicion(medicion)} aria-label={'Ver medición del ' + etiqueta}
                      className="min-h-11 rounded-lg px-2 text-xs font-bold text-[#246b55] hover:bg-white focus-visible:ring-2 focus-visible:ring-[#246b55]">{etiqueta}</button>
                  </th>
                })}
              </tr>
            </thead>
            <tbody>
              {metricas.map(({ campo, label, unidad, decimales }) => (
                <tr key={campo} className={campo === campoActivo ? 'bg-[#e2f1e8]' : 'bg-white'}>
                  <th scope="row" className={'sticky left-0 z-10 whitespace-nowrap border-t border-[#e1ebe4] px-3 py-2 text-left text-xs font-bold text-[#173f34] ' + (campo === campoActivo ? 'bg-[#e2f1e8]' : 'bg-white')}>
                    {label} {unidad && <span className="font-medium text-[#52716a]">({unidad})</span>}
                  </th>
                  {medicionesVisibles.map(medicion => <td key={medicion._id} className="border-t border-[#e1ebe4] px-3 py-2 text-center text-xs tabular-nums text-[#315d4b]">{formatearNumero(medicion[campo], decimales)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {paginas > 1 && <nav aria-label="Páginas de la tabla de progreso" className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p role="status" className="text-xs text-[#52716a]">{inicioPagina + 1}–{inicioPagina + medicionesVisibles.length} de {mediciones.length} registros</p>
          <div className="flex gap-2">
            <button type="button" disabled={paginaActual === 0} onClick={() => setPagina(paginaActual - 1)} className="min-h-11 rounded-lg border border-[#c9ddd3] px-3 text-xs font-bold text-[#246b55] disabled:opacity-40">Más recientes</button>
            <button type="button" disabled={paginaActual === paginas - 1} onClick={() => setPagina(paginaActual + 1)} className="min-h-11 rounded-lg border border-[#c9ddd3] px-3 text-xs font-bold text-[#246b55] disabled:opacity-40">Más antiguas</button>
          </div>
        </nav>}
      </div>}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0"><p className="font-extrabold text-[#173f34]">Evolución por fecha</p><p className="text-xs text-slate-500">Elige un indicador para cambiar la gráfica.</p></div>
        <label className="min-w-0 sm:w-52">
          <span className="mb-1 block text-xs font-bold text-[#48685c]">Medida</span>
          <select value={campoActivo} onChange={(event) => setCampoActivo(event.target.value)} className="min-w-0 w-full rounded-xl border border-[#c9ddd3] bg-white px-3 py-2 text-sm font-bold text-[#173f34] outline-none focus:border-[#4d816f]">
            {metricas.map((item) => <option key={item.campo} value={item.campo}>{item.label}</option>)}
          </select>
        </label>
      </div>

      {datos.length === 0 ? (
        <div className="grid h-[190px] place-items-center rounded-xl bg-[#f5f9f7] px-4 text-center text-sm text-slate-400">No hay datos registrados para {metrica.label.toLowerCase()}</div>
      ) : (
        <div className="min-w-0 overflow-x-auto pb-1">
          <svg viewBox={`0 0 ${ancho} ${alto}`} className="h-auto min-w-[520px] w-full" role="img" aria-label={`Gráfica de evolución de ${metrica.label}`}>
            {[0, 0.25, 0.5, 0.75, 1].map((porcion) => {
              const y = margen.arriba + altoGrafica * porcion
              const valor = maximo - rango * porcion
              return <g key={porcion}><line x1={margen.izquierda} x2={ancho - margen.derecha} y1={y} y2={y} stroke="#e3ece7" strokeWidth="1" /><text x={margen.izquierda - 8} y={y + 4} textAnchor="end" fontSize="11" fill="#789087">{formatearNumero(valor, metrica.decimales)}</text></g>
            })}

            {puntos.length > 1 && <>
              <polygon points={puntos[0].x + ',' + base + ' ' + linea + ' ' + puntos.at(-1).x + ',' + base}
                fill={metrica.color} fillOpacity="0.17" />
              <polyline points={linea} fill="none" stroke={metrica.color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </>}

            {puntos.map((punto, indice) => (
              <g key={`${punto.tiempo}-${indice}`}>
                <circle cx={punto.x} cy={punto.y} r="5" fill="white" stroke={metrica.color} strokeWidth="3"><title>{`${fechaCorta.format(punto.tiempo)}: ${formatearNumero(punto.valor, metrica.decimales)} ${metrica.unidad}`}</title></circle>
                {indicesFecha.has(indice) && <text x={punto.x} y={alto - 18} textAnchor="middle" fontSize="11" fill="#61776f">{fechaCorta.format(punto.tiempo)}</text>}
              </g>
            ))}
          </svg>
        </div>
      )}

      {serie.length > maxPuntos && <p className="mt-2 text-xs text-[#52716a]">Gráfica resumida de {serie.length} registros. La tabla conserva todas las fechas.</p>}
      {datos.length > 0 && <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500"><span className="font-bold" style={{ color: metrica.color }}>{metrica.label}</span><span>Último registro: <strong className="text-[#173f34]">{formatearNumero(datos.at(-1).valor, metrica.decimales)} {metrica.unidad}</strong></span></div>}

    </div>
  )
}

export default GraficaEvolucionMediciones
