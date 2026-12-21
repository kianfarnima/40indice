import { Database, Info, Layers } from 'lucide-react'
import { number, type Area, type Row } from '../lib/indicators'
import { ARA, araFor, araPercentile, type AraNeighborhood } from '../lib/ara'

function Cell({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="nexus-cell">
      <span>{label}</span>
      <strong>{value}</strong>
      {unit && <small>{unit}</small>}
    </div>
  )
}

const show = (value: number | null | undefined, precision = 1) =>
  value != null && Number.isFinite(value) ? number(value, precision) : '—'

function LayerBlock({ title, metaKey, children }: { title: string; metaKey: string; children: React.ReactNode }) {
  const meta = ARA.layerMeta[metaKey]
  return (
    <details className="ara-layer">
      <summary>
        <strong>{title}</strong>
        <small>{meta?.observedAt || '—'}</small>
      </summary>
      <div className="ara-layer-body">
        <div className="nexus-grid">{children}</div>
        {meta?.source && <p className="ara-source">{meta.source}</p>}
        {!!meta?.limits?.length && (
          <ul className="nexus-list">
            {meta.limits.map((limit, index) => (
              <li key={index}>{limit}</li>
            ))}
          </ul>
        )}
      </div>
    </details>
  )
}

function NeighborhoodDetails({ neighborhood, area }: { neighborhood: AraNeighborhood; area: Area }) {
  const atlasArea = area.geography?.area ?? null
  return (
    <>
      <div className="nx-section-head">
        <h3>
          <Database size={18} /> داده‌های رسمی آرا — {neighborhood.name}
        </h3>
        <span className="nx-chip">
          شناسهٔ آرا <b>{neighborhood.id}</b>
        </span>
      </div>
      <p className="nx-lead">
        {neighborhood.aliases.length ? `نام‌های مرتبط: ${neighborhood.aliases.join('، ')} · ` : ''}
        {neighborhood.region != null ? `منطقهٔ ${number(neighborhood.region, 0)} · ` : ''}
        {neighborhood.areaKm2 != null ? `مساحت هندسهٔ رسمی ${number(neighborhood.areaKm2, 3)} کیلومتر مربع` : ''}
        {neighborhood.perimeterKm != null ? ` · محیط ${number(neighborhood.perimeterKm, 2)} کیلومتر` : ''}
      </p>
      <div className="nexus-grid">
        <Cell label="جمعیت سرشماری ۱۳۹۵" value={show(neighborhood.population1395, 0)} unit="نفر (منبع رسمی)" />
        <Cell label="جمعیت برآوردی اطلس ۲۰۲۵" value={show(area.geography?.population, 0)} unit="نفر (WorldPop)" />
        <Cell label="مساحت هندسهٔ رسمی" value={show(neighborhood.areaKm2, 3)} unit="کیلومتر مربع" />
        <Cell label="مساحت محدودهٔ اطلس" value={show(atlasArea, 3)} unit="کیلومتر مربع" />
        <Cell label="نقطهٔ مرکزی هندسهٔ رسمی" value={neighborhood.centroid ? neighborhood.centroid.map((v) => v.toFixed(4)).join(', ') : '—'} unit="طول، عرض" />
      </div>

      <LayerBlock title="اشتغال پایدار ساکنان" metaKey="employment">
        <Cell label="سهم اشتغال پایدار" value={show(neighborhood.employment.sustainableRatePct)} unit="درصد · ورودی H3" />
        <Cell label="نرخ بیکاری" value={show(neighborhood.employment.unemploymentPct)} unit="درصد" />
        <Cell label="نسبت اشتغال" value={show(neighborhood.employment.employmentRatioPct)} unit="درصد" />
        <Cell label="شاخص ترکیبی" value={show(neighborhood.employment.compositeIndex)} unit={neighborhood.employment.band ?? ''} />
        <Cell label="رتبه در تهران" value={show(neighborhood.employment.rankInCity, 0)} unit="از ۳۹۱" />
        <Cell label="کیفیت داده" value={neighborhood.employment.quality || '—'} unit={neighborhood.employment.level ? `سطح ${neighborhood.employment.level}` : ''} />
      </LayerBlock>

      <LayerBlock title="استطاعت مسکن" metaKey="housing">
        <Cell label="سهم اجاره از درآمد" value={show(neighborhood.housing.rentShareResidentsPct)} unit="درصد · ورودی E4" />
        <Cell label="نسبت قیمت به درآمد" value={show(neighborhood.housing.pirResidents)} unit="سال" />
        <Cell label="شاخص ترکیبی استطاعت" value={show(neighborhood.housing.compositeIndex)} unit={neighborhood.housing.rentLevel ?? ''} />
        <Cell label="قیمت هر متر مربع" value={show(neighborhood.housing.priceM2MToman)} unit="میلیون تومان" />
        <Cell label="خانوار" value={show(neighborhood.housing.households, 0)} unit="خانوار" />
        <Cell label="رتبه در تهران" value={show(neighborhood.housing.rankInCity, 0)} unit={`کیفیت ${neighborhood.housing.quality || '—'}`} />
      </LayerBlock>

      <LayerBlock title="تحصیلات ساکنان" metaKey="education">
        <Cell label="سهم دانش‌آموختگان دانشگاهی" value={show(neighborhood.education.universitySharePct)} unit="درصد · ورودی H1 (پروکسی)" />
        <Cell label="استفاده از اینترنت" value={show(neighborhood.education.internetUsePct)} unit="درصد" />
        <Cell label="سواد ۶۰ سال به بالا" value={show(neighborhood.education.literacy60plusPct)} unit="درصد" />
        <Cell label="شاخص ترکیبی" value={neighborhood.education.band || '—'} unit="" />
        <Cell label="رتبه در تهران" value={show(neighborhood.education.rankInCity, 0)} unit="از ۳۹۱" />
        <Cell label="کیفیت داده" value={neighborhood.education.quality || '—'} unit={neighborhood.education.level ? `سطح ${neighborhood.education.level}` : ''} />
      </LayerBlock>

      <LayerBlock title="روشنایی معابر محلی در شب" metaKey="lighting">
        <Cell label="امتیاز روشنایی" value={show(neighborhood.lighting.score_0_100)} unit="از ۱۰۰ · شاهد زمینه‌ای" />
        <Cell label="شاخص روشنایی" value={show(neighborhood.lighting.street_light_index)} unit="میانهٔ تهران = ۱۰۰" />
        <Cell label="طبقهٔ روشنایی" value={neighborhood.lighting.lighting_class || '—'} unit={neighborhood.lighting.quality_grade ? `گرید ${neighborhood.lighting.quality_grade}` : ''} />
        <Cell label="سهم کوچه‌های تاریک" value={show(neighborhood.lighting.dark_pocket_share_pct)} unit="درصد" />
        <Cell label="تغییر ۲۰۲۳ تا ۲۰۲۵" value={show(neighborhood.lighting.index_change_2023_2025_points)} unit="واحد شاخص" />
      </LayerBlock>
    </>
  )
}

export function AraPanel({ area, rows, compact = false }: { area: Area; rows: Row[]; compact?: boolean }) {
  const neighborhood = araFor(area)
  const referenceRows = compact
    ? []
    : rows.filter((row) => row.value !== null && ARA.reference[row.code])
  const matchedRows = rows.filter((row) => row.ara)

  if (!neighborhood) {
    return (
      <div className="subsection ara-panel">
        <div className="nx-section-head">
          <h3>
            <Database size={18} /> داده‌های رسمی آرا
          </h3>
        </div>
        <p className="nx-lead">
          بستهٔ دادهٔ آرا برای محله‌های تهران است. برای «{area.name}» محلهٔ هم‌نام در بستهٔ آرا پیدا نشد؛ محاسبات این محدوده از
          دادهٔ اطلس استفاده می‌کند.
        </p>
        <p className="ara-source">
          بستهٔ کامل: <a href={ARA.catalog.readme} target="_blank" rel="noreferrer">public/ara-data/README.md</a> —{' '}
          {number(ARA.catalog.mapFiles, 0)} فایل کاتالوگ data.gov و {number(ARA.counts.neighborhoods, 0)} محلهٔ تهران.
        </p>
      </div>
    )
  }

  return (
    <div className="subsection ara-panel">
      <NeighborhoodDetails neighborhood={neighborhood} area={area} />
      {!compact && (
        <>
          <div className="nx-section-head">
            <h4>
              <Layers size={16} /> ورودی‌های آرا در شاخص‌های محاسبه‌شده
            </h4>
            <span className="nx-chip">{number(matchedRows.length, 0)} شاخص</span>
          </div>
          {matchedRows.length ? (
            <ul className="nexus-list">
              {matchedRows.map((row) => (
                <li key={row.code}>
                  <bdi>{row.code}</bdi> {row.title}: <b>{number(row.value ?? 0, 1)}٪</b>
                  {row.ara && (
                    <>
                      {' '}
                      · {row.ara.label} · کیفیت داده: {row.ara.quality || '—'}
                      <br />
                      <small>{row.ara.note}</small>
                    </>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p>هیچ شاخصی از لایه‌های آرا مقدار نگرفت؛ مقدارها از دادهٔ اطلس آمده‌اند.</p>
          )}

          <details className="ara-layer">
            <summary>
              <strong>توزیع مرجع تهران برای مقایسه (۱۲ شاخص)</strong>
              <small>{number(ARA.counts.referenceIndicators, 0)} شاخص · {number(ARA.counts.neighborhoods, 0)} محله</small>
            </summary>
            <div className="ara-layer-body">
              {referenceRows.length ? (
                <div className="nexus-grid">
                  {referenceRows.map((row) => {
                    const ref = ARA.reference[row.code]
                    const pct = araPercentile(row.code, row.value as number)
                    return (
                      <Cell
                        key={row.code}
                        label={`${row.code} · ${row.title}`}
                        value={pct !== null ? `${number(pct, 0)}٪` : '—'}
                        unit={`صدک در توزیع مرجع · میانه ${number(ref.values[Math.floor(ref.values.length / 2)], 1)} ${ref.unit}`}
                      />
                    )
                  })}
                </div>
              ) : (
                <p>برای شاخص‌های دارای مقدار در این محدوده، توزیع مرجع هم‌کد وجود ندارد.</p>
              )}
              <p className="ara-source">
                <Info size={13} /> توزیع مرجع فقط برای مقایسهٔ نسبی است. تعریف و واحد شاخص آرا ممکن است با محاسبهٔ اطلس یکی نباشد.
              </p>
            </div>
          </details>

          <p className="ara-source">
            بستهٔ کامل آرا در <a href={ARA.catalog.readme} target="_blank" rel="noreferrer">/ara-data/</a> قرار دارد:{' '}
            {number(ARA.catalog.mapFiles, 0)} فایل کاتالوگ data.gov، {number(ARA.catalog.rowGeoFiles, 0)} فرادادهٔ ردیفی،
            هندسه‌های تهران، کرج و خمین، لایه‌های فضایی، پورتال‌های ملی و رجیستر ۴۰ شاخص. نسخهٔ داده: {ARA.version}.
            نام‌های نگاشت‌شده: {number(Object.keys(ARA.aliases).length, 0)} نام برای {ARA.counts.neighborhoods} محله.
          </p>
        </>
      )}
    </div>
  )
}
