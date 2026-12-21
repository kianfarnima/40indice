// Builds compact index files for the ARA data pack in public/ara-data.
// Usage: node scripts/ara_build.mjs
import fs from 'node:fs'
import path from 'node:path'

const base = path.resolve('public/ara-data')
const outDir = path.resolve('src/data')
fs.mkdirSync(outDir, { recursive: true })

const read = (rel) => JSON.parse(fs.readFileSync(path.join(base, rel), 'utf8'))
const write = (name, data) => {
  fs.writeFileSync(path.join(outDir, name), JSON.stringify(data))
  console.log(name, (fs.statSync(path.join(outDir, name)).size / 1024).toFixed(0) + ' KB')
}

const normalize = (text = '') =>
  String(text)
    .trim()
    .replace(/^محله[ٔ\s‌]+/u, '')
    .replace(/[\s‌ـً-ٰٟ]/gu, '')
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/آ/g, 'ا')
    .replace(/ۀ/g, 'ه')
    .replace(/ئ/g, 'ی')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))

const layers = read('official/tehran/neighborhood_layers_v1.json')
const geojson = read('geography/tehran/محلات رسمی شهرداری تهران (۳۹۱ محله).geojson')
const reference = read('official/reference/reference_distribution_tehran.json')

const ids = new Set(Object.keys(layers.layers.lighting.byId))
const pick = (obj, keys) => {
  const out = {}
  for (const key of keys) if (obj && obj[key] !== undefined && obj[key] !== null) out[key] = obj[key]
  return out
}

// Population 1395 from the official CSV.
const population = {}
const popCsv = fs.readFileSync(path.join(base, 'official/tehran/pop_neighborhood_1395.csv'), 'utf8')
for (const line of popCsv.replace(/^\ufeff/, '').split(/\r?\n/).slice(1)) {
  if (!line.trim()) continue
  const cells = line.split(',')
  if (cells[0] !== 'POP') continue
  const id = cells[1]
  const value = Number(cells[6])
  if (id && Number.isFinite(value)) population[id] = value
}

const geometry = {}
for (const feature of geojson.features) {
  const p = feature.properties
  const id = 'tehran:m' + p.within_municipal_code
  if (!ids.has(id)) continue
  geometry[id] = pick(p, [
    'name_fa',
    'mantaqe',
    'mantaqe_name_fa',
    'area_km2',
    'perimeter_km',
    'centroid_lon',
    'centroid_lat',
    'confidence',
    'boundary_source',
    'match_tier',
    'boundary_iou',
  ])
}

const aliases = {}
const addAlias = (name, id) => {
  if (!name || !id || !ids.has(id)) return
  const key = normalize(name)
  if (key && !aliases[key]) aliases[key] = id
}
for (const feature of geojson.features) {
  const p = feature.properties
  const id = 'tehran:m' + p.within_municipal_code
  addAlias(p.name_fa, id)
  addAlias(p.within_municipal_mahalleh, id)
}
for (const layer of ['housing', 'education', 'employment']) {
  for (const [id, row] of Object.entries(layers.layers[layer].byId)) {
    for (const name of row.sourceNames ?? []) addAlias(name, id)
  }
}
const matchCsv = fs.readFileSync(path.join(base, 'official/tehran/match_report.csv'), 'utf8')
for (const line of matchCsv.replace(/^\ufeff/, '').trim().split(/\r?\n/).slice(1)) {
  const cells = line.split(',')
  addAlias(cells[0], cells[3])
  if (cells[4]) addAlias(cells[4].split(' _ ')[0], cells[3])
}

const neighborhoods = {}
for (const id of ids) {
  const light = layers.layers.lighting.byId[id] ?? {}
  const housing = layers.layers.housing.byId[id] ?? {}
  const employment = layers.layers.employment.byId[id] ?? {}
  const education = layers.layers.education.byId[id] ?? {}
  const geo = geometry[id] ?? {}
  const names = [...(housing.sourceNames ?? []), ...(education.sourceNames ?? []), ...(employment.sourceNames ?? [])]
  neighborhoods[id] = {
    id,
    name: geo.name_fa ?? names[0] ?? id,
    aliases: [...new Set(names)],
    region: geo.mantaqe ?? null,
    areaKm2: geo.area_km2 ?? null,
    perimeterKm: geo.perimeter_km ?? null,
    centroid: geo.centroid_lon != null && geo.centroid_lat != null ? [geo.centroid_lon, geo.centroid_lat] : null,
    population1395: population[id] ?? housing.population1395 ?? null,
    lighting: {
      ...pick(light, ['street_light_index', 'score_0_100', 'lighting_class', 'dark_pocket_share_pct', 'quality_grade', 'index_change_2023_2025_points']),
    },
    housing: {
      ...pick(housing, [
        'households',
        'pirResidents',
        'pirAvgTehranHH',
        'rentShareResidentsPct',
        'compositeIndex',
        'rentLevel',
        'priceM2MToman',
        'quality',
        'rankInCity',
        'level',
      ]),
    },
    employment: {
      ...pick(employment, [
        'sustainableRatePct',
        'unemploymentPct',
        'employmentRatioPct',
        'participationPct',
        'compositeIndex',
        'band',
        'quality',
        'rankInCity',
        'level',
      ]),
    },
    education: {
      ...pick(education, ['universitySharePct', 'internetUsePct', 'literacy60plusPct', 'band', 'quality', 'rankInCity', 'level']),
    },
  }
}

const referenceIndicators = {}
for (const [code, item] of Object.entries(reference.indicators)) {
  referenceIndicators[code] = {
    unit: item.unit ?? '',
    lowerIsBetter: Boolean(item.lowerIsBetter),
    observedAt: item.observedAt ?? '',
    values: item.values ?? [],
  }
}

const layerMeta = {}
for (const key of ['lighting', 'housing', 'employment', 'education']) {
  const layer = layers.layers[key]
  layerMeta[key] = {
    title: layer.title ?? '',
    source: layer.source ?? '',
    observedAt: layer.observedAt ?? '',
    cadence: layer.cadence ?? '',
    limits: layer.limits ?? [],
    definition: layer.definition ?? '',
  }
}

const catalog = read('catalogs/data_gov_direct_priority_indicator_map.json')
const rowGeo = read('catalogs/data_gov_row_level_geo.json')
const coreRegistry = read('registries/core_40.json')

write('ara-tehran.json', {
  version: reference.version,
  city: 'تهران',
  builtAt: reference.builtAt,
  counts: { neighborhoods: ids.size, aliases: Object.keys(aliases).length, referenceIndicators: Object.keys(referenceIndicators).length },
  neighborhoods,
  aliases,
  reference: referenceIndicators,
  layerMeta,
  catalog: {
    mapFiles: catalog.meta?.num_files ?? 0,
    mapGenerated: catalog.meta?.generated ?? '',
    rowGeoFiles: Object.keys(rowGeo.files ?? {}).length,
    rowGeoGenerated: rowGeo.meta?.generated ?? '',
    priority: catalog.summary ?? {},
    readme: '/ara-data/README.md',
  },
})

write('ara-core40.json', {
  headers: coreRegistry.headers,
  records: coreRegistry.records,
})
