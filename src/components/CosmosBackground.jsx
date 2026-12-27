import { useEffect, useRef, useState } from 'react'

// Fundo fixo: primeiro um "pôster" em CSS (aparece na hora, sem custo),
// depois o buraco negro em WebGL entra por cima quando o navegador está livre.
export default function CosmosBackground({ tier, animate }) {
  const canvasRef = useRef(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined

    let instance = null
    let cancelled = false
    const idle = window.requestIdleCallback ?? (cb => window.setTimeout(cb, 250))
    const cancelIdle = window.cancelIdleCallback ?? window.clearTimeout

    const handle = idle(
      () => {
        import('../lib/blackhole.js')
          .then(({ createBlackHole }) => {
            if (cancelled) return
            instance = createBlackHole(canvas, {
              tier,
              animate,
              onFallback: mode => {
                document.documentElement.dataset.background = mode
              },
            })
            document.documentElement.dataset.background = instance.mode
            setReady(true)
          })
          .catch(error => {
            document.documentElement.dataset.background = `css (${String(error?.message || error).slice(0, 80)})`
          })
      },
      { timeout: 1200 },
    )

    return () => {
      cancelled = true
      cancelIdle(handle)
      instance?.destroy()
      setReady(false)
    }
  }, [tier, animate])

  return (
    <div className="cosmos" aria-hidden="true">
      <div className="cosmos-poster" />
      <canvas ref={canvasRef} className={`cosmos-canvas ${ready ? 'is-ready' : ''}`} />
      <div className="cosmos-scrim" />
    </div>
  )
}
