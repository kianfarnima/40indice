import { useMemo } from 'react'
import { AlertTriangle, Gauge, Info, Layers } from 'lucide-react'
import { number } from '../lib/indicators'
import { computeNexus } from '../lib/nexus/bridge'
import { CAPITALS } from '../lib/nexus/config'
import { statusBand } from '../lib/nexus/scientific'
import type { Area, Row } from '../lib/indicators'

function bandClass(value: number | null): string {
  if (value === null) return 'nx-band-none'
  if (value < 40) return 'nx-band-0'
  if (value < 60) return 'nx-band-1'
  if (value < 75) return 'nx-band-2'
  if (value < 90) return 'nx-band-3'
  return 'nx-band-4'
}

function qualityFa(quality: string) {
  if (quality === 'good') return 'خوب'
  if (quality === 'moderate') return 'متوسط'
  if (quality === 'low') return 'کم'
  return quality
}

function calibrationFa(value: string) {
  if (value === 'PROVISIONAL') return 'موقت (PROVISIONAL)'
  if (value === 'CALIBRATED') return 'کالیبره‌شده'
  if (value === 'VALIDATED') return 'اعتبارسنجی‌شده'
  if (value === 'DRAFT') return 'پیش‌نویس'
  return value
}

export function NexusCard({ area, rows }: { area: Area; rows: Row[] }) {
  const result = useMemo(() => computeNexus(area, rows), [area, rows])
  const { axes, chain, bottlenecks, decisionCard, capitalScores } = result

  const axisEntries = [
    { key: 'K', label: 'دانش و ظرفیت', value: axes.K },
    { key: 'Q', label: 'کیفیت', value: axes.Q },
    { key: 'T', label: 'تبدیل', value: axes.T },
    { key: 'R', label: 'بازتولید', value: axes.R },
  ]

  const chainEntries = [
    { key: 'C', label: 'ظرفیت', value: chain.C },
    { key: 'A', label: 'دسترسی', value: chain.A },
    { key: 'U', label: 'استفاده', value: chain.U },
    { key: 'E', label: 'تجربه', value: chain.E },
    { key: 'O', label: 'پیامد', value: chain.O },
  ]

  const axisValues = [axes.K, axes.Q, axes.T, axes.R].filter((v): v is number => v !== null)
  const overall = axisValues.length
    ? axisValues.reduce((a, b) => a + b, 0) / axisValues.length
    : null
  const ringValue = overall ?? 0
  const circumference = 2 * Math.PI * 52
  const primary = bottlenecks[0] ?? null
  const weakestKey = chainEntries
    .filter((e) => e.value !== null)
    .sort((a, b) => (a.value as number) - (b.value as number))[0]?.key
  const capName = (id: string) => CAPITALS.find((c) => c.id === id)?.nameFa ?? id

  return (
    <div className="nx-card">
      <div className="nx-hero">
        <div className="nx-ring" role="img" aria-label={`امتیاز کل ${overall !== null ? number(overall, 0) : 'نامشخص'}`}>
          <svg viewBox="0 0 120 120">
            <circle className="nx-ring-track" cx="60" cy="60" r="52" />
            <circle
              className={`nx-ring-value ${bandClass(overall)}`}
              cx="60"
              cy="60"
              r="52"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - Math.max(0, Math.min(1, ringValue / 100)))}
            />
          </svg>
          <div>
            <strong>{overall !== null ? number(overall, 0) : '—'}</strong>
            <span>امتیاز کل</span>
          </div>
        </div>
        <div className="nx-hero-body">
          <span className="nx-eyebrow">عامل فراشناختی · کارت تصمیم</span>
          <h3>{area.name}</h3>
          <p>{decisionCard.managementSummary}</p>
          <div className="nx-chips">
            <span className="nx-chip">
              حکم کیفیت <b>{decisionCard.qualityVerdict}</b>
            </span>
            <span className="nx-chip">
              پوشش شاخص‌ها <b>{number(decisionCard.indicatorCoverage * 100, 0)}٪</b>
            </span>
            <span className="nx-chip">
              کیفیت داده <b>{qualityFa(decisionCard.dataQuality)}</b>
            </span>
            <span className="nx-chip nx-chip-warn">
              کالیبراسیون <b>{calibrationFa(decisionCard.calibration)}</b>
            </span>
          </div>
        </div>
      </div>

      <section className="nx-block">
        <div className="nx-section-head">
          <h4>
            <Gauge size={16} /> امتیازهای محور
          </h4>
          <small>K/Q/T/R</small>
        </div>
        <div className="nx-axes">
          {axisEntries.map(({ key, label, value }) => (
            <div className="nx-axis" key={key}>
              <div className="nx-axis-top">
                <span className="nx-axis-key">{key}</span>
                <span>{label}</span>
                <strong>{value !== null ? number(value, 0) : '—'}</strong>
              </div>
              <div className="nx-bar">
                <i className={bandClass(value)} style={{ width: `${value !== null ? Math.max(2, value) : 0}%` }} />
              </div>
              <small>{value !== null ? statusBand(value) : 'بدون داده'}</small>
            </div>
          ))}
        </div>
      </section>

      <section className="nx-block">
        <div className="nx-section-head">
          <h4>
            <Layers size={16} /> زنجیرهٔ تبدیل C→A→U→E→O
          </h4>
          {chain.lowBase && <span className="nx-chip nx-chip-warn">پایهٔ ظرفیت پایین</span>}
        </div>
        <div className="nx-chain">
          {chainEntries.map(({ key, label, value }, index) => (
            <div className="nx-chain-item" key={key}>
              <div className={`nx-chain-node ${bandClass(value)} ${key === weakestKey ? 'is-weak' : ''}`}>
                <span>{key}</span>
                <strong>{value !== null ? number(value, 0) : '—'}</strong>
              </div>
              <small>{label}</small>
              {index < chainEntries.length - 1 && (
                <span className="nx-chain-arrow" aria-hidden="true">
                  ←
                </span>
              )}
            </div>
          ))}
        </div>
        <p className="nx-chain-note">
          گلوگاه اصلی زنجیره: <b>{chain.primaryBottleneck ?? 'نامشخص'}</b>
        </p>
      </section>

      {primary && (
        <section className="nx-block nx-bt-callout">
          <div className="nx-section-head">
            <h4>
              <AlertTriangle size={16} /> گلوگاه شناسایی‌شده
            </h4>
            <span className="nx-chip">
              اعتماد <b>{primary.confidence}</b>
            </span>
          </div>
          <div className="nx-bt-headline">
            <strong>{capName(primary.capital)}</strong>
            <span className="nx-bt-transition">
              گذار {primary.fromStage} → {primary.toStage}
            </span>
            <span className="nx-bt-drop">افت {number(primary.drop, 1)}</span>
          </div>
          <div className="nx-bt-meta">
            <span>کیفیت داده: {primary.dataQuality}</span>
            <span>عدم قطعیت: {number(primary.uncertainty * 100, 0)}٪</span>
            {primary.nextDataNeed && <span>نیاز داده‌ای بعدی: {primary.nextDataNeed}</span>}
          </div>
        </section>
      )}

      <section className="nx-block">
        <div className="nx-section-head">
          <h4>
            <Layers size={16} /> امتیاز سرمایه‌ها
          </h4>
          <small>۸ سرمایه</small>
        </div>
        <div className="nx-capitals">
          {capitalScores.map((cs) => (
            <div className="nx-capital" key={cs.capital}>
              <span className="nx-capital-name">{capName(cs.capital)}</span>
              <div className="nx-bar">
                <i
                  className={bandClass(cs.score)}
                  style={{ width: `${cs.score !== null ? Math.max(2, cs.score) : 0}%` }}
                />
              </div>
              <strong>{cs.score !== null ? number(cs.score, 0) : '—'}</strong>
              <small>{cs.status === 'OK' ? statusBand(cs.score ?? 0) : cs.status === 'NO_DATA' ? 'بدون داده' : 'پوشش ناکافی'}</small>
            </div>
          ))}
        </div>
      </section>

      <section className="nx-block nx-meta-grid">
        <div className="nx-meta-item">
          <span>شاخص‌های حفاظت</span>
          <strong>
            SI {decisionCard.protectionIndicators.SI ?? '—'} · GI {decisionCard.protectionIndicators.GI ?? '—'} · IRI{' '}
            {decisionCard.protectionIndicators.IRI ?? '—'}
          </strong>
        </div>
        <div className="nx-meta-item">
          <span>عدم قطعیت</span>
          <strong>{decisionCard.uncertainty}</strong>
        </div>
        <div className="nx-meta-item">
          <span>دادهٔ مفقود</span>
          <strong>{decisionCard.missingData.length ? decisionCard.missingData.join('، ') : 'ندارد'}</strong>
        </div>
        <div className="nx-meta-item">
          <span>منابع</span>
          <strong>{decisionCard.sources.length ? decisionCard.sources.join('، ') : '—'}</strong>
        </div>
        <div className="nx-meta-item">
          <span>برنامهٔ ارزیابی</span>
          <strong>{decisionCard.evaluationPlan}</strong>
        </div>
        <div className="nx-meta-item">
          <span>دفتر یادگیری</span>
          <strong>{decisionCard.learningNotebook}</strong>
        </div>
      </section>

      <section className="nx-resident">
        <span className="nx-eyebrow">خلاصهٔ شهروندی</span>
        <p>{decisionCard.residentSummary}</p>
      </section>

      <section className="nx-limits">
        <h4>
          <Info size={15} /> محدودیت‌ها
        </h4>
        <ul>
          {decisionCard.limitations.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
      </section>
    </div>
  )
}
