const { createHash } = require('node:crypto')
const { Types } = require('mongoose')
const Alimento = require('../models/Alimento')
const usda = require('../data/alimentos/usdaFrutasVerduras2026.json')
const imss = require('../data/alimentos/imssSemillas2024.json')

function lotesCatalogo() {
  return [usda, imss].flatMap(({ metadata, alimentos }) => alimentos.map(alimento => {
    const datos = { ...metadata, ...alimento }
    const nombreNormalizado = datos.nombre.trim().toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')
    const id = createHash('sha256').update('nutria:catalogo:' + nombreNormalizado).digest('hex').slice(0, 24)
    return new Alimento({ ...datos, nombreNormalizado, _id: new Types.ObjectId(id) })
  }))
}

async function cargarAmpliacionAlimentos() {
  const alimentos = lotesCatalogo()
  const existentes = await Alimento.distinct('nombreNormalizado', {
    nombreNormalizado: { $in: alimentos.map(item => item.nombreNormalizado) },
  })
  const registrados = new Set(existentes)
  const nuevos = alimentos.filter(item => !registrados.has(item.nombreNormalizado))
  if (!nuevos.length) return 0

  await Promise.all(nuevos.map(item => item.validate()))
  // IDs estables y setOnInsert permiten volver a intentar sin reemplazar entradas.
  const resultado = await Alimento.bulkWrite(nuevos.map(item => ({
    updateOne: { filter: { _id: item._id }, update: { $setOnInsert: item.toObject() }, upsert: true, timestamps: false },
  })), { ordered: false })
  return resultado.upsertedCount
}

module.exports = { cargarAmpliacionAlimentos, lotesCatalogo }
