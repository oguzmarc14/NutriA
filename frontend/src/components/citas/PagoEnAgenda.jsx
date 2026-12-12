import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/auth'
import client from '../../api/client'

const dinero = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' })

export default function PagoEnAgenda({ nutritionistId, horario }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [tarifa, setTarifa] = useState(null)
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [intento, setIntento] = useState(0)
  const [falloTarifa, setFalloTarifa] = useState(false)
  const lock = useRef(false)

  useEffect(() => {
    if (user?.role !== 'patient') return
    const controller = new AbortController()
    setTarifa(null)
    setFalloTarifa(false)
    client.get('/agenda-cobros/tarifa/' + encodeURIComponent(nutritionistId), { signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return
        if (Number.isSafeInteger(data?.montoCentavos) && data.montoCentavos > 0) setTarifa(data)
        else setFalloTarifa(true)
      })
      .catch(() => {
        if (!controller.signal.aborted) setFalloTarifa(true)
      })
    return () => controller.abort()
  }, [nutritionistId, user?.role, intento])

  async function reservar() {
    if (!tarifa || !horario || lock.current) return
    lock.current = true
    setOcupado(true)
    setError('')
    try {
      const { data } = await client.post('/agenda-cobros/reservar', {
        nutritionist: nutritionistId, inicio: horario.inicio, montoCentavos: tarifa.montoCentavos,
      })
      navigate('/pagar-cita#' + data.reserva)
    } catch (cause) {
      setError(cause.response?.data?.message || 'No se pudo apartar este horario.')
    } finally {
      lock.current = false
      setOcupado(false)
    }
  }

  if (!user) return <p className="mt-3 text-sm">Para reservar con tarjeta, <Link to="/login" className="font-bold underline">inicia sesión como paciente</Link> y vuelve a esta agenda.</p>
  if (user.role !== 'patient') return <p>Para pagar con tarjeta, inicia sesión como paciente.</p>
  if (falloTarifa) return <div className="nutria-agenda-error mt-4 rounded-xl border p-4">
    <p role="alert">No se pudo consultar la tarifa para pagar con tarjeta.</p>
    <button type="button" className="min-h-11 font-bold underline"
      onClick={() => setIntento(n => n + 1)}>Reintentar</button>
  </div>
  if (!tarifa) return <p role="status" className="mt-4">Consultando la tarifa…</p>
  return <div className="mt-4 space-y-2 rounded-xl border border-current/20 p-4">
    <p className="text-sm font-bold">{tarifa.tipo === 'primera' ? 'Primera visita' : 'Seguimiento'} · {dinero.format(tarifa.montoCentavos / 100)} MXN</p>
    <p className="text-xs">Apartaremos el horario durante 15 minutos mientras realizas el pago.</p>
    <button type="button" disabled={ocupado} className="nutria-agenda-primary min-h-11 rounded-xl px-4 text-sm font-bold"
      onClick={() => void reservar()}>{ocupado ? 'Apartando…' : 'Pagar y reservar'}</button>
    {error && <p role="alert" className="text-sm">{error}</p>}
  </div>
}
