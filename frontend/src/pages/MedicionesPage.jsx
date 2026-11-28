import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  Activity,
  ArrowLeft,
  Bone,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  History,
  Calculator,
  CircleGauge,
  Dumbbell,
  Info,
  Plus,
  Ruler,
  Save,
  Scale,
  Search,
  Sparkles,
  UserRound,
} from 'lucide-react'

import CardPacienteMediciones from '../components/mediciones/CardPacienteMediciones'
import CampoAntropometrico from '../components/mediciones/CampoAntropometrico'
import ModalMedicionGuardada from '../components/mediciones/ModalMedicionGuardada'
import HistorialMediciones from '../components/mediciones/HistorialMediciones'
import ModalDetalleMedicion from '../components/mediciones/ModalDetalleMedicion'
import ResumenProgresoMediciones from '../components/mediciones/ResumenProgresoMediciones'
import client from '../api/client'
import { usePacienteTrabajo } from '../context/pacienteTrabajo'

const nivelesActividad = [
  {
    nivel: 1,
    nombre: 'Sedentario',
    descripcion: 'Poco o ningún ejercicio',
  },
  {
    nivel: 2,
    nombre: 'Ligero',
    descripcion: '1-2 días por semana',
  },
  {
    nivel: 3,
    nombre: 'Moderado',
    descripcion: '3-5 días por semana',
  },
  {
    nivel: 4,
    nombre: 'Activo',
    descripcion: '6-7 días por semana',
  },
  {
    nivel: 5,
    nombre: 'Muy activo',
    descripcion: 'Ejercicio intenso frecuente',
  },
]

const estadoInicialAntropometricas = {
  grasaCorporal: '',
  grasaVisceral: '',
  masaMuscular: '',
  masaOsea: '',
  proteina: '',
}

const coloresPaciente = [
  {
    avatar: 'bg-[#d7f1e5] text-[#1f7a58]',
    borde: 'hover:border-[#4d816f]',
  },
  {
    avatar: 'bg-[#f7e3d5] text-[#9a684c]',
    borde: 'hover:border-[#c79572]',
  },
  {
    avatar: 'bg-[#e2e9f8] text-[#536da8]',
    borde: 'hover:border-[#8096c6]',
  },
  {
    avatar: 'bg-[#eeddf6] text-[#8c55a5]',
    borde: 'hover:border-[#a87ebb]',
  },
  {
    avatar: 'bg-[#e2f2d9] text-[#588b3f]',
    borde: 'hover:border-[#7fa465]',
  },
  {
    avatar: 'bg-[#f8dddd] text-[#b85959]',
    borde: 'hover:border-[#cf8585]',
  },
]

function MedicionesPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { cerrarTrabajo, iniciarTrabajo, pacienteTrabajo } =
    usePacienteTrabajo()
  const pacienteSolicitado = searchParams.get('paciente') || ''
  const [pacientes, setPacientes] = useState([])
  const pacienteId = pacienteSolicitado || pacienteTrabajo?.id || ''
  const [mediciones, setMediciones] = useState([])

  const [busqueda, setBusqueda] = useState('')

  const [edad, setEdad] = useState('')
  const [peso, setPeso] = useState('')
  const [estatura, setEstatura] = useState('')
  const [fechaRegistro, setFechaRegistro] = useState('')

  const [nivelActividadFisica, setNivelActividadFisica] =
    useState(3)

  const [antropometricas, setAntropometricas] = useState(
    estadoInicialAntropometricas,
  )

  const [loading, setLoading] = useState(true)
  const [cargandoHistorial, setCargandoHistorial] =
    useState(false)
  const [guardando, setGuardando] = useState(false)

  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [mostrarFormulario, setMostrarFormulario] = useState(false)
  const [mostrarHistorialEnFormulario, setMostrarHistorialEnFormulario] = useState(false)
  const [medicionSeleccionada, setMedicionSeleccionada] = useState(null)
  const [medicionEditandoId, setMedicionEditandoId] = useState('')
  const [confirmacionEditada, setConfirmacionEditada] = useState(false)

  /*
   * ----------------------------------------------------
   * CARGAR PACIENTES
   * ----------------------------------------------------
   */

  useEffect(() => {
    async function cargarPacientes() {
      try {
        setLoading(true)
        setError('')

        const { data } = await client.get('/pacientes')

        setPacientes(data.pacientes || [])
      } catch (err) {
        setError(
          err.response?.data?.message ||
            'No fue posible cargar los pacientes',
        )
      } finally {
        setLoading(false)
      }
    }

    cargarPacientes()
  }, [])

  useEffect(() => {
    if (!pacienteSolicitado || !pacientes.length) return

    const paciente = pacientes.find(
      (item) => item._id === pacienteSolicitado,
    )

    if (!paciente) return
    if (pacienteTrabajo?.id !== paciente._id) iniciarTrabajo(paciente)
    const params = new URLSearchParams(searchParams)
    params.delete('paciente')
    setSearchParams(params, { replace: true })
  }, [iniciarTrabajo, pacienteSolicitado, pacienteTrabajo?.id, pacientes, searchParams, setSearchParams])

  /*
   * ----------------------------------------------------
   * CARGAR HISTORIAL
   * ----------------------------------------------------
   */

  useEffect(() => {
    setMedicionSeleccionada(null)
    setMostrarFormulario(false)
    setMedicionEditandoId('')
    if (!pacienteId) {
      setMediciones([])
      setEdad('')
      setCargandoHistorial(false)
      return
    }

    let vigente = true
    setMediciones([])
    async function cargarHistorial() {
      try {
        setCargandoHistorial(true)
        setError('')
        setMensaje('')

        const { data } = await client.get(
          `/mediciones/${pacienteId}`,
        )

        if (!vigente) return
        setMediciones(data.mediciones || [])

        if (data.paciente?.birthDate) {
          setEdad(
            calcularEdad(
              data.paciente.birthDate,
            )?.toString() || '',
          )
        } else {
          setEdad('')
        }
      } catch (err) {
        if (!vigente) return
        setError(
          err.response?.data?.message ||
            'No fue posible cargar el historial de mediciones',
        )
      } finally {
        if (vigente) setCargandoHistorial(false)
      }
    }

    cargarHistorial()
    return () => { vigente = false }
  }, [pacienteId])

  /*
   * ----------------------------------------------------
   * DATOS CALCULADOS
   * ----------------------------------------------------
   */

  const pacienteSeleccionado = pacientes.find(
    (paciente) => paciente._id === pacienteId,
  )

  const pacientesFiltrados = useMemo(() => {
    const texto = busqueda
      .trim()
      .toLowerCase()

    if (!texto) {
      return pacientes
    }

    return pacientes.filter((paciente) =>
      paciente.name
        ?.toLowerCase()
        .includes(texto),
    )
  }, [busqueda, pacientes])

  const ultimaMedicionRegistrada = mediciones[0] || null
  const referenciaAnterior = medicionEditandoId
    ? mediciones.find(m => m._id !== medicionEditandoId) || null
    : ultimaMedicionRegistrada

  function abrirNuevaMedicion() {
    setMedicionEditandoId('')
    setPeso(referenciaAnterior?.peso != null ? String(referenciaAnterior.peso) : '')
    setEstatura(referenciaAnterior?.estatura != null ? String(referenciaAnterior.estatura) : '')
    setNivelActividadFisica(referenciaAnterior?.nivelActividadFisica || 3)
    setFechaRegistro('')
    setAntropometricas(estadoInicialAntropometricas)
    setMostrarHistorialEnFormulario(false)
    setMostrarFormulario(true)
  }

  const esPrimeraMedicion =
    mediciones.length === 0

  const nivelSeleccionado =
    nivelesActividad.find(
      ({ nivel }) =>
        nivel === nivelActividadFisica,
    ) || nivelesActividad[2]

  const imcPreview = useMemo(() => {
    const pesoNumero = Number(peso)
    const estaturaNumero =
      Number(estatura)

    if (
      !pesoNumero ||
      !estaturaNumero ||
      estaturaNumero <= 0
    ) {
      return null
    }

    return Number(
      (
        pesoNumero /
        estaturaNumero ** 2
      ).toFixed(2),
    )
  }, [peso, estatura])

  /*
   * ----------------------------------------------------
   * GUARDAR MEDICIÓN
   * ----------------------------------------------------
   */

  async function registrarMedicion(event) {
    event.preventDefault()

    if (!pacienteId) {
      setError('Selecciona un paciente')
      return
    }

    if (!edad) {
      setError('Ingresa la edad del paciente')
      return
    }

    try {
      const editando = Boolean(medicionEditandoId)

      setGuardando(true)
      setError('')
      setMensaje('')

      const ruta = editando
        ? `/mediciones/${pacienteId}/${medicionEditandoId}`
        : `/mediciones/${pacienteId}`

      const { data } = await client.request(
        {
          method: editando ? 'put' : 'post',
          url: ruta,
          data: {
            edad,
            nivelActividadFisica,
            peso,
            estatura,

            grasaCorporal:
              antropometricas.grasaCorporal,

            grasaVisceral:
              antropometricas.grasaVisceral,

            masaMuscular:
              antropometricas.masaMuscular,

            masaOsea:
              antropometricas.masaOsea,

            proteina:
              antropometricas.proteina,

            fecha: fechaRegistro
              ? `${fechaRegistro}T12:00:00.000Z`
              : undefined,
          },
        },
      )

      const medicionesActualizadas = (
        editando
          ? mediciones.map((medicion) =>
              medicion._id === medicionEditandoId ? data.medicion : medicion)
          : [data.medicion, ...mediciones]
      ).sort((a, b) => new Date(b.fecha || b.createdAt) - new Date(a.fecha || a.createdAt))

      setMediciones(medicionesActualizadas)

      /*
       * Actualizamos también la card del paciente
       * para que la última medición cambie sin
       * tener que recargar toda la página.
       */
      const ultimaMedicion = medicionesActualizadas[0]

      setPacientes((actuales) =>
        actuales.map((paciente) =>
          paciente._id === pacienteId
            ? {
                ...paciente,
                ultimaMedicion: {
                  peso: ultimaMedicion.peso,
                  estatura: ultimaMedicion.estatura,
                  imc: ultimaMedicion.imc,
                  fecha: ultimaMedicion.fecha,
                },
              }
            : paciente,
        ),
      )

      setPeso('')
      setEstatura('')
      setFechaRegistro('')
      setNivelActividadFisica(3)
      setMedicionEditandoId('')

      setAntropometricas(
        estadoInicialAntropometricas,
      )

      setMensaje(
        data.message ||
          (editando
            ? 'Medición actualizada correctamente'
            : 'Medición registrada correctamente'),
      )
      setConfirmacionEditada(editando)
      setMostrarFormulario(false)
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'No fue posible registrar la medición',
      )
    } finally {
      setGuardando(false)
    }
  }

  function editarMedicion(medicion) {
    const fecha = medicion.fecha || medicion.createdAt

    setMedicionEditandoId(medicion._id)
    setEdad(String(medicion.edad ?? ''))
    setPeso(String(medicion.peso ?? ''))
    setEstatura(String(medicion.estatura ?? ''))
    setFechaRegistro(fecha ? new Date(fecha).toISOString().slice(0, 10) : '')
    setNivelActividadFisica(medicion.nivelActividadFisica || 3)
    setAntropometricas({
      grasaCorporal: String(medicion.grasaCorporal ?? ''),
      grasaVisceral: String(medicion.grasaVisceral ?? ''),
      masaMuscular: String(medicion.masaMuscular ?? ''),
      masaOsea: String(medicion.masaOsea ?? ''),
      proteina: String(medicion.proteina ?? ''),
    })
    setError('')
    setMensaje('')
    setMedicionSeleccionada(null)
    setMostrarHistorialEnFormulario(false)
    setMostrarFormulario(true)

    requestAnimationFrame(() => {
      document.getElementById('formulario-medicion')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      })
    })
  }

  function cerrarFormularioMedicion() {
    const edadPaciente = calcularEdad(pacienteSeleccionado?.birthDate)

    setEdad(edadPaciente === null ? '' : String(edadPaciente))
    setPeso('')
    setEstatura('')
    setFechaRegistro('')
    setNivelActividadFisica(3)
    setAntropometricas(estadoInicialAntropometricas)
    setMedicionEditandoId('')
    setError('')
    setMostrarFormulario(false)
  }

  /*
   * ----------------------------------------------------
   * HELPERS
   * ----------------------------------------------------
   */

  function actualizarAntropometrica(
    campo,
    valor,
  ) {
    setAntropometricas((actuales) => ({
      ...actuales,
      [campo]: valor,
    }))
  }

  function calcularEdad(fechaNacimiento, fecha = null) {
    if (!fechaNacimiento) {
      return null
    }

    const nacimiento =
      new Date(fechaNacimiento)

    const hoy = fecha ? new Date(fecha + 'T12:00:00Z') : new Date()
    if (!Number.isFinite(+nacimiento) || !Number.isFinite(+hoy) || hoy < nacimiento) return null

    let edadCalculada =
      hoy.getUTCFullYear() -
      nacimiento.getUTCFullYear()

    const diferenciaMes =
      hoy.getUTCMonth() -
      nacimiento.getUTCMonth()

    if (
      diferenciaMes < 0 ||
      (diferenciaMes === 0 &&
        hoy.getUTCDate() <
          nacimiento.getUTCDate())
    ) {
      edadCalculada -= 1
    }

    return edadCalculada
  }

  function formatearFecha(fecha) {
    if (!fecha) {
      return 'Sin mediciones'
    }

    return new Intl.DateTimeFormat(
      'es-MX',
      {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      },
    ).format(new Date(fecha))
  }

  function clasificarIMC(imc) {
    if (imc < 18.5) {
      return 'Bajo peso'
    }

    if (imc < 25) {
      return 'Peso normal'
    }

    if (imc < 30) {
      return 'Sobrepeso'
    }

    return 'Obesidad'
  }

  function obtenerInicial(nombre) {
    return (
      nombre
        ?.trim()
        ?.charAt(0)
        ?.toUpperCase() || 'P'
    )
  }

  function obtenerSexo(sex) {
    if (sex === 'male') {
      return 'Masculino'
    }

    if (sex === 'female') {
      return 'Femenino'
    }

    if (sex === 'other') {
      return 'Otro'
    }

    return 'Sin especificar'
  }

  function seleccionarPaciente(paciente) {
    iniciarTrabajo(paciente)
    setError('')
    setMensaje('')
    setMostrarFormulario(false)
    setMedicionEditandoId('')
    setConfirmacionEditada(false)
  }

  function regresarPacientes() {
    cerrarTrabajo()
    if (pacienteSolicitado) {
      const params = new URLSearchParams(searchParams)
      params.delete('paciente')
      setSearchParams(params, { replace: true })
    }
    setMediciones([])

    setPeso('')
    setEstatura('')
    setFechaRegistro('')
    setEdad('')

    setNivelActividadFisica(3)

    setAntropometricas(
      estadoInicialAntropometricas,
    )

    setError('')
    setMensaje('')
    setMostrarFormulario(false)
    setMedicionSeleccionada(null)
    setMedicionEditandoId('')
    setConfirmacionEditada(false)
  }

  /*
   * ----------------------------------------------------
   * RENDER
   * ----------------------------------------------------
   */

  return (
    <section className="min-h-screen min-w-0 overflow-x-hidden bg-transparent px-4 py-7 sm:px-5 md:px-8 md:py-9">
      <div className="mx-auto min-w-0 max-w-[1480px]">
        {/* ============================================
            VISTA PRINCIPAL DE PACIENTES
        ============================================ */}

        {!pacienteId && (
          <>
            <div className="mb-7 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <p className="mb-2 text-sm font-bold uppercase tracking-[0.18em] text-[#4d816f]">
                  Mediciones
                </p>

                <h1 className="text-3xl font-black tracking-tight text-[#173f34] md:text-4xl">
                  Mediciones de pacientes
                </h1>

                <p className="mt-2 max-w-2xl text-slate-500">
                  Elige un paciente para registrar
                  una nueva medición o consultar su
                  historial.
                </p>
              </div>

              {/* BUSCADOR */}

              <div className="w-full lg:max-w-md">
                <div className="relative">
                  <Search
                    size={18}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-[#6e9484]"
                  />

                  <input
                    type="search"
                    value={busqueda}
                    onChange={(event) =>
                      setBusqueda(
                        event.target.value,
                      )
                    }
                    placeholder="Buscar paciente por nombre..."
                    className="w-full rounded-2xl border border-[#c9ddd3] bg-white/85 py-3 pl-11 pr-4 text-sm text-[#173f34] shadow-[0_8px_24px_rgba(36,107,85,0.06)] outline-none backdrop-blur transition focus:border-[#4d816f] focus:ring-4 focus:ring-[#cfe2d7]"
                  />
                </div>
              </div>
            </div>

            {error && (
              <div className="mb-5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                {error}
              </div>
            )}

            {loading ? (
              <div className="rounded-3xl border border-[#cfe0d6] bg-white/75 p-10 text-center shadow-sm">
                <p className="text-sm text-slate-500">
                  Cargando pacientes...
                </p>
              </div>
            ) : pacientesFiltrados.length ===
              0 ? (
              <div className="rounded-3xl border border-dashed border-[#bdd3c7] bg-white/55 p-12 text-center">
                <UserRound
                  size={34}
                  className="mx-auto mb-3 text-[#4d816f]"
                />

                <p className="font-extrabold text-[#173f34]">
                  No se encontraron pacientes
                </p>

                <p className="mt-1 text-sm text-slate-500">
                  Prueba con otro nombre.
                </p>
              </div>
            ) : (
              <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-2 xl:grid-cols-3">
                {pacientesFiltrados.map(
                  (paciente, index) => (
                    <CardPacienteMediciones
                      key={paciente._id}
                      paciente={paciente}
                      color={
                        coloresPaciente[
                          index %
                            coloresPaciente.length
                        ]
                      }
                      onClick={() => seleccionarPaciente(paciente)}
                      calcularEdad={
                        calcularEdad
                      }
                      obtenerInicial={
                        obtenerInicial
                      }
                      obtenerSexo={
                        obtenerSexo
                      }
                      formatearFecha={
                        formatearFecha
                      }
                    />
                  ),
                )}
              </div>
            )}
          </>
        )}

        {/* ============================================
            DETALLE DE MEDICIONES
        ============================================ */}

        {pacienteId && (
          <>
<div className="mb-8 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
              <div>
                <p className="mb-2 text-sm font-bold uppercase tracking-[0.16em] text-[#4d816f]">Mediciones</p>
                <h1 className="text-3xl font-extrabold tracking-tight text-[#173f34] md:text-4xl">{pacienteSeleccionado?.name || 'Seguimiento de mediciones'}</h1>
                <p className="mt-2 max-w-2xl text-slate-500">Consulta el historial de mediciones, visualiza el progreso y registra nuevas mediciones.</p>
              </div>
              <div className="flex flex-wrap gap-2">
              <button type="button" onClick={regresarPacientes}
                className="min-h-11 rounded-xl border border-[#c9ddd3] bg-white px-4 text-sm font-bold text-[#246b55] hover:bg-[#edf5ef]">
                Todos los pacientes
              </button>
              <button
                type="button"
                onClick={() => {
                  if (mostrarFormulario) {
                    cerrarFormularioMedicion()
                  } else {
                    abrirNuevaMedicion()
                  }
                }}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#246b55] px-5 py-3 text-sm font-bold text-white shadow-[0_8px_20px_rgba(36,107,85,0.2)] transition hover:bg-[#1d5947]"
              >
                <Plus size={18} />
                {mostrarFormulario
                  ? (medicionEditandoId ? 'Cancelar edición' : 'Cerrar formulario')
                  : 'Nueva medición'}
              </button>
              </div>
            </div>

            {error && (
              <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                {error}
              </div>
            )}

            {mensaje && (
              <ModalMedicionGuardada
                mensaje={mensaje}
                editada={confirmacionEditada}
                onCerrar={() => {
                  setMensaje('')
                  setConfirmacionEditada(false)
                }}
                onContinuar={() => navigate('/planes')}
              />
            )}

            {medicionSeleccionada && (
              <ModalDetalleMedicion medicion={medicionSeleccionada} onCerrar={() => setMedicionSeleccionada(null)} />
            )}

            {!cargandoHistorial && mediciones.length > 0 && !mostrarFormulario && (
              <ResumenProgresoMediciones
                key={pacienteId}
                mediciones={mediciones}
                onVerMedicion={setMedicionSeleccionada}
                onComparar={() => navigate(`/mediciones/comparar?paciente=${pacienteId}`)}
              />
            )}

            {mostrarFormulario && mediciones.length > 0 && <div className="mb-5 overflow-hidden rounded-2xl border border-[#cbded2] bg-white shadow-sm">
              <button type="button" aria-expanded={mostrarHistorialEnFormulario}
                onClick={() => setMostrarHistorialEnFormulario(v => !v)}
                className="flex w-full items-center justify-between gap-3 bg-gradient-to-r from-[#f3f9f5] to-white px-4 py-3 text-left hover:bg-[#edf6f0]">
                <span className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-[#e1f0e7] text-[#246b55]"><History size={18}/></span>
                  <span><strong className="block text-sm text-[#173f34]">Mediciones anteriores</strong><span className="text-xs text-[#648073]">{mediciones.length} registros · consulta y compara sin salir del formulario</span></span></span>
                {mostrarHistorialEnFormulario ? <ChevronUp size={18} className="text-[#246b55]"/> : <ChevronDown size={18} className="text-[#246b55]"/>}
              </button>
              {mostrarHistorialEnFormulario && <div className="border-t border-[#e1eae3] p-3 sm:p-4">
                <div className="max-h-80 space-y-2 overflow-y-auto">{mediciones.map(m => <div key={m._id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e0ece3] bg-[#f8fbf9] p-3">
                  <div><p className="text-xs font-bold text-[#173f34]">{new Date(m.fecha || m.createdAt).toLocaleDateString('es-MX')}</p>
                    <p className="text-xs text-[#52716a]">{m.peso} kg · {m.estatura} m · Actividad: nivel {m.nivelActividadFisica || '—'}</p></div>
                  <button type="button" onClick={() => setMedicionSeleccionada(m)} className="rounded-lg bg-[#e3f0e7] px-3 py-1.5 text-xs font-bold text-[#246b55]">Ver detalles</button>
                </div>)}</div>
              </div>}
            </div>}

            {/* FORMULARIO */}

            {mostrarFormulario && <form
              id="formulario-medicion"
              onSubmit={registrarMedicion}
              className="mb-6"
            >
              <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
                {/* COLUMNA IZQUIERDA */}

                <div className="min-w-0 space-y-6">
                  {/* INFORMACIÓN GENERAL */}

                  <article className="min-w-0 overflow-hidden rounded-3xl border border-[#cfe0d6] bg-gradient-to-br from-[#f4faf6] to-[#eaf4ed] p-5 shadow-[0_14px_40px_rgba(32,78,64,0.08)] md:p-6">
                    <div className="mb-6 flex items-start gap-3">
                      <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#d9ebdf] text-[#246b55]">
                        <UserRound size={21} />
                      </div>

                      <div>
                        <h2 className="text-xl font-extrabold text-[#173f34]">
                          Información general
                        </h2>

                        <p className="mt-1 text-sm text-slate-500">
                          Datos generales para el
                          seguimiento del paciente.
                        </p>
                      </div>
                    </div>

                    <div className="grid gap-5 md:grid-cols-2">
                      {/* EDAD */}

                      <label className="space-y-2">
                        <span className="text-sm font-semibold text-slate-700">
                          Edad{' '}
                          <span className="text-red-500">
                            *
                          </span>
                        </span>

                        <div className="relative">
                          <input
                            type="number"
                            min="0"
                            max="120"
                            value={edad}
                            onChange={(event) =>
                              setEdad(
                                event.target.value,
                              )
                            }
                            required
                            className="w-full rounded-xl border border-[#c9d9d1] bg-white/80 px-4 py-3 pr-16 outline-none transition focus:border-[#4d816f]"
                            placeholder="27"
                          />

                          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">
                            años
                          </span>
                        </div>
                      </label>

                      {/* TIPO */}

                      <div className="space-y-2">
                        <span className="text-sm font-semibold text-slate-700">
                          Tipo de medición
                        </span>

                        <div className="rounded-xl border border-white/70 bg-white/65 px-4 py-3 shadow-sm">
                          <p className="font-bold text-[#173f34]">
                            {medicionEditandoId
                              ? 'Editando medición'
                              : cargandoHistorial
                              ? 'Comprobando historial...'
                              : esPrimeraMedicion
                                ? 'Primera medición'
                                : 'Medición de seguimiento'}
                          </p>

                          {!cargandoHistorial && (
                            <p className="mt-1 text-xs text-slate-500">
                              {esPrimeraMedicion
                                ? 'El paciente aún no tiene mediciones registradas.'
                                : `El paciente tiene ${mediciones.length} mediciones previas.`}
                            </p>
                          )}
                        </div>
                      </div>

                      <label className="block min-w-0 max-w-full space-y-2 overflow-hidden md:col-span-2">
                        <span className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                          <CalendarDays size={16} />
                          Fecha de la medición
                          <span className="font-normal text-slate-400">(opcional)</span>
                        </span>
                        <input
                          type="date"
                          value={fechaRegistro}
                          onChange={(event) => setFechaRegistro(event.target.value)}
                          className="block min-w-0 max-w-full w-full rounded-xl border border-[#c9d9d1] bg-white/80 px-3 py-3 text-[#173f34] outline-none transition focus:border-[#4d816f] sm:px-4"
                        />
                        <span className="block text-xs text-slate-500">
                          Si no seleccionas una fecha, se registrará automáticamente con la fecha y hora actuales.
                        </span>
                      </label>
                    </div>

                    {/* ACTIVIDAD */}

                    <div className="mt-7">
                      <div className="mb-4 flex items-center gap-2">
                        <Activity
                          size={18}
                          className="text-[#246b55]"
                        />

                        <span className="text-sm font-semibold text-slate-700">
                          Nivel de actividad física{' '}
                          <span className="text-red-500">
                            *
                          </span>
                        </span>
                      </div>

                      <div className="grid grid-cols-5 gap-2">
                        {nivelesActividad.map(
                          ({ nivel }) => (
                            <button
                              key={nivel}
                              type="button"
                              onClick={() =>
                                setNivelActividadFisica(
                                  nivel,
                                )
                              }
                              className={`h-11 rounded-xl border transition ${
                                nivel <=
                                nivelActividadFisica
                                  ? 'border-[#5e9478] bg-[#72a98c]'
                                  : 'border-[#d7e1dc] bg-white/70 hover:bg-white'
                              }`}
                            />
                          ),
                        )}
                      </div>

                      <div className="mt-2 grid grid-cols-5 gap-2 text-center">
                        {nivelesActividad.map(
                          ({ nivel }) => (
                            <span
                              key={nivel}
                              className={`text-xs font-bold ${
                                nivel ===
                                nivelActividadFisica
                                  ? 'text-[#246b55]'
                                  : 'text-slate-400'
                              }`}
                            >
                              {nivel}
                            </span>
                          ),
                        )}
                      </div>

                      <div className="mt-5 rounded-xl border border-[#cfe0d6] bg-white/60 p-4">
                        <p className="font-bold text-[#246b55]">
                          Nivel {nivelSeleccionado.nivel} ·{' '}
                          {nivelSeleccionado.nombre}
                        </p>

                        <p className="mt-1 text-sm text-slate-600">
                          {
                            nivelSeleccionado.descripcion
                          }
                        </p>
                      </div>
                    </div>
                  </article>

                  {/* MEDIDAS CORPORALES */}

                  <article className="rounded-3xl border border-[#eadfc8] bg-gradient-to-br from-[#fffaf1] to-[#f7efdf] p-5 shadow-[0_14px_40px_rgba(94,76,48,0.07)] md:p-6">
                    <div className="mb-6 flex items-start gap-3">
                      <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#efe2c6] text-[#8a6840]">
                        <Ruler size={21} />
                      </div>

                      <div>
                        <h2 className="text-xl font-extrabold text-[#173f34]">
                          Medidas corporales
                        </h2>

                        <p className="mt-1 text-sm text-slate-500">
                          Registra peso y estatura. El
                          IMC se calcula automáticamente.
                        </p>
                      </div>
                    </div>

                    <div className="grid gap-5 md:grid-cols-2">
                      {!medicionEditandoId && referenciaAnterior && <div className="md:col-span-2 grid gap-2 sm:grid-cols-2">
                        <div className="rounded-xl border border-[#dfd3bd] bg-white/75 p-3"><p className="text-xs font-semibold text-[#8a6840]">Peso anterior</p><p className="text-lg font-extrabold text-[#173f34]">{referenciaAnterior.peso} <span className="text-xs font-medium">kg</span></p></div>
                        <div className="rounded-xl border border-[#dfd3bd] bg-white/75 p-3"><p className="text-xs font-semibold text-[#8a6840]">Última estatura</p><p className="text-lg font-extrabold text-[#173f34]">{referenciaAnterior.estatura} <span className="text-xs font-medium">m</span></p></div>
                        <p className="text-xs text-[#8a6840] sm:col-span-2">Valores precargados desde la última medición. Confirma el peso actual y verifica la estatura antes de guardar.</p>
                      </div>}
                      {/* PESO */}

                      <label className="space-y-2">
                        <span className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                          <Scale size={16} />
                          Peso *
                        </span>

                        <div className="relative">
                          <input
                            type="number"
                            step="0.1"
                            min="1"
                            value={peso}
                            onChange={(event) =>
                              setPeso(
                                event.target.value,
                              )
                            }
                            required
                            className="w-full rounded-xl border border-[#dfd3bd] bg-white/80 px-4 py-3 pr-12 outline-none transition focus:border-[#b48d5b]"
                            placeholder="70"
                          />

                          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">
                            kg
                          </span>
                        </div>
                      </label>

                      {/* ESTATURA */}

                      <label className="space-y-2">
                        <span className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                          <Ruler size={16} />
                          Estatura *
                        </span>

                        <div className="relative">
                          <input
                            type="number"
                            step="0.01"
                            min="0.3"
                            max="3"
                            value={estatura}
                            onChange={(event) =>
                              setEstatura(
                                event.target.value,
                              )
                            }
                            required
                            className="w-full rounded-xl border border-[#dfd3bd] bg-white/80 px-4 py-3 pr-10 outline-none transition focus:border-[#b48d5b]"
                            placeholder="1.75"
                          />

                          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">
                            m
                          </span>
                        </div>
                      </label>
                    </div>

                    {/* IMC */}

                    <div className="mt-5 rounded-xl border border-[#eadfc8] bg-white/65 p-4">
                      <div className="flex items-center gap-3">
                        <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#f4ead7] text-[#8a6840]">
                          <Calculator size={19} />
                        </div>

                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                            IMC estimado
                          </p>

                          {imcPreview ? (
                            <>
                              <p className="text-xl font-extrabold text-[#173f34]">
                                {imcPreview}
                              </p>

                              <p className="text-sm font-semibold text-[#9a7446]">
                                {
                                  (calcularEdad(pacienteSeleccionado?.birthDate, fechaRegistro) ?? -1) >= 18
                                    ? clasificarIMC(imcPreview)
                                    : 'Guarda la medición para consultar la referencia por edad en el historial.'
                                }
                              </p>
                            </>
                          ) : (
                            <p className="text-sm text-slate-500">
                              Ingresa peso y estatura.
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  </article>
                </div>

                {/* ANTROPOMÉTRICAS */}

                <article className="h-fit rounded-3xl border border-[#ead8ce] bg-gradient-to-br from-[#fff8f4] to-[#f6ebe5] p-5 shadow-[0_14px_40px_rgba(115,75,55,0.07)] md:p-6">
                  <div className="mb-6 flex items-start gap-3">
                    <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#f0ddd2] text-[#9a684c]">
                      <CircleGauge size={21} />
                    </div>

                    <div>
                      <h2 className="text-xl font-extrabold text-[#173f34]">
                        Medidas antropométricas
                      </h2>

                      <p className="mt-1 text-sm text-slate-500">
                        Información adicional del paciente.
                        Todos estos campos son opcionales.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-5">
                    <CampoAntropometrico
                      icon={Sparkles}
                      label="Grasa corporal"
                      unidad="%"
                      value={
                        antropometricas.grasaCorporal
                      }
                      onChange={(valor) =>
                        actualizarAntropometrica(
                          'grasaCorporal',
                          valor,
                        )
                      }
                    />

                    <CampoAntropometrico
                      icon={CircleGauge}
                      label="Grasa visceral"
                      unidad="nivel"
                      value={
                        antropometricas.grasaVisceral
                      }
                      onChange={(valor) =>
                        actualizarAntropometrica(
                          'grasaVisceral',
                          valor,
                        )
                      }
                    />

                    <CampoAntropometrico
                      icon={Dumbbell}
                      label="Masa muscular"
                      unidad="kg"
                      value={
                        antropometricas.masaMuscular
                      }
                      onChange={(valor) =>
                        actualizarAntropometrica(
                          'masaMuscular',
                          valor,
                        )
                      }
                    />

                    <CampoAntropometrico
                      icon={Bone}
                      label="Masa ósea"
                      unidad="kg"
                      value={
                        antropometricas.masaOsea
                      }
                      onChange={(valor) =>
                        actualizarAntropometrica(
                          'masaOsea',
                          valor,
                        )
                      }
                    />

                    <CampoAntropometrico
                      icon={Activity}
                      label="Proteína"
                      unidad="%"
                      value={
                        antropometricas.proteina
                      }
                      onChange={(valor) =>
                        actualizarAntropometrica(
                          'proteina',
                          valor,
                        )
                      }
                    />
                  </div>

                  <div className="mt-6 flex gap-3 rounded-xl border border-[#e4cfc2] bg-white/55 p-4">
                    <Info
                      size={19}
                      className="mt-0.5 shrink-0 text-[#9a684c]"
                    />

                    <p className="text-sm leading-6 text-slate-600">
                      Estas medidas son opcionales.
                      Regístralas cuando estén disponibles.
                    </p>
                  </div>
                </article>
              </div>

              {/* GUARDAR */}

              <div className="mt-6 flex justify-end">
                <button
                  type="submit"
                  disabled={guardando}
                  className="flex items-center gap-2 rounded-xl bg-[#246b55] px-6 py-3 text-sm font-bold text-white shadow-[0_8px_20px_rgba(36,107,85,0.2)] transition hover:bg-[#1d5947] disabled:opacity-60"
                >
                  <Save size={17} />

                  {guardando
                    ? 'Guardando...'
                    : medicionEditandoId
                      ? 'Guardar cambios'
                    : esPrimeraMedicion
                      ? 'Guardar primera medición'
                      : 'Guardar medición'}
                </button>
              </div>
            </form>}

            {/* HISTORIAL */}
            {!mostrarFormulario && (
              <HistorialMediciones
                mediciones={mediciones}
                cargando={cargandoHistorial}
                onVer={setMedicionSeleccionada}
                onEditar={editarMedicion}
                onRegistrar={abrirNuevaMedicion}
              />
            )}
          </>
        )}
      </div>
    </section>
  )
}

export default MedicionesPage
