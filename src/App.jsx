import { useEffect, useMemo, useRef, useState } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import BrandMark from './components/BrandMark.jsx'
import BlackHoleBackground from './components/BlackHoleBackground.jsx'
import GravityCursor from './components/GravityCursor.jsx'
import PerformanceModeToggle, { usePerformanceMode } from './components/PerformanceModeToggle.jsx'
import ProjectMockup from './components/ProjectMockup.jsx'
import SpatialSection from './components/SpatialSection.jsx'
import PerfOverlay from './components/PerfOverlay.jsx'
import {
  PerformanceProfileContext,
  getPerformanceProfile,
  usePerformanceProfile,
} from './lib/performance.js'
import { useSpatialJourney } from './lib/useSpatialJourney.js'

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

const nav = [
  ['Projetos', '#work'],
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
    title: 'Responsivo e leve',
    text: 'Layout pensado para celular e um modo de performance que reduz efeitos em aparelhos fracos e respeita quem prefere menos movimento.',
  },
]

const milestones = [
  ['01', 'Março 2026', 'Início em Análise e Desenvolvimento de Sistemas com foco em web. Estudo virando projeto publicado.'],
  ['02', 'RetailFlow', 'Dashboard SaaS com CRUD de clientes e pedidos, filtros, financeiro e relatórios, no ar na Vercel.'],
  ['03', 'BarberFlow', 'Landing comercial e painel administrativo em Next.js, TypeScript, React Hook Form e Zod.'],
  ['04', 'Princessmel', 'Landing editorial para uma microempresa de moda, com contato direto por WhatsApp.'],
  ['05', 'Jarvis', 'Laboratório de IA aplicada: agentes para geração de código, QA e validação visual de interfaces.'],
]

const projects = [
  {
    slug: 'retailflow',
    label: 'SaaS demo',
    title: 'RetailFlow Dashboard',
    status: 'No ar',
    text: 'Dashboard para pequenos negócios com clientes, pedidos, financeiro e relatórios, desenhado para funcionar como produto real.',
    highlights: ['CRUD de clientes e pedidos', 'Filtros, tabelas e métricas', 'Financeiro e relatórios'],
    tags: ['React', 'Dashboard', 'CRUD', 'Vercel'],
    demo: 'https://retailflow-dashboard.vercel.app',
    repo: 'https://github.com/Juniorsilva-tech/retailflow-dashboard',
    screenshots: [
      '/retailflow/retailflow-dashboard-01.png',
      '/retailflow/retailflow-dashboard-02.png',
      '/retailflow/retailflow-dashboard-03.png',
      '/retailflow/retailflow-dashboard-04.png',
      '/retailflow/retailflow-dashboard-05.png',
    ],
  },
  {
    slug: 'barberflow',
    label: 'Produto web',
    title: 'BarberFlow',
    status: 'Código aberto',
    text: 'Sistema para barbearias com landing comercial e painel administrativo: agenda do dia, clientes com busca e filtros, serviços e gráficos.',
    highlights: ['Next.js App Router e TypeScript', 'Formulário com React Hook Form e Zod', 'Painel responsivo com Recharts'],
    tags: ['Next.js', 'TypeScript', 'Zod', 'Recharts'],
    repo: 'https://github.com/Juniorsilva-tech/BarberFlow',
  },
  {
    slug: 'princessmel',
    label: 'Landing editorial',
    title: 'Princessmel',
    status: 'Em construção',
    text: 'Landing para uma microempresa de moda cristã, com categorias, coleção em destaque e contato direto por WhatsApp e Instagram.',
    highlights: ['Next.js e TypeScript', 'Direção visual editorial', 'Conversão por WhatsApp'],
    tags: ['Landing Page', 'Next.js', 'UI Editorial', 'WhatsApp'],
    repo: 'https://github.com/Juniorsilva-tech/Princessmel-boutique',
  },
  {
    slug: 'jarvis',
    label: 'Laboratório de IA',
    title: 'Jarvis AI Assist',
    status: 'Experimental',
    text: 'Estudo de agentes que colaboram no desenvolvimento: geração de código, QA automatizado e validação visual de interfaces.',
    highlights: ['Python e Flask', 'Playwright para QA visual', 'Arquitetura multiagente'],
    tags: ['Python', 'Automação', 'QA Visual', 'IA'],
    repo: 'https://github.com/Juniorsilva-tech/Jarvis-Ia-assist',
  },
]

const stackGroups = [
  ['Front-end', ['React', 'Next.js', 'TypeScript', 'JavaScript', 'Tailwind CSS']],
  ['Interface e motion', ['Framer Motion', 'Recharts', 'Lucide', 'Componentes no padrão shadcn/ui']],
  ['Formulários e dados', ['React Hook Form', 'Zod', 'CRUD com filtros e tabelas']],
  ['Entrega', ['Git e GitHub', 'Vite', 'Vercel']],
  ['Além do front', ['Python', 'Flask', 'Playwright']],
]

const SCENES = {
  hero: {
    sceneKey: 'hero',
    direction: 'left',
    accent: 'rgba(199, 161, 90, 0.18)',
    secondary: 'rgba(110, 68, 42, 0.16)',
    gridLine: 'rgba(199, 161, 90, 0.08)',
    gridGlow: 'rgba(199, 161, 90, 0.2)',
    highlightX: '76%',
    highlightY: '16%',
    cameraX: '-28px',
    cameraY: '-12px',
    cameraScale: '1.006',
    gradientAngle: '118deg',
    dissolveAngle: '128deg',
    background:
      'linear-gradient(122deg, #050505 0%, #080706 34%, #14100d 63%, #050505 100%)',
    mesh:
      'radial-gradient(circle at 74% 16%, rgba(199,161,90,0.18), transparent 30%), radial-gradient(circle at 18% 84%, rgba(155,94,50,0.15), transparent 28%), linear-gradient(180deg, rgba(255,255,255,0.02), transparent 54%)',
    grid:
      'linear-gradient(rgba(199,161,90,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(199,161,90,0.05) 1px, transparent 1px)',
  },
  manifesto: {
    sceneKey: 'manifesto',
    direction: 'right',
    accent: 'rgba(214, 174, 118, 0.16)',
    secondary: 'rgba(244, 239, 231, 0.08)',
    gridLine: 'rgba(244, 239, 231, 0.05)',
    gridGlow: 'rgba(214, 174, 118, 0.18)',
    highlightX: '26%',
    highlightY: '28%',
    cameraX: '22px',
    cameraY: '-6px',
    cameraScale: '1.003',
    gradientAngle: '244deg',
    dissolveAngle: '236deg',
    background:
      'linear-gradient(132deg, #050505 0%, #120f0b 28%, #1a140e 56%, #070707 100%)',
    mesh:
      'radial-gradient(circle at 28% 24%, rgba(214,174,118,0.18), transparent 28%), radial-gradient(circle at 78% 76%, rgba(244,239,231,0.08), transparent 32%)',
    grid:
      'linear-gradient(rgba(244,239,231,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(214,174,118,0.04) 1px, transparent 1px)',
  },
  journey: {
    sceneKey: 'journey',
    direction: 'center',
    accent: 'rgba(165, 112, 68, 0.16)',
    secondary: 'rgba(244, 239, 231, 0.06)',
    gridLine: 'rgba(185, 139, 93, 0.05)',
    gridGlow: 'rgba(165, 112, 68, 0.16)',
    highlightX: '50%',
    highlightY: '18%',
    cameraX: '0px',
    cameraY: '-10px',
    cameraScale: '1.004',
    gradientAngle: '180deg',
    dissolveAngle: '180deg',
    background:
      'linear-gradient(145deg, #060606 0%, #0d0a08 25%, #19120d 58%, #070707 100%)',
    mesh:
      'radial-gradient(circle at 50% 18%, rgba(165,112,68,0.18), transparent 30%), radial-gradient(circle at 14% 72%, rgba(244,239,231,0.06), transparent 22%), radial-gradient(circle at 86% 72%, rgba(122,84,46,0.12), transparent 26%)',
    grid:
      'linear-gradient(rgba(185,139,93,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(185,139,93,0.05) 1px, transparent 1px)',
  },
  work: {
    sceneKey: 'work',
    direction: 'right',
    accent: 'rgba(87, 125, 214, 0.14)',
    secondary: 'rgba(20, 39, 76, 0.14)',
    gridLine: 'rgba(121, 164, 255, 0.04)',
    gridGlow: 'rgba(87, 125, 214, 0.14)',
    highlightX: '72%',
    highlightY: '18%',
    cameraX: '18px',
    cameraY: '-10px',
    cameraScale: '1.004',
    gradientAngle: '238deg',
    dissolveAngle: '230deg',
    background:
      'linear-gradient(138deg, #050608 0%, #0a111d 28%, #111b2a 58%, #060709 100%)',
    mesh:
      'radial-gradient(circle at 76% 18%, rgba(87,125,214,0.22), transparent 28%), radial-gradient(circle at 20% 80%, rgba(26,53,102,0.18), transparent 30%), linear-gradient(180deg, rgba(255,255,255,0.015), transparent 56%)',
    grid:
      'linear-gradient(rgba(121,164,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(121,164,255,0.05) 1px, transparent 1px)',
  },
  professional: {
    sceneKey: 'professional',
    direction: 'left',
    accent: 'rgba(199, 161, 90, 0.14)',
    secondary: 'rgba(244, 239, 231, 0.07)',
    gridLine: 'rgba(199, 161, 90, 0.04)',
    gridGlow: 'rgba(199, 161, 90, 0.16)',
    highlightX: '24%',
    highlightY: '24%',
    cameraX: '-18px',
    cameraY: '-6px',
    cameraScale: '1.002',
    gradientAngle: '118deg',
    dissolveAngle: '122deg',
    background:
      'linear-gradient(140deg, #050505 0%, #0a0907 24%, #141210 52%, #050505 100%)',
    mesh:
      'radial-gradient(circle at 22% 24%, rgba(199,161,90,0.16), transparent 26%), radial-gradient(circle at 82% 74%, rgba(244,239,231,0.05), transparent 30%)',
    grid:
      'linear-gradient(rgba(199,161,90,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(199,161,90,0.03) 1px, transparent 1px)',
  },
  process: {
    sceneKey: 'process',
    direction: 'center',
    accent: 'rgba(98, 122, 140, 0.14)',
    secondary: 'rgba(44, 56, 69, 0.18)',
    gridLine: 'rgba(98, 122, 140, 0.05)',
    gridGlow: 'rgba(98, 122, 140, 0.14)',
    highlightX: '50%',
    highlightY: '20%',
    cameraX: '0px',
    cameraY: '-16px',
    cameraScale: '1.006',
    gradientAngle: '180deg',
    dissolveAngle: '186deg',
    background:
      'linear-gradient(142deg, #050505 0%, #090c10 24%, #12171d 56%, #050505 100%)',
    mesh:
      'radial-gradient(circle at 50% 18%, rgba(98,122,140,0.16), transparent 28%), radial-gradient(circle at 18% 82%, rgba(55,74,95,0.14), transparent 24%), radial-gradient(circle at 82% 80%, rgba(244,239,231,0.05), transparent 22%)',
    grid:
      'linear-gradient(rgba(98,122,140,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(98,122,140,0.04) 1px, transparent 1px)',
  },
  contact: {
    sceneKey: 'contact',
    direction: 'right',
    accent: 'rgba(214, 180, 122, 0.2)',
    secondary: 'rgba(244, 239, 231, 0.08)',
    gridLine: 'rgba(214, 180, 122, 0.05)',
    gridGlow: 'rgba(214, 180, 122, 0.18)',
    highlightX: '66%',
    highlightY: '18%',
    cameraX: '18px',
    cameraY: '-10px',
    cameraScale: '1.004',
    gradientAngle: '238deg',
    dissolveAngle: '238deg',
    background:
      'linear-gradient(138deg, #050505 0%, #0d0a08 26%, #17110c 58%, #050505 100%)',
    mesh:
      'radial-gradient(circle at 68% 18%, rgba(214,180,122,0.22), transparent 30%), radial-gradient(circle at 28% 82%, rgba(244,239,231,0.06), transparent 26%)',
    grid:
      'linear-gradient(rgba(214,180,122,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(214,180,122,0.04) 1px, transparent 1px)',
  },
}

const PROJECT_TONES = {
  princessmel: {
    '--project-accent': 'rgba(214, 176, 122, 0.18)',
    '--project-secondary': 'rgba(132, 89, 48, 0.14)',
    '--project-tint': 'rgba(99, 63, 32, 0.1)',
    '--project-outline': 'rgba(244, 223, 190, 0.08)',
  },
  retailflow: {
    '--project-accent': 'rgba(93, 140, 255, 0.2)',
    '--project-secondary': 'rgba(23, 51, 109, 0.18)',
    '--project-tint': 'rgba(13, 26, 48, 0.14)',
    '--project-outline': 'rgba(127, 170, 255, 0.1)',
  },
  barberflow: {
    '--project-accent': 'rgba(199, 161, 90, 0.16)',
    '--project-secondary': 'rgba(70, 48, 30, 0.18)',
    '--project-tint': 'rgba(30, 22, 14, 0.16)',
    '--project-outline': 'rgba(230, 200, 141, 0.1)',
  },
  jarvis: {
    '--project-accent': 'rgba(133, 152, 160, 0.12)',
    '--project-secondary': 'rgba(40, 51, 58, 0.16)',
    '--project-tint': 'rgba(11, 14, 17, 0.24)',
    '--project-outline': 'rgba(166, 178, 185, 0.08)',
  },
}

function useCompactViewport() {
  const [isCompactViewport, setIsCompactViewport] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return undefined

    const media = window.matchMedia('(max-width: 767px)')
    const syncViewport = () => setIsCompactViewport(media.matches)

    syncViewport()
    media.addEventListener('change', syncViewport)

    return () => media.removeEventListener('change', syncViewport)
  }, [])

  return isCompactViewport
}

function getSceneVariants(type, intensity = 1) {
  const yDepth = Math.round(22 * intensity)
  const yRise = Math.round(28 * intensity)
  const xShift = Math.round(30 * intensity)
  const yFinal = Math.round(18 * intensity)

  return {
    depth: {
      hidden: { opacity: 0, y: yDepth, scale: 0.985 },
      visible: { opacity: 1, y: 0, scale: 1 },
    },
    rise: {
      hidden: { opacity: 0, y: yRise },
      visible: { opacity: 1, y: 0 },
    },
    left: {
      hidden: { opacity: 0, x: xShift, scale: 0.992 },
      visible: { opacity: 1, x: 0, scale: 1 },
    },
    expand: {
      hidden: { opacity: 0, scale: 0.985 },
      visible: { opacity: 1, scale: 1 },
    },
    final: {
      hidden: { opacity: 0, y: yFinal, scale: 0.988 },
      visible: { opacity: 1, y: 0, scale: 1 },
    },
  }[type]
}

function Scene({ type = 'rise', children, className = '', delay = 0 }) {
  const performance = usePerformanceProfile()

  if (!performance.motionEnabled) {
    return <div className={className}>{children}</div>
  }

  return (
    <motion.div
      variants={getSceneVariants(type, performance.key === 'high' ? 1 : 0.76)}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: performance.viewportAmount, margin: '-80px' }}
      transition={{
        duration: performance.sceneDuration,
        delay: delay * performance.sceneDelayFactor,
        ease: [0.16, 1, 0.3, 1],
      }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

function Icon({ name, className = '' }) {
  const icons = {
    arrow: ['M5 12h14', 'M13 5l7 7-7 7'],
    menu: ['M4 6h16', 'M4 12h16', 'M4 18h16'],
    close: ['M6 6l12 12', 'M18 6L6 18'],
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
      {(icons[name] || icons.arrow).map((path, index) => (
        <path key={index} d={path} />
      ))}
    </svg>
  )
}

function Button({ href, children, secondary = false }) {
  const isExternal = href?.startsWith('http')

  return (
    <a
      href={href}
      target={isExternal ? '_blank' : undefined}
      rel={isExternal ? 'noreferrer' : undefined}
      data-cursor="active"
      className={`group inline-flex w-full items-center justify-center gap-2 rounded-full px-6 py-4 text-sm font-semibold transition duration-300 sm:w-auto ${
        secondary
          ? 'border border-[#f4efe7]/10 bg-[#080807]/55 text-[#f4efe7] hover:border-[#c7a15a]/40 hover:bg-[#c7a15a]/8'
          : 'bg-[#c7a15a] text-[#080807] shadow-[0_20px_90px_rgba(199,161,90,.18)] hover:bg-[#f4efe7]'
      }`}
    >
      {children}
      <Icon name="arrow" className="h-4 w-4 transition group-hover:translate-x-1" />
    </a>
  )
}

function Header() {
  const [open, setOpen] = useState(false)

  return (
    <header className="fixed left-0 right-0 top-0 z-50 border-b border-[#f4efe7]/10 bg-[#050505]/96 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1500px] items-center justify-between gap-3 px-5 py-4 lg:px-8">
        <a href="#top" className="flex min-w-0 items-center gap-3" data-cursor="active">
          <BrandMark />

          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-[#f4efe7]">{BRAND.name}</p>
            <p className="mt-1 truncate text-[10px] uppercase tracking-[0.26em] text-[#a89f91]">
              {BRAND.signature}
            </p>
          </div>
        </a>

        <nav aria-label="Principal" className="hidden items-center gap-1 rounded-full border border-[#f4efe7]/10 bg-[#f4efe7]/5 p-1 md:flex">
          {nav.map(([label, href]) => (
            <a
              key={href}
              href={href}
              data-cursor="active"
              className="rounded-full px-4 py-2 text-xs font-semibold text-[#a89f91] transition hover:bg-[#c7a15a]/10 hover:text-[#f4efe7]"
            >
              {label}
            </a>
          ))}
        </nav>

        <a
          href={BRAND.whatsapp}
          target="_blank"
          rel="noreferrer"
          data-cursor="active"
          className="hidden rounded-full bg-[#c7a15a] px-5 py-2.5 text-xs font-semibold text-[#080807] transition hover:bg-[#f4efe7] md:inline-flex"
        >
          Falar comigo
        </a>

        <button
          type="button"
          onClick={() => setOpen(current => !current)}
          className="rounded-full border border-[#f4efe7]/10 bg-[#f4efe7]/5 p-2 md:hidden"
          aria-label="Abrir menu"
          aria-expanded={open}
        >
          <Icon name={open ? 'close' : 'menu'} className="h-5 w-5" />
        </button>
      </div>

      {open && (
        <div className="border-t border-[#f4efe7]/10 bg-[#080807]/98 px-5 py-4 md:hidden">
          {nav.map(([label, href]) => (
            <a
              key={href}
              href={href}
              onClick={() => setOpen(false)}
              className="mb-2 block rounded-2xl bg-[#f4efe7]/5 px-4 py-3 text-sm font-semibold text-[#f4efe7]"
            >
              {label}
            </a>
          ))}

          <a
            href={BRAND.whatsapp}
            target="_blank"
            rel="noreferrer"
            className="mt-4 inline-flex w-full items-center justify-center rounded-2xl bg-[#c7a15a] px-4 py-3 text-sm font-semibold text-[#080807]"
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
    <SpatialSection
      id="top"
      scene={SCENES.hero}
      className="relative z-10 min-h-screen overflow-hidden px-5 pb-16 pt-24 sm:pt-28 lg:px-8"
      shellClassName="forge-scene-focus"
    >
      <div className="forge-depth-stage relative z-10 mx-auto grid min-h-[calc(100vh-6.5rem)] max-w-[1500px] items-center gap-10 lg:min-h-[calc(100vh-7rem)] lg:grid-cols-[1.15fr_0.85fr] lg:gap-12">
        <Scene type="depth" className="relative z-10">
          <div className="relative z-10 max-w-[680px]">
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#c7a15a]/30 bg-[#c7a15a]/10 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#e6c88d] sm:text-xs">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#7fd18b] opacity-60 motion-reduce:animate-none" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#7fd18b]" />
              </span>
              Disponível para Front-end React Júnior e estágio
            </p>

            <h1 className="max-w-[18ch] font-[Syne] text-[clamp(2.1rem,3.7vw,4.2rem)] font-bold leading-[1.04] tracking-[-0.04em] text-[#f4efe7]">
              Front-end React júnior que já entrega projeto <span className="text-[#c7a15a]">no ar</span>.
            </h1>

            <p className="mt-6 max-w-2xl text-base leading-8 text-[#d8d0c3] sm:mt-8 sm:text-lg md:text-xl md:leading-9">
              Sou {BRAND.signature}, estudante de Análise e Desenvolvimento de Sistemas. Construo
              dashboards, landing pages e sistemas web com React, Next.js, TypeScript e Tailwind, e
              publico o código para você avaliar antes da entrevista.
            </p>

            <dl className="mt-8 grid grid-cols-3 gap-2 sm:gap-3">
              {heroProof.map(([value, label]) => (
                <div
                  key={label}
                  className="rounded-2xl border border-[#f4efe7]/10 bg-[#0b0a08]/70 px-3 py-4 sm:px-4"
                >
                  <dt className="sr-only">{label}</dt>
                  <dd className="font-[Syne] text-2xl font-extrabold tracking-[-0.04em] text-[#f4efe7] sm:text-3xl">
                    {value}
                  </dd>
                  <dd className="mt-1 text-[11px] leading-4 text-[#a89f91] sm:text-xs">{label}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:gap-4">
              <Button href={BRAND.whatsapp}>Chamar no WhatsApp</Button>
              <Button href="#work" secondary>
                Ver projetos
              </Button>
            </div>

            <p className="mt-5 text-sm text-[#8f877b]">
              Prefere e-mail?{' '}
              <a
                href={`mailto:${BRAND.email}`}
                className="font-semibold text-[#d8d0c3] underline decoration-[#c7a15a]/50 underline-offset-4 hover:text-[#f4efe7]"
              >
                {BRAND.email}
              </a>
            </p>
          </div>
        </Scene>

        <Scene type="left" delay={0.12} className="relative z-10">
          <div className="relative ml-auto w-full max-w-[520px]">
            <div className="absolute -inset-4 rounded-[2.5rem] bg-[#c7a15a]/8 blur-[52px] sm:-inset-8 sm:rounded-[3rem]" />

            <div className="relative overflow-hidden rounded-[3rem] border border-[#f4efe7]/10 bg-[#0b0a08]/70 p-3 shadow-[0_50px_160px_rgba(0,0,0,.55)]">
              <img
                src="/forge-portrait.jpg"
                alt={`Foto de ${BRAND.signature}`}
                width="1200"
                height="1600"
                fetchpriority="high"
                decoding="async"
                className="h-[380px] w-full rounded-[2.2rem] object-cover object-[50%_20%] saturate-[.85] contrast-[1.08] brightness-[.8] sm:h-[520px] sm:rounded-[2.4rem] lg:h-[600px]"
              />

              <div className="absolute inset-3 rounded-[2.2rem] bg-[linear-gradient(180deg,transparent_35%,rgba(5,5,5,.92)_100%)] sm:rounded-[2.4rem]" />

              <div className="absolute bottom-5 left-5 right-5 rounded-[1.6rem] border border-[#f4efe7]/10 bg-[#050505]/82 p-4 sm:bottom-8 sm:left-8 sm:right-8 sm:rounded-3xl sm:p-5">
                <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[#c7a15a]">
                  {BRAND.signature}
                </p>
                <p className="mt-2 text-sm leading-6 text-[#d8d0c3]">
                  {BRAND.role} · estudante de ADS · React, Next.js e TypeScript.
                </p>
              </div>
            </div>
          </div>
        </Scene>
      </div>
    </SpatialSection>
  )
}

function SectionTitle({ eyebrow, title, text, type = 'rise' }) {
  return (
    <Scene type={type} className="mb-14 grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-end">
      <div>
        <p className="mb-4 text-xs font-semibold uppercase tracking-[0.35em] text-[#c7a15a]">
          {eyebrow}
        </p>
        <h2 className="max-w-4xl font-[Syne] text-4xl font-semibold leading-[0.98] tracking-[-0.055em] text-[#f4efe7] md:text-6xl">
          {title}
        </h2>
      </div>

      {text && <p className="max-w-2xl text-lg leading-8 text-[#a89f91]">{text}</p>}
    </Scene>
  )
}

function Work() {
  const performance = usePerformanceProfile()

  return (
    <div className="relative z-10 bg-[#050505]/80 backdrop-blur-[1px]">
      <SpatialSection
        id="work"
        scene={SCENES.work}
        className="mx-auto max-w-[1500px] scroll-mt-24 px-5 py-20 lg:px-8"
        shellClassName="forge-scene-focus"
      >
        <SectionTitle
          type="expand"
          eyebrow="Projetos"
          title="Projetos que você pode abrir agora."
          text="Cada card leva ao código no GitHub. O RetailFlow também está no ar para você navegar como usuário."
        />

        <div className="grid gap-8">
          {projects.map((project, index) => (
            <Scene
              key={project.title}
              type={index % 2 === 0 ? 'depth' : 'left'}
              delay={index * 0.08}
            >
              <motion.article
                whileHover={performance.hoverLift ? { y: -Math.max(2, performance.hoverLift - 2) } : undefined}
                data-cursor="active"
                style={PROJECT_TONES[project.slug] ?? PROJECT_TONES.jarvis}
                className="forge-emerge-card forge-project-storyboard overflow-hidden rounded-[2.3rem] border border-[#f4efe7]/10 bg-[#0b0a08]/88 p-3 shadow-[0_40px_140px_rgba(0,0,0,.45)] sm:rounded-[2.8rem] sm:p-4"
              >
                <div className="relative grid gap-8 rounded-[2rem] bg-gradient-to-br from-[#f4efe7]/[0.025] via-transparent to-transparent p-5 sm:rounded-[2.4rem] sm:p-7 md:p-10 lg:grid-cols-[0.95fr_1.05fr] lg:items-start lg:gap-12">
                  <div className="relative z-10">
                    <div className="flex flex-wrap items-center gap-3">
                      <p className="text-xs font-semibold uppercase tracking-[0.32em] text-[#c7a15a]">
                        {project.label}
                      </p>
                      <p className="inline-flex rounded-full border border-[#f4efe7]/10 bg-[#0f0f0e]/88 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#b7afa3]">
                        {project.status}
                      </p>
                    </div>

                    <h3 className="mt-4 font-[Syne] text-[2.4rem] font-semibold leading-none tracking-[-0.06em] text-[#f4efe7] md:text-6xl">
                      {project.title}
                    </h3>

                    <p className="mt-6 max-w-[52ch] text-base leading-8 text-[#c9c1b4] md:text-lg">
                      {project.text}
                    </p>

                    <ul className="mt-6 grid gap-2.5">
                      {project.highlights.map(item => (
                        <li key={item} className="flex items-start gap-3 text-sm leading-6 text-[#d8d0c3]">
                          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#c7a15a]" aria-hidden="true" />
                          {item}
                        </li>
                      ))}
                    </ul>

                    <div className="mt-6 flex flex-wrap gap-2.5">
                      {project.tags.map(tag => (
                        <span
                          key={tag}
                          className="rounded-full border border-[#f4efe7]/10 bg-[#f4efe7]/[0.04] px-3.5 py-1.5 text-[11px] font-semibold text-[#d8d0c3]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>

                    <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                      {project.demo && <Button href={project.demo}>Abrir o projeto no ar</Button>}
                      {project.repo && (
                        <Button href={project.repo} secondary={Boolean(project.demo)}>
                          Ver o código
                        </Button>
                      )}
                    </div>
                  </div>

                  <ProjectMockup index={index} project={project} />
                </div>
              </motion.article>
            </Scene>
          ))}
        </div>
      </SpatialSection>
    </div>
  )
}

function ValueSection() {
  return (
    <div className="relative z-10 bg-[#050505]/80 backdrop-blur-[1px]">
      <SpatialSection
        id="valor"
        scene={SCENES.manifesto}
        className="mx-auto max-w-[1500px] scroll-mt-24 px-5 py-20 lg:px-8"
        shellClassName="forge-scene-focus"
      >
        <SectionTitle
          type="depth"
          eyebrow="Por que me chamar"
          title="O que o seu time ganha com um júnior que já publica."
          text="Contratar júnior é apostar em quem aprende rápido e entrega com pouca supervisão. Aqui está o que dá para conferir hoje, sem precisar acreditar na minha palavra."
        />

        <div className="grid gap-4 sm:grid-cols-2">
          {valuePoints.map((point, index) => (
            <Scene key={point.title} type="rise" delay={index * 0.05}>
              <article className="h-full rounded-[2rem] border border-[#f4efe7]/10 bg-[#0b0a08]/88 p-7 md:p-9">
                <p className="font-[Syne] text-sm font-bold text-[#c7a15a]">
                  {String(index + 1).padStart(2, '0')}
                </p>
                <h3 className="mt-4 font-[Syne] text-2xl font-semibold tracking-[-0.04em] text-[#f4efe7] md:text-3xl">
                  {point.title}
                </h3>
                <p className="mt-4 text-base leading-7 text-[#a89f91]">{point.text}</p>
              </article>
            </Scene>
          ))}
        </div>

        <Scene type="rise">
          <div className="mt-10 flex flex-col items-start gap-5 rounded-[2rem] border border-[#c7a15a]/25 bg-[#c7a15a]/[0.06] p-7 md:flex-row md:items-center md:justify-between md:p-9">
            <p className="max-w-2xl text-lg leading-8 text-[#f4efe7]">
              Está com uma vaga aberta de Front-end? Uma mensagem basta para marcarmos uma conversa.
            </p>
            <Button href={BRAND.whatsapp}>Falar comigo agora</Button>
          </div>
        </Scene>
      </SpatialSection>
    </div>
  )
}

function MilestoneCard({ number, time, text, fixedWidth = false }) {
  return (
    <article
      style={fixedWidth ? { width: 360, flexShrink: 0 } : undefined}
      className="forge-emerge-card forge-scene-focus relative rounded-[1.6rem] border border-[#f4efe7]/10 bg-[#0c0b09]/88 p-6 shadow-[0_40px_140px_rgba(0,0,0,.42)] lg:h-[300px]"
    >
      <p className="font-[Syne] text-[3.5rem] font-extrabold leading-none tracking-[-0.12em] text-[#c7a15a]/25">
        {number}
      </p>
      <p className="mt-4 text-xs font-semibold uppercase tracking-[0.32em] text-[#c7a15a]">{time}</p>
      <p className="mt-5 text-base leading-8 text-[#a89f91]">{text}</p>
    </article>
  )
}

function JourneyScene({ pinned }) {
  const containerRef = useRef(null)
  const trackRef = useRef(null)
  const [distance, setDistance] = useState(0)
  const { scrollYProgress } = useScroll({ target: containerRef, offset: ['start start', 'end end'] })
  const x = useTransform(scrollYProgress, [0.08, 0.92], [0, -distance])

  useEffect(() => {
    if (!pinned) return undefined

    const measure = () => {
      const track = trackRef.current
      if (!track) return
      const available = track.parentElement?.clientWidth ?? window.innerWidth
      setDistance(Math.max(0, track.scrollWidth - available + 40))
    }

    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [pinned])

  const title = (
    <SectionTitle
      type="left"
      eyebrow="Trajetória"
      title="Do primeiro estudo ao projeto no ar."
      text={null}
    />
  )

  if (!pinned) {
    return (
      <div id="journey" className="relative z-10 scroll-mt-24 bg-[#050505]/75">
        <SpatialSection
          scene={SCENES.journey}
          className="mx-auto max-w-[1500px] px-5 py-20 lg:px-8"
          shellClassName="forge-scene-focus"
        >
          {title}
          <ol className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {milestones.map(([number, time, text]) => (
              <li key={time}>
                <MilestoneCard number={number} time={time} text={text} />
              </li>
            ))}
          </ol>
        </SpatialSection>
      </div>
    )
  }

  return (
    <div
      ref={containerRef}
      id="journey"
      style={{ height: '240vh', position: 'relative', zIndex: 10, backgroundColor: 'rgba(5,5,5,0.75)' }}
    >
      <div style={{ position: 'sticky', top: 0, height: '100vh', overflow: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <SpatialSection
          scene={SCENES.journey}
          className="h-full px-5 pt-24 lg:px-8"
          shellClassName="forge-scene-focus"
        >
          <div className="mb-10">{title}</div>

          <motion.ol
            ref={trackRef}
            style={{ x, display: 'flex', gap: '1.25rem', willChange: 'transform', width: 'max-content' }}
          >
            {milestones.map(([number, time, text]) => (
              <li key={time}>
                <MilestoneCard number={number} time={time} text={text} fixedWidth />
              </li>
            ))}
          </motion.ol>
        </SpatialSection>
      </div>
    </div>
  )
}

function StackSection() {
  return (
    <div className="relative z-10 bg-[#050505]/80 backdrop-blur-[1px]">
      <SpatialSection
        id="stack"
        scene={SCENES.professional}
        className="mx-auto max-w-[1500px] scroll-mt-24 px-5 py-20 lg:px-8"
        shellClassName="forge-scene-focus"
      >
        <SectionTitle
          type="left"
          eyebrow="Stack"
          title="Ferramentas que uso nos projetos acima."
          text="Nada aqui é lista de curso: cada item aparece em pelo menos um repositório público."
        />

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          {stackGroups.map(([group, items], index) => (
            <Scene key={group} type="rise" delay={index * 0.04}>
              <div className="h-full rounded-[1.6rem] border border-[#f4efe7]/10 bg-[#0b0a08]/88 p-6">
                <h3 className="text-xs font-semibold uppercase tracking-[0.28em] text-[#c7a15a]">{group}</h3>
                <ul className="mt-5 flex flex-wrap gap-2">
                  {items.map(item => (
                    <li
                      key={item}
                      className="rounded-full border border-[#f4efe7]/10 bg-[#f4efe7]/[0.04] px-3 py-1.5 text-xs font-semibold text-[#d8d0c3]"
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </Scene>
          ))}
        </div>
      </SpatialSection>
    </div>
  )
}

function Contact() {
  return (
    <div className="relative z-10 bg-[#050505]/80 backdrop-blur-[1px]">
      <SpatialSection
        id="contato"
        scene={SCENES.contact}
        className="mx-auto max-w-6xl scroll-mt-24 px-5 py-20 text-center lg:px-8"
        shellClassName="forge-scene-focus"
      >
        <Scene type="final">
          <div className="relative overflow-hidden rounded-[3rem] border border-[#f4efe7]/10 bg-[#0b0a08]/86 p-8 md:p-16">
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#c7a15a] to-transparent" />

            <p className="text-xs font-semibold uppercase tracking-[0.35em] text-[#c7a15a]">Próximo passo</p>
            <h2 className="mx-auto mt-6 max-w-4xl font-[Syne] text-4xl font-semibold tracking-[-0.06em] text-[#f4efe7] md:text-6xl">
              Tem uma vaga de Front-end React Júnior ou estágio? Vamos conversar.
            </h2>
            <p className="mx-auto mt-6 max-w-2xl text-lg leading-8 text-[#a89f91]">
              Também estou aberto a freelas de landing page e dashboard. Respondo por WhatsApp ou
              e-mail, e os repositórios estão abertos se você quiser avaliar antes.
            </p>

            <div className="mt-10 flex flex-col justify-center gap-4 sm:flex-row sm:flex-wrap">
              <Button href={BRAND.whatsapp}>Chamar no WhatsApp</Button>
              <Button href={`mailto:${BRAND.email}`} secondary>
                Enviar e-mail
              </Button>
              {BRAND.linkedin && (
                <Button href={BRAND.linkedin} secondary>
                  LinkedIn
                </Button>
              )}
              {BRAND.curriculo && (
                <Button href={BRAND.curriculo} secondary>
                  Baixar currículo
                </Button>
              )}
              <Button href={BRAND.github} secondary>
                GitHub
              </Button>
            </div>

            <p className="mt-8 text-sm text-[#8f877b]">
              E-mail direto:{' '}
              <a
                href={`mailto:${BRAND.email}`}
                className="font-semibold text-[#d8d0c3] underline decoration-[#c7a15a]/50 underline-offset-4 hover:text-[#f4efe7]"
              >
                {BRAND.email}
              </a>
            </p>
          </div>
        </Scene>
      </SpatialSection>
    </div>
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
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-[#f4efe7]/10 bg-[#050505]/95 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur-md transition-transform duration-300 md:hidden ${
        visible ? 'translate-y-0' : 'pointer-events-none translate-y-full'
      }`}
      aria-hidden={!visible}
    >
      <a
        href={BRAND.whatsapp}
        target="_blank"
        rel="noreferrer"
        tabIndex={visible ? 0 : -1}
        className="flex w-full items-center justify-center gap-2 rounded-full bg-[#c7a15a] px-5 py-3.5 text-sm font-semibold text-[#080807]"
      >
        Chamar no WhatsApp
        <Icon name="arrow" className="h-4 w-4" />
      </a>
    </div>
  )
}

const showPerfOverlay =
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('perf')

function AppShell() {
  const { mode, setMode, resolvedMode } = usePerformanceMode()
  const prefersReducedMotion = useReducedMotion()
  const isCompactViewport = useCompactViewport()
  const [, setActiveSceneKey] = useState('hero')
  const performanceProfile = useMemo(
    () =>
      getPerformanceProfile(resolvedMode, {
        prefersReducedMotion,
        isCompactViewport,
      }),
    [isCompactViewport, prefersReducedMotion, resolvedMode],
  )

  useSpatialJourney(performanceProfile, setActiveSceneKey)

  useEffect(() => {
    document.documentElement.dataset.cursorMode = performanceProfile.cursorEnabled ? 'custom' : 'native'
    document.documentElement.dataset.performanceMode = performanceProfile.key
    document.documentElement.dataset.motion = performanceProfile.motionEnabled ? 'full' : 'reduce'

    return () => {
      delete document.documentElement.dataset.cursorMode
      delete document.documentElement.dataset.performanceMode
      delete document.documentElement.dataset.motion
    }
  }, [performanceProfile])

  const pinnedJourney = performanceProfile.motionEnabled && !isCompactViewport

  return (
    <PerformanceProfileContext.Provider value={performanceProfile}>
      <a
        href="#work"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-[#c7a15a] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[#080807]"
      >
        Pular para os projetos
      </a>

      <main
        className="forge-root min-h-screen overflow-hidden bg-[#050505] text-[#f4efe7] antialiased"
        data-performance-mode={performanceProfile.key}
        data-motion={performanceProfile.motionEnabled ? 'full' : 'reduce'}
        style={performanceProfile.cssVariables}
      >
        <BlackHoleBackground />
        <GravityCursor />

        <Header />

        <div className="forge-spatial-orbit">
          <Hero />
          <Work />
          <ValueSection />
          <JourneyScene pinned={pinnedJourney} />
          <StackSection />
          <Contact />

          <footer className="relative z-10 border-t border-[#f4efe7]/10 px-5 pb-28 pt-8 md:pb-8 lg:px-8">
            <div className="mx-auto flex max-w-[1500px] flex-col gap-4 text-sm text-[#8f877b] md:flex-row md:items-center md:justify-between">
              <p>
                &copy; {new Date().getFullYear()} {BRAND.signature} · {BRAND.name}
              </p>
              <nav aria-label="Contato" className="flex flex-wrap gap-x-5 gap-y-2">
                <a href={BRAND.whatsapp} target="_blank" rel="noreferrer" className="hover:text-[#f4efe7]">
                  WhatsApp
                </a>
                <a href={`mailto:${BRAND.email}`} className="hover:text-[#f4efe7]">
                  E-mail
                </a>
                <a href={BRAND.github} target="_blank" rel="noreferrer" className="hover:text-[#f4efe7]">
                  GitHub
                </a>
              </nav>
            </div>
          </footer>
        </div>

        <MobileContactBar />
        {showPerfOverlay && <PerfOverlay />}

        <div style={{ display: 'none' }}>
          <PerformanceModeToggle
            mode={mode}
            setMode={setMode}
            resolvedMode={performanceProfile.key}
          />
        </div>
      </main>
    </PerformanceProfileContext.Provider>
  )
}

export default function App() {
  return <AppShell />
}
