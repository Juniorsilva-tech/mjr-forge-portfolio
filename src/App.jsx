import { useEffect, useMemo, useRef, useState } from 'react'
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion'
import BrandMark from './components/BrandMark.jsx'
import CosmosBackground from './components/CosmosBackground.jsx'
import PerfOverlay from './components/PerfOverlay.jsx'
import { story } from './content/story.js'
import {
  PerformanceProfileContext,
  clampAutoMode,
  getInitialAutoMode,
  getPerformanceProfile,
  usePerformanceProfile,
} from './lib/performance.js'

const EMAIL = 'mauriciojr07052006@gmail.com'
const WHATSAPP_NUMBER = '5524992625175'
const WHATSAPP_MESSAGE =
  'Olá, Maurício! Vi seu portfólio e quero conversar sobre uma oportunidade de Front-end.'

const BRAND = {
  name: 'MJR Forge',
  signature: 'Maurício Júnior',
  role: 'Desenvolvedor Front-end React',
  email: EMAIL,
  whatsapp: `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(WHATSAPP_MESSAGE)}`,
  github: 'https://github.com/Juniorsilva-tech',
  // Preencha quando tiver: o botão aparece sozinho no contato.
  linkedin: '',
  curriculo: '',
}

// No domínio oficial os trechos "Preencher" da história ficam escondidos.
const PRODUCTION_HOST = 'mjr-forge-portfolio.vercel.app'
const showGaps = typeof window !== 'undefined' && window.location.hostname !== PRODUCTION_HOST
const forcedFx =
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('fx')
const showPerfOverlay =
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('perf')

const nav = [
  ['História', '#historia'],
  ['Por que eu', '#valor'],
  ['Stack', '#stack'],
  ['Contato', '#contato'],
]

const heroProof = [
  ['4', 'projetos com código aberto'],
  ['1', 'dashboard SaaS no ar'],
  ['TS', 'React, Next.js e TypeScript'],
]

const valuePoints = [
  {
    title: 'Prova antes da entrevista',
    text: 'Todos os projetos têm repositório público. Você lê o código e navega no deploy antes de marcar a conversa.',
  },
  {
    title: 'Produto, não só tela',
    text: 'Dashboards com CRUD, filtros, tabelas e métricas. Landing pages com formulário validado e chamada direta para contato.',
  },
  {
    title: 'Stack que o time já usa',
    text: 'React, Next.js App Router, TypeScript, Tailwind, React Hook Form, Zod e Recharts. Menos tempo de adaptação no primeiro mês.',
  },
  {
    title: 'Bonito e leve',
    text: 'Este site é a prova: um buraco negro em WebGL que se ajusta ao aparelho, fica parado para quem prefere menos movimento e não trava o celular.',
  },
]

const stackGroups = [
  ['Front-end', ['React', 'Next.js', 'TypeScript', 'JavaScript', 'Tailwind CSS']],
  ['Interface e motion', ['Framer Motion', 'WebGL', 'Recharts', 'Lucide', 'shadcn/ui']],
  ['Formulários e dados', ['React Hook Form', 'Zod', 'CRUD com filtros']],
  ['Entrega', ['Git e GitHub', 'Vite', 'Vercel']],
  ['Além do front', ['Python', 'Flask', 'Playwright']],
]

const marqueeItems = [
  'React',
  'Next.js',
  'TypeScript',
  'Tailwind',
  'Framer Motion',
  'WebGL',
  'Zod',
  'Recharts',
  'Vercel',
  'Playwright',
]

/* ---------------------------------------------------------------- hooks -- */

function useMedia(query) {
  const [matches, setMatches] = useState(() =>
    typeof window === 'undefined' ? false : window.matchMedia(query).matches,
  )

  useEffect(() => {
    const media = window.matchMedia(query)
    const sync = () => setMatches(media.matches)
    sync()
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [query])

  return matches
}

/* ----------------------------------------------------------- primitives -- */

function Icon({ name, className = '' }) {
  const icons = {
    arrow: ['M5 12h14', 'M13 5l7 7-7 7'],
    menu: ['M4 6h16', 'M4 12h16', 'M4 18h16'],
    close: ['M6 6l12 12', 'M18 6L6 18'],
    external: ['M14 4h6v6', 'M10 14L20 4', 'M20 14v6H4V4h6'],
  }

  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {(icons[name] || icons.arrow).map(path => (
        <path key={path} d={path} />
      ))}
    </svg>
  )
}

function Button({ href, children, variant = 'primary', icon = 'arrow' }) {
  const isExternal = href?.startsWith('http')
  const styles = {
    primary: 'bg-accent text-ink shadow-[0_18px_60px_rgba(255,122,61,.28)] hover:bg-accent2',
    secondary: 'border border-white/15 bg-ink/60 text-paper hover:border-accent/60 hover:text-white',
  }

  return (
    <a
      href={href}
      target={isExternal ? '_blank' : undefined}
      rel={isExternal ? 'noreferrer' : undefined}
      className={`group inline-flex w-full items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold transition duration-300 sm:w-auto ${styles[variant]}`}
    >
      {children}
      <Icon name={icon} className="h-4 w-4 transition group-hover:translate-x-0.5" />
    </a>
  )
}

// Título que entra palavra por palavra, girando em 3D.
function SplitHeading({ as: Tag = 'h2', text, accent, className = '', immediate = false }) {
  const profile = usePerformanceProfile()

  if (!profile.motionEnabled) {
    return (
      <Tag className={className}>
        {text}
        {accent && (
          <>
            {' '}
            <em className="font-display italic text-accent">{accent}</em>
          </>
        )}
      </Tag>
    )
  }

  const words = [
    ...text.split(' ').map(word => ({ word, accent: false })),
    ...(accent ? accent.split(' ').map(word => ({ word, accent: true })) : []),
  ]
  const trigger = immediate
    ? { initial: 'hidden', animate: 'visible' }
    : { initial: 'hidden', whileInView: 'visible', viewport: { once: true, amount: 0.5 } }

  return (
    <Tag className={className} aria-label={accent ? `${text} ${accent}` : text}>
      <motion.span
        aria-hidden="true"
        className="inline"
        variants={{ visible: { transition: { staggerChildren: 0.045 } } }}
        {...trigger}
      >
        {words.map(({ word, accent: isAccent }, index) => (
          <span
            key={`${word}-${index}`}
            className="inline-block pb-[0.1em] align-bottom [perspective:900px]"
          >
            <motion.span
              className={`inline-block origin-bottom ${isAccent ? 'italic text-accent' : ''}`}
              variants={{
                hidden: { y: '0.6em', rotateX: -75, opacity: 0 },
                visible: {
                  y: 0,
                  rotateX: 0,
                  opacity: 1,
                  transition: { duration: 0.85, ease: [0.16, 1, 0.3, 1] },
                },
              }}
            >
              {word}
            </motion.span>
            {index < words.length - 1 && '\u00a0'}
          </span>
        ))}
      </motion.span>
    </Tag>
  )
}

function Reveal({ children, className = '', delay = 0 }) {
  const profile = usePerformanceProfile()

  if (!profile.motionEnabled) return <div className={className}>{children}</div>

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 36, rotateX: -14 }}
      whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.9, delay, ease: [0.16, 1, 0.3, 1] }}
      style={{ transformPerspective: 1100, transformOrigin: '50% 100%' }}
    >
      {children}
    </motion.div>
  )
}

// Inclina o conteúdo em 3D seguindo o ponteiro (só com mouse).
function Tilt({ children, className = '', max = 9 }) {
  const profile = usePerformanceProfile()
  const finePointer = useMedia('(pointer: fine)')
  const rx = useMotionValue(0)
  const ry = useMotionValue(0)
  const sx = useSpring(rx, { stiffness: 140, damping: 16 })
  const sy = useSpring(ry, { stiffness: 140, damping: 16 })

  if (!profile.motionEnabled || !finePointer) return <div className={className}>{children}</div>

  const onMove = event => {
    const rect = event.currentTarget.getBoundingClientRect()
    ry.set(((event.clientX - rect.left) / rect.width - 0.5) * max * 2)
    rx.set(-((event.clientY - rect.top) / rect.height - 0.5) * max * 2)
  }

  const reset = () => {
    rx.set(0)
    ry.set(0)
  }

  return (
    <motion.div
      className={className}
      onPointerMove={onMove}
      onPointerLeave={reset}
      style={{ rotateX: sx, rotateY: sy, transformPerspective: 1000 }}
    >
      {children}
    </motion.div>
  )
}

function Eyebrow({ children, center = false }) {
  return (
    <p
      className={`flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.32em] text-accent ${
        center ? 'justify-center' : ''
      }`}
    >
      <span className="h-px w-10 bg-accent/70" aria-hidden="true" />
      {children}
      {center && <span className="h-px w-10 bg-accent/70" aria-hidden="true" />}
    </p>
  )
}

/* -------------------------------------------------------------- layout -- */

function Header() {
  const [open, setOpen] = useState(false)

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-ink/85">
      <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-3 px-5 py-3.5 lg:px-10">
        <a href="#top" className="flex min-w-0 items-center gap-3">
          <BrandMark />
          <span className="min-w-0">
            <span className="block truncate font-display text-xl italic leading-none text-paper">
              {BRAND.name}
            </span>
            <span className="mt-1 block truncate text-[10px] uppercase tracking-[0.28em] text-muted">
              {BRAND.signature}
            </span>
          </span>
        </a>

        <nav aria-label="Principal" className="hidden items-center gap-7 md:flex">
          {nav.map(([label, href]) => (
            <a key={href} href={href} className="text-sm text-paper2 transition hover:text-white">
              {label}
            </a>
          ))}
        </nav>

        <a
          href={BRAND.whatsapp}
          target="_blank"
          rel="noreferrer"
          className="hidden rounded-full bg-accent px-5 py-2.5 text-xs font-semibold text-ink transition hover:bg-accent2 md:inline-flex"
        >
          Falar comigo
        </a>

        <button
          type="button"
          onClick={() => setOpen(current => !current)}
          className="rounded-full border border-white/15 p-2 text-paper md:hidden"
          aria-label={open ? 'Fechar menu' : 'Abrir menu'}
          aria-expanded={open}
        >
          <Icon name={open ? 'close' : 'menu'} className="h-5 w-5" />
        </button>
      </div>

      {open && (
        <div className="border-t border-white/10 bg-ink px-5 pb-5 pt-2 md:hidden">
          {nav.map(([label, href]) => (
            <a
              key={href}
              href={href}
              onClick={() => setOpen(false)}
              className="block border-b border-white/10 py-4 font-display text-3xl text-paper"
            >
              {label}
            </a>
          ))}
          <a
            href={BRAND.whatsapp}
            target="_blank"
            rel="noreferrer"
            className="mt-5 flex w-full items-center justify-center rounded-full bg-accent px-4 py-3.5 text-sm font-semibold text-ink"
          >
            Chamar no WhatsApp
          </a>
        </div>
      )}
    </header>
  )
}

function Hero() {
  return (
    <section id="top" className="relative px-5 pb-20 pt-28 sm:pt-32 lg:px-10 lg:pb-24">
      <div className="mx-auto grid max-w-[1400px] items-end gap-12 lg:min-h-[calc(100vh-8rem)] lg:grid-cols-[1.3fr_0.7fr]">
        <div className="max-w-[780px]">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3 text-[11px] uppercase tracking-[0.3em] text-muted">
            <span>Portfólio · Edição 2026</span>
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-300/25 bg-emerald-300/10 px-3 py-1.5 tracking-[0.2em] text-emerald-200">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-60 motion-reduce:animate-none" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-300" />
              </span>
              Disponível para vaga e estágio
            </span>
          </div>

          <SplitHeading
            as="h1"
            immediate
            text="Front-end React júnior que já entrega projeto"
            accent="no ar."
            className="mt-8 font-display text-[clamp(2.9rem,7vw,7.2rem)] font-normal leading-[0.95] tracking-[-0.02em] text-paper"
          />

          <p className="mt-8 max-w-2xl text-lg leading-8 text-paper2 sm:text-xl sm:leading-9">
            Sou {BRAND.signature}, estudante de Análise e Desenvolvimento de Sistemas. Construo
            dashboards, landing pages e sistemas web com React, Next.js, TypeScript e Tailwind, e
            publico o código para você avaliar antes da entrevista.
          </p>

          <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
            <Button href={BRAND.whatsapp}>Chamar no WhatsApp</Button>
            <Button href="#historia" variant="secondary">
              Ver a história
            </Button>
          </div>

          <p className="mt-6 text-sm text-muted">
            Prefere e-mail?{' '}
            <a
              href={`mailto:${BRAND.email}`}
              className="font-semibold text-paper underline decoration-accent/60 underline-offset-4 hover:text-white"
            >
              {BRAND.email}
            </a>
          </p>
        </div>

        <div className="flex flex-col gap-5 lg:items-end">
          <Tilt className="w-full max-w-[320px] self-start lg:self-end" max={10}>
            <figure className="relative overflow-hidden rounded-[1.75rem] border border-white/15 bg-panel/80 p-2.5 shadow-[0_40px_120px_rgba(0,0,0,.6)]">
              <img
                src="/forge-portrait.jpg"
                alt={`Foto de ${BRAND.signature}`}
                width="1200"
                height="1600"
                fetchpriority="high"
                decoding="async"
                className="aspect-[4/5] w-full rounded-[1.3rem] object-cover object-[50%_18%]"
              />
              <figcaption className="flex items-center justify-between gap-3 px-2 pb-1 pt-3 text-xs text-muted">
                <span className="font-display text-base italic text-paper">{BRAND.signature}</span>
                <span>Front-end React · ADS</span>
              </figcaption>
            </figure>
          </Tilt>

          <dl className="grid w-full max-w-[320px] grid-cols-3 gap-px self-start overflow-hidden rounded-2xl border border-white/10 bg-white/10 lg:self-end">
            {heroProof.map(([value, label]) => (
              <div key={label} className="bg-ink/90 px-3 py-4">
                <dt className="sr-only">{label}</dt>
                <dd className="font-display text-3xl leading-none text-paper">{value}</dd>
                <dd className="mt-2 text-[11px] leading-4 text-muted">{label}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  )
}

function Marquee() {
  const items = [...marqueeItems, ...marqueeItems]

  return (
    <div className="relative z-10 overflow-hidden border-y border-white/10 bg-ink/75 py-5" aria-hidden="true">
      <div className="marquee-track flex w-max gap-10 whitespace-nowrap font-display text-3xl italic text-paper/80 sm:text-4xl">
        {items.map((item, index) => (
          <span key={`${item}-${index}`} className="flex items-center gap-10">
            {item}
            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
          </span>
        ))}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------- história -- */

function ChapterArtifact({ artifact }) {
  if (artifact.type === 'screenshot') {
    return (
      <figure className="overflow-hidden rounded-2xl border border-white/15 bg-panel shadow-[0_50px_140px_rgba(0,0,0,.65)]">
        <div className="flex items-center gap-1.5 border-b border-white/10 px-4 py-3" aria-hidden="true">
          <span className="h-2.5 w-2.5 rounded-full bg-accent/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/25" />
          <span className="h-2.5 w-2.5 rounded-full bg-violet/80" />
        </div>
        <img
          src={artifact.src}
          alt={artifact.alt}
          width="1920"
          height="1080"
          loading="lazy"
          decoding="async"
          className="aspect-[16/9] w-full object-cover object-top"
        />
      </figure>
    )
  }

  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-[linear-gradient(140deg,rgba(17,20,31,.96),rgba(11,13,22,.92))] p-8 shadow-[0_50px_140px_rgba(0,0,0,.65)] sm:p-10">
      <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-accent/20 blur-3xl" aria-hidden="true" />
      <div className="pointer-events-none absolute -bottom-20 -left-10 h-56 w-56 rounded-full bg-violet/20 blur-3xl" aria-hidden="true" />
      <p className="relative text-[11px] uppercase tracking-[0.3em] text-muted">{artifact.line}</p>
      <p className="relative mt-6 font-display text-5xl leading-none text-paper sm:text-6xl">{artifact.name}</p>
      <ul className="relative mt-10 flex flex-wrap gap-2">
        {artifact.tags.map(tag => (
          <li key={tag} className="rounded-full border border-white/15 px-3 py-1.5 text-xs font-semibold text-paper2">
            {tag}
          </li>
        ))}
      </ul>
    </div>
  )
}

function Chapter({ chapter, index }) {
  const profile = usePerformanceProfile()
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const flip = index % 2 === 0 ? 1 : -1
  const rotateY = useTransform(scrollYProgress, [0, 0.5, 1], [18 * flip, 0, -10 * flip])
  const rotateX = useTransform(scrollYProgress, [0, 0.5, 1], [14, 0, -8])
  const scale = useTransform(scrollYProgress, [0, 0.5, 1], [0.86, 1, 0.94])
  const numeralY = useTransform(scrollYProgress, [0, 1], ['25%', '-25%'])
  const motionOn = profile.motionEnabled
  const reversed = index % 2 === 1

  const body = chapter.body ?? []
  const artifact = chapter.artifact

  return (
    <article
      ref={ref}
      id={`capitulo-${chapter.id}`}
      className="relative mx-auto grid max-w-[1400px] items-center gap-12 px-5 py-20 lg:min-h-[90vh] lg:grid-cols-12 lg:px-10"
    >
      <motion.p
        aria-hidden="true"
        style={motionOn ? { y: numeralY } : undefined}
        className="pointer-events-none absolute right-2 top-6 select-none font-display text-[42vw] italic leading-none text-white/[0.045] lg:right-10 lg:text-[20vw]"
      >
        {chapter.numeral}
      </motion.p>

      <div className={`relative lg:col-span-5 ${reversed ? 'lg:order-2 lg:col-start-8' : ''}`}>
        <Reveal>
          <p className="text-[11px] uppercase tracking-[0.32em] text-muted">
            <span className="text-accent">Capítulo {chapter.numeral}</span> · {chapter.kicker}
          </p>
        </Reveal>

        <SplitHeading
          text={chapter.title}
          className="mt-6 font-display text-[clamp(2.3rem,4.4vw,4.4rem)] font-normal leading-[1.02] tracking-[-0.015em] text-paper"
        />

        <Reveal delay={0.1}>
          <div className="mt-8 space-y-5 text-lg leading-8 text-paper2">
            {body.map(paragraph => (
              <p key={paragraph}>{paragraph}</p>
            ))}
            {chapter.gap && showGaps && (
              <p className="rounded-xl border border-dashed border-accent/60 bg-accent/10 px-4 py-3 text-sm leading-6 text-accent2">
                <strong className="mr-1 font-semibold">Preencher:</strong>
                {chapter.gap}
              </p>
            )}
          </div>
        </Reveal>

        {artifact && (artifact.demo || artifact.repo) && (
          <Reveal delay={0.15}>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              {artifact.demo && (
                <Button href={artifact.demo} icon="external">
                  Abrir no ar
                </Button>
              )}
              {artifact.repo && (
                <Button
                  href={artifact.repo}
                  variant={artifact.demo ? 'secondary' : 'primary'}
                  icon="external"
                >
                  Ver o código
                </Button>
              )}
            </div>
          </Reveal>
        )}

        {chapter.cta && (
          <Reveal delay={0.15}>
            <div className="mt-10 flex flex-col gap-3 sm:flex-row">
              <Button href={BRAND.whatsapp}>Chamar no WhatsApp</Button>
              <Button href={BRAND.github} variant="secondary" icon="external">
                Ver tudo no GitHub
              </Button>
            </div>
          </Reveal>
        )}
      </div>

      {artifact && (
        <div className={`relative lg:col-span-6 ${reversed ? 'lg:order-1 lg:col-start-1' : 'lg:col-start-7'}`}>
          {motionOn ? (
            <motion.div style={{ rotateX, rotateY, scale, transformPerspective: 1400 }}>
              <Tilt max={6}>
                <ChapterArtifact artifact={artifact} />
              </Tilt>
            </motion.div>
          ) : (
            <ChapterArtifact artifact={artifact} />
          )}
        </div>
      )}
    </article>
  )
}

function StoryProgress() {
  const { scrollYProgress } = useScroll()
  const scaleY = useSpring(scrollYProgress, { stiffness: 120, damping: 24 })

  return (
    <motion.div
      aria-hidden="true"
      className="fixed left-0 top-0 z-40 hidden h-screen w-[3px] origin-top bg-gradient-to-b from-accent via-accent2 to-violet lg:block"
      style={{ scaleY }}
    />
  )
}

function Story() {
  return (
    <section id="historia" className="relative scroll-mt-20">
      <div className="mx-auto max-w-[1400px] px-5 pt-24 lg:px-10">
        <Eyebrow>A história</Eyebrow>
        <SplitHeading
          text="Sete capítulos do primeiro computador ao"
          accent="próximo deploy."
          className="mt-6 max-w-4xl font-display text-[clamp(2.6rem,5.6vw,5.6rem)] font-normal leading-[0.98] tracking-[-0.02em] text-paper"
        />
        <Reveal>
          <p className="mt-6 max-w-xl text-lg leading-8 text-paper2">
            Role devagar. Cada capítulo é um passo real, com o código aberto para você conferir.
          </p>
        </Reveal>
      </div>

      {story.map((chapter, index) => (
        <Chapter key={chapter.id} chapter={chapter} index={index} />
      ))}
    </section>
  )
}

/* ---------------------------------------------------------- conversão -- */

function ValueSection() {
  return (
    <section id="valor" className="relative scroll-mt-20 border-t border-white/10 bg-ink/80 px-5 py-24 lg:px-10">
      <div className="mx-auto grid max-w-[1400px] gap-12 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <Eyebrow>Por que me chamar</Eyebrow>
          <SplitHeading
            text="O que o seu time ganha com um júnior que"
            accent="já publica."
            className="mt-6 font-display text-[clamp(2.3rem,4.4vw,4.4rem)] font-normal leading-[1.02] text-paper"
          />
          <Reveal>
            <p className="mt-6 text-lg leading-8 text-paper2">
              Contratar júnior é apostar em quem aprende rápido e entrega com pouca supervisão.
              Aqui está o que dá para conferir hoje, sem precisar acreditar na minha palavra.
            </p>
          </Reveal>
        </div>

        <ol className="grid gap-px overflow-hidden rounded-3xl border border-white/10 bg-white/10 sm:grid-cols-2 lg:col-span-7">
          {valuePoints.map((point, index) => (
            <li key={point.title} className="bg-panel/95 p-7 md:p-9">
              <Reveal delay={index * 0.06}>
                <p className="font-display text-4xl italic text-accent">{String(index + 1).padStart(2, '0')}</p>
                <h3 className="mt-4 text-xl font-semibold text-paper">{point.title}</h3>
                <p className="mt-3 text-base leading-7 text-muted">{point.text}</p>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

function StackSection() {
  return (
    <section id="stack" className="relative scroll-mt-20 border-t border-white/10 bg-ink/80 px-5 py-24 lg:px-10">
      <div className="mx-auto max-w-[1400px]">
        <Eyebrow>Stack</Eyebrow>
        <SplitHeading
          text="Ferramentas que aparecem"
          accent="nos repositórios."
          className="mt-6 font-display text-[clamp(2.3rem,4.4vw,4.4rem)] font-normal leading-[1.02] text-paper"
        />

        <div className="mt-14 grid gap-px overflow-hidden rounded-3xl border border-white/10 bg-white/10 sm:grid-cols-2 xl:grid-cols-5">
          {stackGroups.map(([group, items], index) => (
            <div key={group} className="bg-panel/95 p-7">
              <Reveal delay={index * 0.05}>
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.3em] text-accent">{group}</h3>
                <ul className="mt-5 space-y-2">
                  {items.map(item => (
                    <li key={item} className="font-display text-2xl text-paper">
                      {item}
                    </li>
                  ))}
                </ul>
              </Reveal>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function Contact() {
  return (
    <section id="contato" className="relative scroll-mt-20 px-5 py-28 lg:px-10 lg:py-40">
      <div className="mx-auto max-w-[1100px] text-center">
        <Eyebrow center>Próximo passo</Eyebrow>
        <SplitHeading
          text="Tem uma vaga de Front-end React Júnior ou estágio?"
          accent="Vamos conversar."
          className="mt-8 font-display text-[clamp(2.6rem,6vw,6.2rem)] font-normal leading-[0.98] tracking-[-0.02em] text-paper"
        />
        <Reveal>
          <p className="mx-auto mt-8 max-w-2xl text-lg leading-8 text-paper2">
            Também estou aberto a freelas de landing page e dashboard. Respondo por WhatsApp ou
            e-mail, e os repositórios estão abertos se você quiser avaliar antes.
          </p>
        </Reveal>

        <Reveal delay={0.1}>
          <div className="mt-12 flex flex-col justify-center gap-3 sm:flex-row sm:flex-wrap">
            <Button href={BRAND.whatsapp}>Chamar no WhatsApp</Button>
            <Button href={`mailto:${BRAND.email}`} variant="secondary">
              Enviar e-mail
            </Button>
            {BRAND.linkedin && (
              <Button href={BRAND.linkedin} variant="secondary" icon="external">
                LinkedIn
              </Button>
            )}
            {BRAND.curriculo && (
              <Button href={BRAND.curriculo} variant="secondary">
                Baixar currículo
              </Button>
            )}
            <Button href={BRAND.github} variant="secondary" icon="external">
              GitHub
            </Button>
          </div>
          <p className="mt-8 text-sm text-muted">
            E-mail direto:{' '}
            <a
              href={`mailto:${BRAND.email}`}
              className="font-semibold text-paper underline decoration-accent/60 underline-offset-4 hover:text-white"
            >
              {BRAND.email}
            </a>
          </p>
        </Reveal>
      </div>
    </section>
  )
}

function MobileContactBar() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > window.innerHeight * 0.7)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-ink/95 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 transition-transform duration-300 md:hidden ${
        visible ? 'translate-y-0' : 'pointer-events-none translate-y-full'
      }`}
      aria-hidden={!visible}
    >
      <a
        href={BRAND.whatsapp}
        target="_blank"
        rel="noreferrer"
        tabIndex={visible ? 0 : -1}
        className="flex w-full items-center justify-center gap-2 rounded-full bg-accent px-5 py-3.5 text-sm font-semibold text-ink"
      >
        Chamar no WhatsApp
        <Icon name="arrow" className="h-4 w-4" />
      </a>
    </div>
  )
}

/* ----------------------------------------------------------------- app -- */

export default function App() {
  const prefersReducedMotion = useReducedMotion()
  const isCompactViewport = useMedia('(max-width: 767px)')
  const [mode] = useState(() => {
    // ?fx=low|medium|high força um nível (útil para testar).
    const forced = new URLSearchParams(window.location.search).get('fx')
    if (['low', 'medium', 'high'].includes(forced)) return forced
    return clampAutoMode(getInitialAutoMode())
  })
  const profile = useMemo(
    () =>
      getPerformanceProfile(mode, {
        prefersReducedMotion: prefersReducedMotion && !forcedFx,
        isCompactViewport,
      }),
    [mode, prefersReducedMotion, isCompactViewport],
  )

  useEffect(() => {
    document.documentElement.dataset.performanceMode = profile.key
    document.documentElement.dataset.motion = profile.motionEnabled ? 'full' : 'reduce'
  }, [profile])

  useEffect(() => {
    // Limpa a preferência do menu de performance antigo, que podia travar o modo.
    try {
      localStorage.removeItem('mjr-performance-mode')
    } catch {
      /* armazenamento indisponível */
    }
  }, [])

  return (
    <PerformanceProfileContext.Provider value={profile}>
      <a
        href="#historia"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-ink"
      >
        Pular para a história
      </a>

      <CosmosBackground tier={profile.key} animate={profile.motionEnabled} />
      {profile.motionEnabled && <StoryProgress />}
      <Header />

      <main className="relative z-10 text-paper antialiased">
        <Hero />
        <Marquee />
        <Story />
        <ValueSection />
        <StackSection />
        <Contact />
      </main>

      <footer className="relative z-10 border-t border-white/10 bg-ink/90 px-5 pb-28 pt-8 md:pb-8 lg:px-10">
        <div className="mx-auto flex max-w-[1400px] flex-col gap-4 text-sm text-muted md:flex-row md:items-center md:justify-between">
          <p>
            &copy; {new Date().getFullYear()} {BRAND.signature} · {BRAND.name}
          </p>
          <nav aria-label="Contato" className="flex flex-wrap gap-x-6 gap-y-2">
            <a href={BRAND.whatsapp} target="_blank" rel="noreferrer" className="hover:text-paper">
              WhatsApp
            </a>
            <a href={`mailto:${BRAND.email}`} className="hover:text-paper">
              E-mail
            </a>
            <a href={BRAND.github} target="_blank" rel="noreferrer" className="hover:text-paper">
              GitHub
            </a>
          </nav>
        </div>
      </footer>

      <MobileContactBar />
      {showPerfOverlay && <PerfOverlay />}
    </PerformanceProfileContext.Provider>
  )
}
