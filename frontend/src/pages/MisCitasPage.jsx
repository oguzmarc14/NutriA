import { Link } from 'react-router-dom'
import { useState } from 'react'
import { Bell, CalendarCheck2, CalendarClock, CalendarDays, CalendarPlus, CheckCircle2, Clock3, RefreshCw, XCircle } from 'lucide-react'
import useMisCitas from '../hooks/useMisCitas'
import client from '../api/client'
import ModalCancelarCitaPaciente from '../components/citas/ModalCancelarCitaPaciente'
import { citaCancelable, estadoCitaPaciente, fechaCitaEnZona, formatearCitaPaciente, tipoCitaPaciente } from '../utils/fechasMisCitas'
import { conGoogleCalendar, descargarCita } from '../utils/exportarCita'
import CalendarioMisCitas from '../components/citas/CalendarioMisCitas'
import { fechaActualDispositivo } from '../utils/vistasAgenda'
import './misCitas.css'

function AccionesCita({ cita, onConfirmar, onCancelar, confirmando }) {
  const puedeConfirmar = cita.estado === 'programada' && new Date(cita.inicio) > new Date()
  const puedeCancelar = citaCancelable(cita)
  if (!puedeConfirmar && !puedeCancelar) return null

  return (
    <div className="nutria-acciones mt-4">
      {puedeConfirmar && (
        <button type="button" disabled={Boolean(confirmando)} onClick={() => onConfirmar(cita)}
          className="nutria-mis-citas-accion rounded-xl border text-xs font-extrabold disabled:opacity-60">
          <CalendarCheck2 size={16} aria-hidden="true"/>
          {confirmando === cita._id ? 'Confirmando…' : 'Confirmar cita'}
        </button>
      )}
      {puedeCancelar && (
        <button type="button" onClick={() => onCancelar(cita)}
          className="nutria-mis-citas-cancelar rounded-xl border text-xs font-extrabold">
          <XCircle size={16} aria-hidden="true"/>
          Cancelar cita
        </button>
      )}
    </div>
  )
}

function TarjetaCita({cita,zonaHoraria,onSolicitarCancelacion,onConfirmar,confirmando}){
  const estado=estadoCitaPaciente(cita.estado)
  const minutos = (new Date(cita.fin) - new Date(cita.inicio)) / 60000
  return <article className="nutria-mis-citas-tarjeta min-w-0 rounded-2xl border p-4">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <h3 className="text-sm font-extrabold">{tipoCitaPaciente(cita.tipo)}</h3>
      <span className={'nutria-mis-citas-status rounded-full px-2.5 py-1 text-[11px] font-bold '+(cita.estado==='confirmada'?'nutria-mis-citas-confirmada':'')}>
        {estado}
      </span>
    </div>
    <p className="mt-2 flex items-start gap-2 break-words text-sm capitalize leading-relaxed">
      <CalendarDays className="mt-0.5 shrink-0" size={17}/>
      {formatearCitaPaciente(cita.inicio,zonaHoraria)}
    </p>
    {Number.isFinite(minutos) && minutos > 0 && <p className="mt-1 text-xs opacity-75">Duración: {minutos} min</p>}
    <AccionesCita cita={cita} onConfirmar={onConfirmar} onCancelar={onSolicitarCancelacion} confirmando={confirmando}/>
    {citaCancelable(cita) && <details className="mt-4 border-t border-current/10 pt-3">
      <summary className="flex min-h-10 cursor-pointer items-center gap-2 text-xs font-extrabold">
        <CalendarPlus size={16} aria-hidden="true"/> Agregar al calendario
      </summary>
      <div className="flex flex-wrap gap-2">
        <a href={conGoogleCalendar(cita)} target="_blank" rel="noreferrer"
          className="nutria-mis-citas-accion inline-flex items-center rounded-xl border text-xs font-extrabold">Google Calendar</a>
        <button type="button" onClick={() => descargarCita(cita)}
          className="nutria-mis-citas-accion rounded-xl border text-xs font-extrabold">Descargar evento .ics</button>
      </div>
    </details>}
  </article>
}

export default function MisCitasPage(){
  const {datos,cargando,error,actualizar}=useMisCitas()
  const [fechaCalendario, setFechaCalendario] = useState(null)
  const [aCancelar,setACancelar]=useState(null)
  const [guardando,setGuardando]=useState(false)
  const [errorCancelacion,setErrorCancelacion]=useState('')
  const [confirmacion,setConfirmacion]=useState('')
  const [confirmando, setConfirmando] = useState('')
  const [errorConfirmacion, setErrorConfirmacion] = useState('')

  async function confirmarCita(cita) {
    if (confirmando) return
    setConfirmando(cita._id)
    setConfirmacion('')
    setErrorConfirmacion('')
    try {
      await client.patch('/mi-perfil/citas/' + encodeURIComponent(cita._id) + '/confirmar')
      setConfirmacion('Tu cita quedó confirmada.')
      await actualizar()
    } catch (error) {
      setErrorConfirmacion(error.response?.data?.message || 'No fue posible confirmar la cita.')
      if (error.response?.status === 409) await actualizar()
    } finally {
      setConfirmando('')
    }
  }

  function cerrarModal(){if(!guardando){setACancelar(null);setErrorCancelacion('')}}
  function solicitarCancelacion(cita){setErrorCancelacion('');setConfirmacion('');setACancelar(cita)}
  async function confirmarCancelacion(){
    if(!aCancelar || guardando)return
    setGuardando(true);setErrorCancelacion('')
    try{
      const {data}=await client.patch('/mi-perfil/citas/'+encodeURIComponent(aCancelar._id)+'/cancelar')
      setACancelar(null)
      setConfirmacion(data.message || 'Tu cita fue cancelada.')
      await actualizar()
    }catch(err){
      setErrorCancelacion(err.response?.data?.message || 'No fue posible cancelar esta cita. Inténtalo nuevamente.')
    }finally{setGuardando(false)}
  }
  const citas=datos?.citas||[]
  const zona=datos?.zonaHoraria || 'America/Mexico_City'
  const hoy = datos?.hoy || fechaActualDispositivo()
  const proxima=datos?.proxima
  const fechaProxima = fechaCitaEnZona(proxima?.inicio, zona)
  const avisos=datos?.avisos||[]
  const futuras=citas.filter(c=>['programada','confirmada'].includes(c.estado) && new Date(c.inicio)>new Date())
    .sort((a,b)=>new Date(a.inicio)-new Date(b.inicio))
  const anteriores=citas.filter(c=>!futuras.some(f=>f._id===c._id))
    .sort((a,b)=>new Date(b.inicio)-new Date(a.inicio))

  return <main className="nutria-mis-citas mx-auto w-full min-w-0 max-w-4xl space-y-5 overflow-x-clip p-4 pb-28 sm:p-8">
    <header className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
      <div className="min-w-0">
        <p className="text-xs font-extrabold uppercase tracking-wide opacity-70">Mis consultas</p>
        <h1 className="mt-1 text-2xl font-black sm:text-3xl">Mis citas</h1>
        <p className="mt-2 text-sm opacity-75">Consulta tus citas con {datos?.profesional || 'tu nutriólogo'}.</p>
        {datos?.agendaPublicaId && <Link to={'/agenda/' + encodeURIComponent(datos.agendaPublicaId)}
          className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl border border-current/25 px-3 text-sm font-bold">
          <CalendarPlus size={17} aria-hidden="true" /> {datos.pagoEnLinea ? 'Reservar y pagar con tarjeta' : 'Solicitar cita y consultar opciones de pago'}
        </Link>}
      </div>
      <button type="button" onClick={actualizar} aria-label="Actualizar mis citas"
        className="nutria-mis-citas-accion inline-flex min-h-11 w-full max-w-48 items-center justify-center gap-2 justify-self-center rounded-xl border px-4 text-xs font-bold sm:w-auto sm:justify-self-end">
        <RefreshCw size={16}/>Actualizar
      </button>
    </header>

    {cargando && !datos && <p role="status" className="nutria-mis-citas-tarjeta rounded-xl border p-5 text-sm">Cargando tus citas…</p>}
    {error && <p role="alert" className="nutria-mis-citas-error rounded-xl border p-4 text-sm">{error}</p>}
    {errorConfirmacion && <p role="alert" className="nutria-mis-citas-error rounded-xl border p-4 text-sm">{errorConfirmacion}</p>}
    {confirmacion && <p role="status" className="nutria-mis-citas-exito rounded-xl border p-4 text-sm font-semibold">{confirmacion}</p>}
    <ModalCancelarCitaPaciente cita={aCancelar} zonaHoraria={zona}
      guardando={guardando} error={errorCancelacion}
      onCancelar={confirmarCancelacion} onCerrar={cerrarModal}/>

    {datos && <>
      {proxima ? <section className="nutria-mis-citas-destacada min-w-0 rounded-[24px] border p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-black">
            {proxima.estado==='confirmada'?<CalendarCheck2 size={23}/>:<CalendarClock size={23}/>}
            {proxima.estado==='confirmada'?'Mi próxima cita':'Cita pendiente de confirmar'}
          </h2>
          <span className="nutria-mis-citas-tag rounded-full px-3 py-1 text-xs font-extrabold">
            {estadoCitaPaciente(proxima.estado)}
          </span>
        </div>
        <p className="mt-4 break-words text-xl font-extrabold capitalize leading-snug">
          {formatearCitaPaciente(proxima.inicio,zona)}
        </p>
        <p className="mt-2 text-sm">{tipoCitaPaciente(proxima.tipo)}</p>
        <p className="mt-2 text-xs leading-5 opacity-75">
          {proxima.estado==='confirmada'?'Esta consulta está confirmada.':
            'Confirma que podrás asistir a esta consulta.'}
        </p>
        {fechaProxima && <a href="#mi-calendario-de-citas" onClick={() => setFechaCalendario(fechaProxima)}
          className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-bold underline underline-offset-4">
          <CalendarDays size={16} aria-hidden="true"/>Ver en el calendario
        </a>}
        <AccionesCita cita={proxima} onConfirmar={confirmarCita} onCancelar={solicitarCancelacion} confirmando={confirmando}/>
      </section> : <section className="nutria-mis-citas-tarjeta rounded-[24px] border p-5">
        <div className="flex items-center gap-2"><CalendarClock size={21}/><h2 className="text-lg font-extrabold">Sin próxima cita</h2></div>
        <p className="mt-2 text-sm opacity-75">Todavía no tienes una consulta futura registrada. Puedes comunicarte con tu nutriólogo para programar una.</p>
      </section>}
      {avisos.filter(a=>a.tipo==='seguimiento').map(aviso=><section key={aviso.id}
        role="status" className="nutria-mis-citas-aviso rounded-2xl border p-4">
        <h2 className="flex items-center gap-2 text-sm font-extrabold"><Bell size={18}/>{aviso.titulo}</h2>
        <p className="mt-2 text-sm leading-6">{aviso.detalle}</p>
        <p className="mt-2 text-xs opacity-75">Este aviso es un seguimiento sugerido, no una cita reservada ni el vencimiento de tu dieta.</p>
      </section>)}

      <CalendarioMisCitas citas={citas} fecha={fechaCalendario || hoy} hoy={hoy} zona={zona} onFecha={setFechaCalendario}
        renderCita={cita => <TarjetaCita key={cita._id} cita={cita} zonaHoraria={zona}
          onSolicitarCancelacion={solicitarCancelacion} onConfirmar={confirmarCita} confirmando={confirmando}/>}/>

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-extrabold"><Clock3 size={19}/>Próximas consultas</h2>
        {futuras.length ? futuras.map(c=><TarjetaCita key={c._id} cita={c} zonaHoraria={zona} onSolicitarCancelacion={solicitarCancelacion} onConfirmar={confirmarCita} confirmando={confirmando}/>) :
          <p className="text-sm opacity-70">No hay consultas próximas.</p>}
      </section>
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-extrabold"><CheckCircle2 size={19}/>Historial de citas</h2>
        {anteriores.length ? anteriores.map(c=><TarjetaCita key={c._id} cita={c} zonaHoraria={zona} onSolicitarCancelacion={solicitarCancelacion} onConfirmar={confirmarCita} confirmando={confirmando}/>) :
          <p className="text-sm opacity-70">Todavía no hay citas en tu historial.</p>}
      </section>
      <p className="text-xs opacity-65">Zona horaria del consultorio: {zona}. Solo se muestran las citas asociadas a tu cuenta.</p>
    </>}
  </main>
}
