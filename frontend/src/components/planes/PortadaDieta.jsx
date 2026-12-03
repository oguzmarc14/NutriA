import { useEffect, useRef, useState } from 'react'

export default function PortadaDieta({ imagen, onChange, onProcesando, disabled }) {
  const [error, setError] = useState('')
  const [procesando, setProcesando] = useState(false)
  const pendiente = useRef(null)

  useEffect(() => () => {
    if (pendiente.current) onProcesando(false)
    pendiente.current = null
  }, [onProcesando])

  async function cargar(event) {
    const archivo = event.target.files?.[0]
    event.target.value = ''
    if (!archivo || pendiente.current) return
    setError('')
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(archivo.type)) {
      setError('Selecciona una imagen JPG, PNG o WebP.')
      return
    }
    if (archivo.size > 10 * 1024 * 1024) {
      setError('La imagen debe pesar como máximo 10 MB.')
      return
    }
    const token = Symbol()
    pendiente.current = token
    setProcesando(true)
    onProcesando(true)
    try {
      const foto = await createImageBitmap(archivo)
      const lienzo = document.createElement('canvas')
      const escala = Math.min(1, 1280 / Math.max(foto.width, foto.height))
      lienzo.width = Math.max(1, Math.round(foto.width * escala))
      lienzo.height = Math.max(1, Math.round(foto.height * escala))
      try {
        const contexto = lienzo.getContext('2d')
        contexto.drawImage(foto, 0, 0, lienzo.width, lienzo.height)
      } finally {
        foto.close()
      }
      let portada = lienzo.toDataURL('image/webp', 0.82)
      if (portada.length > 280000) portada = lienzo.toDataURL('image/webp', 0.55)
      if (!portada.startsWith('data:image/webp;base64,') || portada.length > 280000) {
        throw new Error('No se pudo convertir la portada. Prueba con una imagen más pequeña.')
      }
      if (pendiente.current === token) onChange(portada)
    } catch (cause) {
      if (pendiente.current === token) setError(cause.message?.startsWith('No se pudo convertir')
        ? cause.message : 'No se pudo leer la imagen. Comprueba el archivo e inténtalo de nuevo.')
    } finally {
      if (pendiente.current === token) {
        pendiente.current = null
        setProcesando(false)
        onProcesando(false)
      }
    }
  }

  return <section className="mt-4 space-y-2 rounded-xl border border-[#d2e3d8] bg-white p-4">
    <h3 className="text-sm font-extrabold text-[#173f34]">Portada de la dieta</h3>
    {imagen && <VistaPortadaDieta imagen={imagen} />}
    <div className="flex flex-wrap items-center gap-3">
      <label className="grid gap-1 text-sm font-semibold text-[#246b55]">
        {procesando ? 'Convirtiendo imagen…' : imagen ? 'Cambiar portada' : 'Cargar portada'}
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={cargar} disabled={disabled || procesando}
          className="min-w-0 max-w-full text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-[#e6f2eb] file:p-2 file:font-semibold file:text-[#246b55]" />
      </label>
      {imagen && <button type="button" disabled={disabled || procesando} onClick={() => { onChange(''); setError('') }} className="min-h-11 text-sm font-bold text-[#246b55] underline">Quitar portada</button>}
    </div>
    <p className="text-xs text-[#52716a]">JPG, PNG o WebP hasta 10 MB. NutriA guarda la portada en WebP.</p>
    {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
  </section>
}

export function VistaPortadaDieta({ imagen }) {
  return imagen ? <img src={imagen} alt="Portada de la dieta" loading="lazy" decoding="async"
    className="my-3 max-h-[420px] w-full rounded-2xl bg-[#f1f7f2] object-contain" /> : null
}
