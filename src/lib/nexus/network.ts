import { categories } from '../indicators'
import type { Area, Point } from '../indicators'

const EARTH_RADIUS_M = 6371008.8

export interface NeighborPoint {
  id: number
  name: string
  point: Point
}

export interface NetworkAnalysis {
  areaKm2: number | null
  perimeterKm: number | null
  compactness: number | null
  serviceCount: number
  serviceCategories: number
  categoryCoverage: number
  serviceDensity: number | null
  nearestServiceM: number | null
  medianServiceM: number | null
  neighborCount: number
  nearestNeighborM: number | null
  graphEdges: number
  graphComponents: number
  largestComponentRatio: number
  meanDegree: number
  walkNetworkKm: number | null
  networkScore: number | null
  notes: string[]
}

const toRad = (x: number) => (x * Math.PI) / 180

export function haversineM(a: Point, b: Point): number {
  const lon1 = toRad(a[0])
  const lat1 = toRad(a[1])
  const lon2 = toRad(b[0])
  const lat2 = toRad(b[1])
  const dlat = lat2 - lat1
  const dlon = lon2 - lon1
  const h = Math.sin(dlat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dlon / 2) ** 2
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)))
}

function ringAreaM2(ring: Point[]): number {
  if (ring.length < 3) return 0
  const lat0 = (ring.reduce((sum, p) => sum + p[1], 0) / ring.length) * (Math.PI / 180)
  const kx = EARTH_RADIUS_M * Math.cos(lat0) * (Math.PI / 180)
  const ky = EARTH_RADIUS_M * (Math.PI / 180)
  let sum = 0
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i]
    const [x2, y2] = ring[(i + 1) % ring.length]
    sum += x1 * kx * (y2 * ky) - x2 * kx * (y1 * ky)
  }
  return Math.abs(sum) / 2
}

function ringPerimeterM(ring: Point[]): number {
  if (ring.length < 2) return 0
  let sum = 0
  for (let i = 0; i < ring.length; i++) {
    sum += haversineM(ring[i], ring[(i + 1) % ring.length])
  }
  return sum
}

function polygonMetrics(outline: Point[][], holes?: Point[][][]) {
  if (!outline.length) return null
  let areaM2 = 0
  let perimeterM = 0
  outline.forEach((ring, index) => {
    areaM2 += ringAreaM2(ring)
    perimeterM += ringPerimeterM(ring)
    for (const hole of holes?.[index] ?? []) {
      areaM2 -= ringAreaM2(hole)
      perimeterM += ringPerimeterM(hole)
    }
  })
  return { areaM2, perimeterM }
}

function median(values: number[]): number | null {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

function findRoot(parent: number[], x: number): number {
  while (parent[x] !== x) {
    parent[x] = parent[parent[x]]
    x = parent[x]
  }
  return x
}

function emptyAnalysis(notes: string[]): NetworkAnalysis {
  return {
    areaKm2: null,
    perimeterKm: null,
    compactness: null,
    serviceCount: 0,
    serviceCategories: 0,
    categoryCoverage: 0,
    serviceDensity: null,
    nearestServiceM: null,
    medianServiceM: null,
    neighborCount: 0,
    nearestNeighborM: null,
    graphEdges: 0,
    graphComponents: 0,
    largestComponentRatio: 0,
    meanDegree: 0,
    walkNetworkKm: null,
    networkScore: null,
    notes,
  }
}

export function analyzeNetwork(area: Area, neighbors: NeighborPoint[] = []): NetworkAnalysis {
  const geo = area.geography
  if (!geo) return emptyAnalysis(['مختصات مکانی برای این محدوده موجود نیست.'])
  const notes: string[] = ['شاخص شبکهٔ مکانی موقت (PROVISIONAL) است.']

  const poly = polygonMetrics(geo.outline, geo.holes)
  let areaKm2: number | null = poly ? poly.areaM2 / 1e6 : null
  const perimeterKm: number | null = poly ? poly.perimeterM / 1000 : null
  if (!poly && area.id) {
    areaKm2 = Math.PI * 0.6 * 0.6
    notes.push('مرز ثبت‌شده نیست؛ مساحت از شعاع تحلیلی ۶۰۰ متر برآورد شده است.')
  }
  const compactness =
    poly && poly.perimeterM > 0 ? Math.max(0, Math.min(1, (4 * Math.PI * poly.areaM2) / poly.perimeterM ** 2)) : null

  const places = geo.places
  const serviceCount = places.length
  const distinctCategories = new Set(places.map((place) => place[0]))
  const totalCategories = Object.keys(categories).length
  const categoryCoverage = totalCategories ? distinctCategories.size / totalCategories : 0
  const serviceDensity = areaKm2 && areaKm2 > 0 ? serviceCount / areaKm2 : null

  const distances = places.map((place) => haversineM(geo.point, [place[2], place[3]]))
  const nearestServiceM = distances.length ? Math.min(...distances) : null
  const medianServiceM = median(distances)

  const list = neighbors.filter((n) => n.id !== area.id)
  const neighborCount = list.length
  let nearestNeighborM: number | null = null
  let graphEdges = 0
  let graphComponents = 0
  let largestComponentRatio = 0
  let meanDegree = 0
  if (neighborCount) {
    nearestNeighborM = Math.min(...list.map((n) => haversineM(geo.point, n.point)))
    const nodes = [{ id: area.id || -1, point: geo.point }, ...list.map((n) => ({ id: n.id, point: n.point }))]
    const k = Math.min(3, Math.max(0, nodes.length - 1))
    const edges = new Set<string>()
    nodes.forEach((node, i) => {
      const closest = nodes
        .map((other, j) => ({ j, d: i === j ? Infinity : haversineM(node.point, other.point) }))
        .sort((a, b) => a.d - b.d)
        .slice(0, k)
      for (const { j } of closest) {
        edges.add(i < j ? `${i}-${j}` : `${j}-${i}`)
      }
    })
    graphEdges = edges.size
    const parent = nodes.map((_, i) => i)
    for (const edge of edges) {
      const [a, b] = edge.split('-').map(Number)
      const ra = findRoot(parent, a)
      const rb = findRoot(parent, b)
      if (ra !== rb) parent[ra] = rb
    }
    const components = new Map<number, number>()
    nodes.forEach((_, i) => {
      const root = findRoot(parent, i)
      components.set(root, (components.get(root) ?? 0) + 1)
    })
    graphComponents = components.size
    largestComponentRatio = Math.max(...components.values()) / nodes.length
    meanDegree = nodes.length > 1 ? (2 * graphEdges) / nodes.length : 0
  }

  const walkNetworkKm = geo.metrics.P2 ? geo.metrics.P2[1] / 1000 : null

  const parts: number[] = [categoryCoverage]
  if (serviceDensity !== null) parts.push(Math.min(1, serviceDensity / 5))
  if (compactness !== null) parts.push(compactness)
  if (neighborCount) parts.push(largestComponentRatio)
  const networkScore = parts.length >= 2 ? (parts.reduce((a, b) => a + b, 0) / parts.length) * 100 : null

  if (neighborCount) {
    notes.push('گراف همسایگی از نزدیک‌ترین سه همسایهٔ هر گره ساخته شده است؛ مرز مشترک واقعی بررسی نشده است.')
  }
  if (!places.length) {
    notes.push('عارضهٔ خدماتی ثبت‌شده‌ای برای این محدوده وجود ندارد؛ عدد صفر به معنی نبود خدمت نیست.')
  }

  return {
    areaKm2,
    perimeterKm,
    compactness,
    serviceCount,
    serviceCategories: distinctCategories.size,
    categoryCoverage,
    serviceDensity,
    nearestServiceM,
    medianServiceM,
    neighborCount,
    nearestNeighborM,
    graphEdges,
    graphComponents,
    largestComponentRatio,
    meanDegree,
    walkNetworkKm,
    networkScore,
    notes,
  }
}