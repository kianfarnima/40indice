import {
  Activity,
  AlertTriangle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Database,
  ShieldCheck,
} from 'lucide-react'
import { number, type Area, type Row } from '../lib/indicators'
import type { NexusResult } from '../lib/nexus/bridge'

type StepState = 'done' | 'warn' | 'active'

interface Step {
  key: string
  agent: string
  title: string
  desc: string
  detail: string
  state: StepState
  icon: typeof Activity
}

const stateLabel: Record<StepState, string> = {
  done: 'انجام شد',
  warn: 'نیازمند تکمیل',
  active: 'در حال اجرا',
}

export function ProcessTimeline({
  area,
  rows,
  result,
}: {
  area: Area
  rows: Row[]
  result: NexusResult
}) {
  const { decisionCard, bottlenecks, chain } = result
  const present = rows.filter((row) => row.value !== null).length
  const missing = rows.length - present
  const coverage = decisionCard.indicatorCoverage
  const coveragePct = number(coverage * 100, 0)
  const qualityFa =
    decisionCard.dataQuality === 'good'
      ? 'خوب'
      : decisionCard.dataQuality === 'moderate'
        ? 'متوسط'
        : 'کم'

  const steps: Step[] = [
    {
      key: 'understand',
      agent: 'A03',
      title: 'درک مأموریت',
      desc: 'تعیین محدوده، سرمایه‌ها و معیار ارزیابی',
      detail: `محدوده: ${area.name} · ${area.id ? 'شناسه ' + area.id : 'بدون شناسه'}`,
      state: 'done',
      icon: ClipboardList,
    },
    {
      key: 'plan',
      agent: 'A03',
      title: 'برنامه‌ریزی',
      desc: 'تجزیهٔ مأموریت به وظیفه‌های داده و تحلیل',
      detail: `۴۰ شاخص · ۸ سرمایه · زنجیرهٔ ۵ مرحله‌ای C→A→U→E→O`,
      state: 'done',
      icon: BarChart3,
    },
    {
      key: 'collect',
      agent: 'D01',
      title: 'گردآوری داده',
      desc: 'خواندن شاخص‌های موجود و علامت‌گذاری شکاف‌ها',
      detail: `${number(present, 0)} شاخص موجود · ${number(missing, 0)} شاخص مفقود`,
      state: missing === 0 ? 'done' : 'warn',
      icon: Database,
    },
    {
      key: 'analyze',
      agent: 'S04',
      title: 'تحلیل علمی',
      desc: 'نرمال‌سازی، امتیاز سرمایه‌ها و پروفایل زنجیره',
      detail: `پوشش ${coveragePct}٪ · گلوگاه اصلی: ${chain.primaryBottleneck ?? 'نامشخص'}`,
      state: present > 0 ? 'done' : 'active',
      icon: Activity,
    },
    {
      key: 'validate',
      agent: 'A06',
      title: 'اعتبارسنجی فراشناختی',
      desc: 'نقد، سنجش عدم قطعیت و وضعیت کالیبراسیون',
      detail: `کیفیت داده: ${qualityFa} · کالیبراسیون: ${decisionCard.calibration} · ${number(bottlenecks.length, 0)} گلوگاه شناسایی‌شده`,
      state: coverage >= 0.75 && decisionCard.calibration !== 'PROVISIONAL' ? 'done' : 'warn',
      icon: ShieldCheck,
    },
    {
      key: 'decide',
      agent: 'I09',
      title: 'تولید کارت تصمیم',
      desc: 'ساخت خلاصهٔ مدیریتی، شهروندی و فهرست محدودیت‌ها',
      detail: decisionCard.missingData.length
        ? `دادهٔ مفقود: ${decisionCard.missingData.join('، ')}`
        : 'همهٔ شاخص‌ها مقدار دارند',
      state: 'done',
      icon: CheckCircle2,
    },
    {
      key: 'learn',
      agent: 'A07',
      title: 'یادگیری و حافظه',
      desc: 'ثبت چرخهٔ اجرا و گلوگاه‌ها در پایگاه داده',
      detail: area.id ? `اجرا برای محدودهٔ ${area.id} ذخیره می‌شود` : 'بدون محدودهٔ انتخاب‌شده ذخیره نمی‌شود',
      state: area.id ? 'done' : 'active',
      icon: BookOpen,
    },
  ]

  return (
    <div className="subsection nx-timeline-wrap">
      <div className="nx-section-head">
        <h3>
          <Activity size={18} /> چرخهٔ اجرای عامل فراشناختی
        </h3>
        <span className="nx-chip">
          چرخهٔ ۱ از ۳ · <b>{number(decisionCard.indicatorCoverage * 100, 0)}٪</b> پوشش
        </span>
      </div>
      <p className="nx-lead">
        هر اجرا از درک مأموریت تا ثبت در حافظه هفت گام دارد. وضعیت هر گام از دادهٔ همین محدوده محاسبه می‌شود.
      </p>
      <ol className="nx-timeline">
        {steps.map((step, index) => {
          const Icon = step.icon
          return (
            <li key={step.key} className={`nx-step nx-step-${step.state}`}>
              <div className="nx-step-rail">
                <span className="nx-step-node">
                  <Icon size={17} />
                </span>
                {index < steps.length - 1 && <span className="nx-step-line" />}
              </div>
              <div className="nx-step-body">
                <div className="nx-step-top">
                  <strong>{step.title}</strong>
                  <span className="nx-step-agent">{step.agent}</span>
                  <span className="nx-step-state">
                    {step.state === 'warn' && <AlertTriangle size={13} />}
                    {stateLabel[step.state]}
                  </span>
                </div>
                <p>{step.desc}</p>
                <small>{step.detail}</small>
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
