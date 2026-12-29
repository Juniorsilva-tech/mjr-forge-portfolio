import { useEffect, useMemo, useRef, useState } from 'react'
import {
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'framer-motion'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'
import JourneyCanvas from './components/JourneyCanvas.jsx'
import PerfOverlay from './components/PerfOverlay.jsx'
import { SCENE_BOUNDS } from './lib/scenes.js'
import {
  PerformanceProfileContext,
  clampAutoMode,
  getInitialAutoMode,
  getPerformanceProfile,
} from './lib/performance.js'

const EMAIL = 'mauriciojr07052006@gmail.com'
const WHATSAPP_NUMBER = '5524992625175'
const WHATSAPP_MESSAGE = 'Olá, Junior! Vi o seu site e quero conversar sobre uma oportunidade de Front-end.'

const BRAND = {
  name: 'Junior Silva',
  role: 'Desenvolvedor Front-end React',
  email: EMAIL,
  whatsapp: `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(WHATSAPP_MESSAGE)}`,
  github: 'https://github.com/Juniorsilva-tech',
  // Preencha quando tiver: o ícone aparece sozinho no contato.
  linkedin: '',
}

const params =
  typeof window === 'undefined' ? new URLSearchParams() : new URLSearchParams(window.location.search)
const forcedFx = ['low', 'medium', 'high'].includes(params.get('fx')) ? params.get('fx') : null
const showPerfOverlay = params.has('perf')

const [B0, B1, B2, B3] = SCENE_BOUNDS
const SCENES = [
  { id: '00', name: 'Tesserato', start: 0, end: B0 },
  { id: '01', name: 'Cubo', start: B0, end: B1 },
  { id: '02', name: 'Minhoca', start: B1, end: B2 },
  { id: '03', name: 'Horizonte', start: B2, end: B3 },
  { id: '04', name: 'Colisão', start: B3, end: 1 },
]

// Janela de cada legenda dentro da cena (entra, fica, sai). O shader usa as mesmas
// janelas para tirar o 3D de trás do texto: mudou aqui, mude em textFocus no journey.js.
const DEFAULT_WINDOW = [0.06, 0.22, 0.72, 0.9]

const CHAPTERS = [
  {
    scene: 1,
    kicker: 'Capítulo 01 · Dentro do cubo',
    title: 'Toda interface começa',
    accent: 'como uma caixa.',
    text: 'A graça é o que acontece quando você entra nela.',
  },
  {
    scene: 2,
    kicker: 'Capítulo 02 · Buraco de minhoca',
    title: 'Atalhos existem. Basta',
    accent: 'dobrar o espaço.',
    text: 'Este túnel é feito de código: WebGL puro, sem biblioteca 3D, rodando agora no seu navegador.',
  },
  {
    scene: 3,
    kicker: 'Capítulo 03 · Horizonte de eventos',
    title: 'Daqui,',
    accent: 'nem a luz volta.',
    text: 'O anel que passa por cima do buraco é a luz de trás dele, dobrada pela gravidade.',
  },
  {
    scene: 4,
    window: [0.03, 0.1, 0.22, 0.3],
    kicker: 'Capítulo 04 · Colisão',
    title: 'Outra Terra',
    accent: 'no nosso céu.',
    text: 'Mesmos oceanos, mesmos continentes, crescendo a cada segundo numa rota que nunca deveria existir.',
  },
]

/* ---------------------------------------------------------------- ícones -- */

function Icon({ name, className = 'h-5 w-5' }) {
  if (name === 'whatsapp') {
    return (
      <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21c5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2Zm5.8 14.13c-.24.68-1.42 1.3-1.95 1.35-.5.05-.97.23-3.27-.68-2.76-1.09-4.5-3.92-4.64-4.1-.13-.18-1.1-1.47-1.1-2.8 0-1.33.7-1.98.95-2.25.24-.27.53-.34.71-.34l.51.01c.16.01.39-.06.6.46.24.56.8 1.94.87 2.08.07.14.12.3.02.48-.09.18-.14.3-.27.46-.14.16-.29.36-.41.48-.14.14-.28.29-.12.56.16.27.71 1.17 1.53 1.9 1.05.94 1.94 1.23 2.21 1.37.27.14.43.11.59-.07.16-.18.68-.79.86-1.07.18-.27.36-.23.6-.14.25.09 1.57.74 1.84.88.27.14.45.2.52.32.06.11.06.66-.18 1.33Z" />
      </svg>
    )
  }
  if (name === 'github') {
    return (
      <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.89 1.53 2.34 1.09 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.56-1.11-4.56-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.02a9.6 9.6 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.38.2 2.4.1 2.65.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.69-4.57 4.93.36.31.68.92.68 1.86v2.75c0 .27.18.58.69.48A10 10 0 0 0 12 2Z" />
      </svg>
    )
  }
  if (name === 'mail') {
    return (
      <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="m4 7 8 6 8-6" />
      </svg>
    )
  }
  if (name === 'linkedin') {
    return (
      <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9.75h4v11H3v-11Zm6.5 0h3.8v1.5h.06c.53-1 1.83-2.06 3.77-2.06 4.03 0 4.77 2.65 4.77 6.1v5.46h-4v-4.84c0-1.16-.02-2.64-1.61-2.64-1.61 0-1.86 1.26-1.86 2.56v4.92h-4v-11Z" />
      </svg>
    )
  }
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 5v14" />
      <path d="M5 12l7 7 7-7" />
    </svg>
  )
}

function ContactIcons({ className = '' }) {
  const links = [
    ['WhatsApp', BRAND.whatsapp, 'whatsapp'],
    ['E-mail', `mailto:${BRAND.email}`, 'mail'],
    ['GitHub', BRAND.github, 'github'],
    ...(BRAND.linkedin ? [['LinkedIn', BRAND.linkedin, 'linkedin']] : []),
  ]

  return (
    <nav aria-label="Contato" className={`flex items-center gap-1.5 ${className}`}>
      {links.map(([label, href, icon]) => (
        <a
          key={label}
          href={href}
          target={href.startsWith('http') ? '_blank' : undefined}
          rel={href.startsWith('http') ? 'noreferrer' : undefined}
          aria-label={label}
          title={label}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-ink/50 text-paper transition hover:border-accent hover:text-accent"
        >
          <Icon name={icon} className="h-[18px] w-[18px]" />
        </a>
      ))}
    </nav>
  )
}

/* ------------------------------------------------------------- hooks ---- */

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

// Aparece entre a e b, fica até c e some até d, entrando e saindo em profundidade.
function useWindow(progress, [a, b, c, d]) {
  const opacity = useTransform(progress, v => (v <= a || v >= d ? 0 : v < b ? (v - a) / (b - a) : v <= c ? 1 : (d - v) / (d - c)))
  const y = useTransform(progress, [a, b, c, d], [60, 0, 0, -60])
  const rotateX = useTransform(progress, [a, b, c, d], [-28, 0, 0, 14])
  const z = useTransform(progress, [a, b, c, d], [-240, 0, 0, -160])
  return { opacity, y, rotateX, z }
}

/* ------------------------------------------------------------ partes ---- */

function Header() {
  return (
    <header className="fixed inset-x-0 top-0 z-50">
      <div className="mx-auto flex max-w-[1500px] items-center justify-between gap-3 px-5 py-4 lg:px-10">
        <a href="#viagem">
          <span className="block font-display text-2xl italic leading-none text-paper sm:text-[1.7rem]">
            {BRAND.name}
          </span>
          <span className="mt-1 block text-[10px] uppercase tracking-[0.3em] text-muted">Front-end React</span>
        </a>

        <div className="flex items-center gap-3">
          <a
            href="#contato"
            className="hidden rounded-full border border-white/15 bg-ink/50 px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.18em] text-paper transition hover:border-accent hover:text-accent sm:inline-flex"
          >
            Pular a viagem
          </a>
          <ContactIcons />
        </div>
      </div>
    </header>
  )
}

function Opening({ progress, motionOn }) {
  const left = useTransform(progress, [0, B0 * 0.9], ['0vw', '-40vw'])
  const right = useTransform(progress, [0, B0 * 0.9], ['0vw', '40vw'])
  const scale = useTransform(progress, [0, B0 * 0.9], [1, 1.5])
  // Função em vez de faixa: evita a aceleração por ScrollTimeline do Framer Motion,
  // que deixava o nome "fantasma" por cima dos capítulos em alguns navegadores.
  const fadeEnd = B0 * 0.9
  const opacity = useTransform(progress, (v) => {
    if (v <= B0 * 0.55) return 1 - (v / (B0 * 0.55)) * 0.1
    if (v >= fadeEnd) return 0
    return 0.9 * (1 - (v - B0 * 0.55) / (fadeEnd - B0 * 0.55))
  })
  const visibility = useTransform(progress, (v) => (v >= fadeEnd ? 'hidden' : 'visible'))
  const cueOpacity = useTransform(progress, [0, 0.03], [1, 0])

  return (
    <motion.div
      style={{ opacity, visibility }}
      className="pointer-events-none absolute inset-0 flex flex-col justify-end px-5 pb-24 lg:px-10 lg:pb-24"
    >
      <p className="text-[11px] uppercase tracking-[0.34em] text-paper2">Uma experiência imersiva</p>
      <h1 className="mt-4 font-display font-normal leading-[0.84] tracking-[-0.035em] text-paper">
        <motion.span
          style={motionOn ? { x: left, scale } : undefined}
          className="block origin-left text-[clamp(5rem,18vw,18rem)]"
        >
          Junior
        </motion.span>
        <motion.span
          style={motionOn ? { x: right, scale } : undefined}
          className="block origin-right pl-[14vw] text-[clamp(5rem,18vw,18rem)] italic text-accent"
        >
          Silva
        </motion.span>
        <span className="sr-only">, desenvolvedor Front-end React júnior</span>
      </h1>
      <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <p className="max-w-md text-base leading-7 text-paper2 sm:text-lg">
          Desenvolvedor Front-end React. Role para atravessar um cubo de quatro dimensões, um
          buraco de minhoca, um buraco negro e ver duas Terras colidirem.
        </p>
        <motion.p
          style={{ opacity: cueOpacity }}
          className="hidden items-center gap-2 text-xs uppercase tracking-[0.3em] text-muted sm:flex"
        >
          <Icon name="down" className="h-4 w-4 animate-bounce motion-reduce:animate-none" />
          Role
        </motion.p>
      </div>
    </motion.div>
  )
}

function ChapterOverlay({ chapter, progress, motionOn }) {
  const scene = SCENES[chapter.scene]
  const span = scene.end - scene.start
  const style = useWindow(
    progress,
    (chapter.window ?? DEFAULT_WINDOW).map(f => scene.start + span * f),
  )

  return (
    <div className="pointer-events-none absolute inset-0 flex items-end px-5 pb-24 [perspective:1200px] lg:items-center lg:px-10 lg:pb-0">
      <motion.div
        style={motionOn ? { ...style, transformPerspective: 1200 } : { opacity: style.opacity }}
        className="chapter-card max-w-[660px]"
      >
        <p className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.32em] text-accent2">
          <span aria-hidden="true" className="h-px w-10 bg-accent" />
          {chapter.kicker}
        </p>
        <h2 className="mt-5 font-display text-[clamp(2.6rem,6vw,5.6rem)] font-normal leading-[0.98] tracking-[-0.02em] text-paper">
          {chapter.title} <em className="italic text-accent">{chapter.accent}</em>
        </h2>
        <p className="mt-5 max-w-md text-base leading-7 text-paper/85 sm:text-lg sm:leading-8">{chapter.text}</p>
      </motion.div>
    </div>
  )
}

// Rampa calculada em JS. Para opacidade isso evita a aceleração por ScrollTimeline do
// Framer Motion, que em alguns navegadores deixava camadas meio visíveis fora da hora.
function useRamp(progress, [a, b], [from, to]) {
  return useTransform(progress, v => {
    const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
    return from + (to - from) * t
  })
}

// Um pedaço de letra que vem dos destroços da colisão e encaixa no lugar.
function Shard({ char, index, progress, range }) {
  const r1 = Math.sin(index * 12.9898) * 43758.5453
  const r2 = Math.sin(index * 78.233) * 12543.123
  const rx = (r1 - Math.floor(r1) - 0.5) * 2
  const ry = (r2 - Math.floor(r2) - 0.5) * 2
  const [a, b] = range
  const local = [a + (b - a) * (index % 7) * 0.05, b]
  const x = useTransform(progress, local, [`${rx * 60}vw`, '0vw'])
  const y = useTransform(progress, local, [`${ry * 45}vh`, '0vh'])
  const rotate = useTransform(progress, local, [rx * 160, 0])
  const opacity = useRamp(progress, local, [0, 1])

  if (char === ' ') return <span className="inline-block w-[0.28em]" aria-hidden="true" />
  return (
    <motion.span
      style={{ x, y, rotate, opacity, '--tx': `${(index * 37) % 100}%` }}
      className="stone-type inline-block"
      aria-hidden="true"
    >
      {char}
    </motion.span>
  )
}

// Fechamento: o mundo bélico fica na tela e vai para um lado; a frase entra deslizando pelo
// outro, em pedra branca rachada com ouro. Depois vêm a assinatura e o contato.
function WarWorld({ progress, motionOn }) {
  const visibility = useTransform(progress, v => (v > 0.935 ? 'visible' : 'hidden'))
  const shade = useRamp(progress, [0.935, 0.955], [0, 1])
  const firstOpacity = useRamp(progress, [0.945, 0.958], [0, 1])
  const firstX = useTransform(progress, [0.945, 0.962], ['-12vw', '0vw'])
  const secondRange = [0.958, 0.975]
  const secondOpacity = useRamp(progress, secondRange, [0, 1])
  const endOpacity = useRamp(progress, [0.975, 0.985], [0, 1])
  const endX = useTransform(progress, [0.975, 0.988], ['-6vw', '0vw'])
  const second = 'Apenas o que eu construo.'
  // Quebra fixa entre palavras: nunca parte uma palavra no meio.
  const secondLines = ['Apenas o que', 'eu construo.']

  return (
    <motion.div style={{ visibility }} className="absolute inset-0">
      {/* Só o lado do texto escurece, para a frase ler bem sem apagar o planeta. */}
      <motion.div style={{ opacity: shade }} className="war-shade absolute inset-0" aria-hidden="true" />
      <div className="relative flex h-full flex-col justify-end px-5 pb-24 text-center sm:justify-center sm:pb-0 sm:pl-[6vw] sm:pr-[48vw] sm:text-left">
        <h2 className="font-display font-normal uppercase leading-[0.92] tracking-[0.01em]">
          <motion.span
            style={{ opacity: firstOpacity, x: motionOn ? firstX : 0 }}
            className="stone-type stone-relief block text-[clamp(3rem,8.4vw,9rem)]"
          >
            Nada sobrevive.
          </motion.span>
          <span className="sr-only">{second}</span>
          {motionOn ? (
            <span className="stone-relief mt-4 block text-[clamp(1.7rem,3.9vw,4.2rem)] sm:mt-6" aria-hidden="true">
              {secondLines.map((line, li) => (
                <span key={line} className="block whitespace-nowrap">
                  {line.split('').map((char, ci) => {
                    const index = li * 13 + ci
                    return <Shard key={index} char={char} index={index} progress={progress} range={secondRange} />
                  })}
                </span>
              ))}
            </span>
          ) : (
            <motion.span
              style={{ opacity: secondOpacity }}
              className="stone-type stone-relief mt-4 block text-[clamp(1.7rem,3.9vw,4.2rem)] sm:mt-6"
              aria-hidden="true"
            >
              {secondLines.map(line => (
                <span key={line} className="block whitespace-nowrap">{line}</span>
              ))}
            </motion.span>
          )}
        </h2>
        <motion.div style={{ opacity: endOpacity, x: motionOn ? endX : 0 }} className="flex flex-col items-center sm:items-start">
          <p className="mt-8 flex items-center gap-3 font-display text-2xl italic text-gold sm:text-3xl">
            <span aria-hidden="true" className="h-px w-10 bg-gold/70" />
            Junior Silva
          </p>
          <a
            href="#contato"
            className="mt-6 inline-flex items-center gap-2 rounded-full border border-gold/60 px-6 py-3 text-sm font-semibold text-stone transition hover:border-gold hover:bg-gold hover:text-black"
          >
            Falar com o Junior
            <Icon name="down" className="h-4 w-4" />
          </a>
        </motion.div>
      </div>
    </motion.div>
  )
}

function Hud({ progress }) {
  const [active, setActive] = useState(0)
  const [depth, setDepth] = useState(0)
  const width = useTransform(progress, [0, 1], ['0%', '100%'])

  useMotionValueEvent(progress, 'change', value => {
    const index = SCENES.findIndex(scene => value < scene.end)
    setActive(index === -1 ? SCENES.length - 1 : index)
    setDepth(Math.round(value * 100))
  })

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 px-5 pb-5 lg:px-10 lg:pb-7">
      <div className="mb-3 h-px w-full bg-white/15">
        <motion.div className="h-px bg-accent" style={{ width }} />
      </div>
      <div className="flex items-center justify-between gap-4 text-[10px] uppercase tracking-[0.26em] text-muted sm:text-[11px]">
        <ol className="flex gap-4 sm:gap-7">
          {SCENES.map((scene, index) => (
            <li key={scene.id} className={index === active ? 'text-paper' : ''}>
              <span className={index === active ? 'text-accent' : ''}>{scene.id}</span>{' '}
              <span className={index === active ? '' : 'hidden sm:inline'}>{scene.name}</span>
            </li>
          ))}
        </ol>
        <p className="tabular-nums">
          Profundidade <span className="text-paper">{String(depth).padStart(3, '0')}</span>
        </p>
      </div>
    </div>
  )
}

function Journey({ canvasRef, motionOn }) {
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })

  useMotionValueEvent(scrollYProgress, 'change', value => {
    canvasRef.current?.setProgress(value)
  })

  return (
    <section id="viagem" ref={ref} className="relative h-[1000vh]" aria-label="Viagem">
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <div className="journey-scrim" aria-hidden="true" />
        <Opening progress={scrollYProgress} motionOn={motionOn} />
        {CHAPTERS.map(chapter => (
          <ChapterOverlay key={chapter.scene} chapter={chapter} progress={scrollYProgress} motionOn={motionOn} />
        ))}
        <WarWorld progress={scrollYProgress} motionOn={motionOn} />
        <Hud progress={scrollYProgress} />
      </div>
    </section>
  )
}

function Contact() {
  return (
    <section id="contato" className="relative z-10 flex min-h-[100svh] items-center px-5 py-28 lg:px-10">
      <div className="mx-auto w-full max-w-[1100px] text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.34em] text-accent">Contato</p>
        <h2 className="mt-6 font-display text-[clamp(3rem,8vw,7.5rem)] font-normal leading-[0.92] tracking-[-0.03em] text-paper">
          {BRAND.name}
        </h2>
        <p className="mx-auto mt-6 max-w-2xl text-lg leading-8 text-paper2 sm:text-xl sm:leading-9">
          Desenvolvedor Front-end React júnior, disponível para vaga e estágio. Também topo freelas
          de landing page e dashboard. Respondo por WhatsApp ou e-mail.
        </p>

        <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <a
            href={BRAND.whatsapp}
            target="_blank"
            rel="noreferrer"
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-accent px-7 py-4 text-sm font-semibold text-ink shadow-[0_18px_60px_rgba(255,122,61,.3)] transition hover:bg-accent2 sm:w-auto"
          >
            <Icon name="whatsapp" className="h-5 w-5" />
            Chamar no WhatsApp
          </a>
          <a
            href={`mailto:${BRAND.email}`}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-white/20 bg-ink/60 px-7 py-4 text-sm font-semibold text-paper transition hover:border-accent hover:text-accent sm:w-auto"
          >
            <Icon name="mail" className="h-5 w-5" />
            {BRAND.email}
          </a>
        </div>

        <ContactIcons className="mt-8 justify-center" />
      </div>
    </section>
  )
}

// Relevo das letras de pedra: luz de cima à esquerda, sombra nas bordas e brilho no ouro.
function StoneReliefFilter() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true" focusable="false">
      <filter id="stone-relief" x="-5%" y="-10%" width="110%" height="120%" colorInterpolationFilters="sRGB">
        <feGaussianBlur in="SourceAlpha" stdDeviation="1.6" result="blur" />
        <feDiffuseLighting in="blur" surfaceScale="3.2" diffuseConstant="1.12" lightingColor="#ffffff" result="diffuse">
          <feDistantLight azimuth="225" elevation="52" />
        </feDiffuseLighting>
        <feSpecularLighting in="blur" surfaceScale="3.2" specularConstant="0.8" specularExponent="24" lightingColor="#fff1cf" result="spec">
          <feDistantLight azimuth="225" elevation="40" />
        </feSpecularLighting>
        <feComposite in="SourceGraphic" in2="diffuse" operator="arithmetic" k1="1.08" result="lit" />
        <feComposite in="spec" in2="SourceAlpha" operator="in" result="specIn" />
        <feComposite in="lit" in2="specIn" operator="arithmetic" k2="1" k3="0.45" result="shaded" />
        <feComposite in="shaded" in2="SourceAlpha" operator="in" />
      </filter>
    </svg>
  )
}

/* --------------------------------------------------------------- app ---- */

export default function App() {
  const prefersReducedMotion = useReducedMotion()
  const isCompactViewport = useMedia('(max-width: 767px)')
  const [mode] = useState(() => forcedFx ?? clampAutoMode(getInitialAutoMode()))
  const profile = useMemo(
    () =>
      getPerformanceProfile(mode, {
        prefersReducedMotion: prefersReducedMotion && !forcedFx,
        isCompactViewport,
      }),
    [mode, prefersReducedMotion, isCompactViewport],
  )
  const canvasRef = useRef(null)

  // Rolagem suave (Lenis) na roda do mouse e no trackpad. No toque fica a rolagem nativa do
  // celular, que já tem inércia própria. Quem pede menos movimento fica sem nada disso.
  useEffect(() => {
    if (!profile.motionEnabled) return undefined
    const lenis = new Lenis({
      lerp: 0.085,
      smoothWheel: true,
      syncTouch: false,
      autoRaf: true,
      anchors: { offset: -88 },
    })
    return () => lenis.destroy()
  }, [profile.motionEnabled])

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
        href="#contato"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-ink"
      >
        Pular para o contato
      </a>

      <StoneReliefFilter />
      <JourneyCanvas ref={canvasRef} tier={profile.key} animate={profile.motionEnabled} />
      <Header />

      <main className="relative z-10 text-paper antialiased">
        <Journey canvasRef={canvasRef} motionOn={profile.motionEnabled} />
        <Contact />
      </main>

      <footer className="relative z-10 border-t border-white/10 bg-ink/85 px-5 py-6 lg:px-10">
        <div className="mx-auto flex max-w-[1500px] flex-col gap-3 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>
            &copy; {new Date().getFullYear()} {BRAND.name}
          </p>
          <p>Feito com React e WebGL puro, sem biblioteca 3D.</p>
        </div>
      </footer>

      {showPerfOverlay && <PerfOverlay />}
    </PerformanceProfileContext.Provider>
  )
}
