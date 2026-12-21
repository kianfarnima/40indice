import { Network, MapPin, Route } from 'lucide-react'
import { number, type Area } from '../lib/indicators'
import type { NetworkAnalysis } from '../lib/nexus/network'

function Cell({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="nexus-cell">
      <span>{label}</span>
      <strong>{value}</strong>
      {unit && <small>{unit}</small>}
    </div>
  )
}

export function NetworkPanel({ area, analysis }: { area: Area; analysis: NetworkAnalysis }) {
  const { geography: geo } = area
  const pct = (value: number | null) => (value !== null ? `${number(value * 100, 0)}٪` : '—')
  const meters = (value: number | null) => (value !== null ? number(value, 0) : '—')
  return (
    <div className="subsection">
      <h3><Network size={18} /> تحلیل شبکه و GIS — {area.name}</h3>
      {geo && (
        <p>
          نقطهٔ نماینده: <bdi dir="ltr">{geo.point.map((v) => v.toFixed(5)).join(', ')}</bdi> · منبع: {geo.source} · جمعیت:{' '}
          {geo.population !== null ? number(geo.population) : '—'}
        </p>
      )}
      <div className="nexus-grid">
        <Cell label="مساحت" value={analysis.areaKm2 !== null ? number(analysis.areaKm2, 3) : '—'} unit="کیلومتر مربع" />
        <Cell label="محیط" value={analysis.perimeterKm !== null ? number(analysis.perimeterKm, 2) : '—'} unit="کیلومتر" />
        <Cell label="فشردگی" value={analysis.compactness !== null ? number(analysis.compactness, 2) : '—'} unit="۰ تا ۱" />
        <Cell label="خدمات ثبت‌شده" value={number(analysis.serviceCount, 0)} unit="عارضه" />
        <Cell label="تراکم خدمات" value={analysis.serviceDensity !== null ? number(analysis.serviceDensity, 1) : '—'} unit="در کیلومتر مربع" />
        <Cell label="تنوع کاربری" value={`${number(analysis.serviceCategories, 0)} از ${number(24, 0)}`} unit={`پوشش ${pct(analysis.categoryCoverage)}`} />
        <Cell label="نزدیک‌ترین خدمت به مرکز" value={meters(analysis.nearestServiceM)} unit="متر" />
        <Cell label="میانهٔ فاصلهٔ خدمات" value={meters(analysis.medianServiceM)} unit="متر" />
        <Cell label="طول شبکهٔ قابل پیاده‌روی" value={analysis.walkNetworkKm !== null ? number(analysis.walkNetworkKm, 2) : '—'} unit="کیلومتر" />
        <Cell label="همسایه‌های بررسی‌شده" value={number(analysis.neighborCount, 0)} unit="محدوده" />
        <Cell label="نزدیک‌ترین همسایه" value={meters(analysis.nearestNeighborM)} unit="متر" />
        <Cell label="یال‌های شبکه" value={number(analysis.graphEdges, 0)} unit={`میانگین درجه ${number(analysis.meanDegree, 1)}`} />
        <Cell label="مؤلفه‌های متصل" value={number(analysis.graphComponents, 0)} unit={`اتصال ${pct(analysis.largestComponentRatio)}`} />
        <Cell label="امتیاز شبکهٔ مکانی" value={analysis.networkScore !== null ? number(analysis.networkScore, 0) : '—'} unit="از ۱۰۰ · موقت" />
      </div>
      <ul className="nexus-list">
        {analysis.notes.map((note, index) => (
          <li key={index}><MapPin size={15} /> {note}</li>
        ))}
      </ul>
      <p style={{ fontSize: 12, color: '#8a98a8' }}>
        <Route size={14} /> گراف از فاصلهٔ مستقیم بین نقاط ساخته می‌شود. شبکهٔ معبر واقعی و ظرفیت آن در دسترس نیست.
      </p>
    </div>
  )
}