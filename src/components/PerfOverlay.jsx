import { useEffect, useState } from 'react'

// Painel de medição: só aparece com ?perf=1 na URL. Não afeta visitantes.
export default function PerfOverlay() {
  const [stats, setStats] = useState(null)

  useEffect(() => {
    const metrics = { fcp: 0, lcp: 0, longTasks: 0, fps: 0, minFps: 999 }
    const observers = []

    const observe = (type, cb) => {
      try {
        const po = new PerformanceObserver(list => list.getEntries().forEach(cb))
        po.observe({ type, buffered: true })
        observers.push(po)
      } catch {
        /* tipo não suportado */
      }
    }

    observe('paint', entry => {
      if (entry.name === 'first-contentful-paint') metrics.fcp = entry.startTime
    })
    observe('largest-contentful-paint', entry => {
      metrics.lcp = entry.startTime
    })
    observe('longtask', entry => {
      metrics.longTasks += Math.max(0, entry.duration - 50)
    })

    let frames = 0
    let last = performance.now()
    let raf = 0
    const tick = now => {
      frames += 1
      if (now - last >= 1000) {
        metrics.fps = Math.round((frames * 1000) / (now - last))
        if (performance.now() > 4000) metrics.minFps = Math.min(metrics.minFps, metrics.fps)
        frames = 0
        last = now
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)

    const interval = setInterval(() => {
      const resources = performance.getEntriesByType('resource')
      const nav = performance.getEntriesByType('navigation')[0]
      const sum = filter =>
        resources.filter(filter).reduce((total, r) => total + (r.transferSize || r.encodedBodySize || 0), 0)
      const total = sum(() => true) + (nav?.transferSize || 0)
      setStats({
        fcp: Math.round(metrics.fcp),
        lcp: Math.round(metrics.lcp),
        tbt: Math.round(metrics.longTasks),
        fps: metrics.fps,
        minFps: metrics.minFps === 999 ? '-' : metrics.minFps,
        js: Math.round(sum(r => r.name.endsWith('.js')) / 1024),
        total: Math.round(total / 1024),
        perf: document.documentElement.dataset.performanceMode,
        bg: document.documentElement.dataset.background || '-',
      })
    }, 500)

    return () => {
      cancelAnimationFrame(raf)
      clearInterval(interval)
      observers.forEach(po => po.disconnect())
    }
  }, [])

  if (!stats) return null

  return (
    <pre
      data-testid="perf-overlay"
      style={{
        position: 'fixed', left: 8, top: 84, zIndex: 999, margin: 0, padding: '8px 10px',
        background: 'rgba(0,0,0,.82)', color: '#7CFFB2', font: '11px/1.45 monospace',
        borderRadius: 8, pointerEvents: 'none', whiteSpace: 'pre',
      }}
    >
      {`FCP ${stats.fcp}ms  LCP ${stats.lcp}ms\nTBT ${stats.tbt}ms  FPS ${stats.fps} (min ${stats.minFps})\nJS ${stats.js}KB  total ${stats.total}KB\nperf ${stats.perf}  bg ${stats.bg}`}
    </pre>
  )
}
