import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { SCENE_BOUNDS } from '../lib/scenes.js'

// Depois do clarão da colisão a tela fica preta: vira a 'cena' 5 só para o pôster.
const sceneOf = value => (value >= 0.94 ? 5 : SCENE_BOUNDS.filter(bound => value >= bound).length)

// Canvas fixo da viagem. Mostra um pôster em CSS na hora e liga o WebGL
// quando o navegador fica livre, para não atrasar o primeiro conteúdo.
const JourneyCanvas = forwardRef(function JourneyCanvas({ tier, animate }, ref) {
  const canvasRef = useRef(null)
  const instanceRef = useRef(null)
  const progressRef = useRef(0)
  const [ready, setReady] = useState(false)
  // Sem WebGL, o pôster acompanha a cena atual (cada imagem só carrega quando a cena chega).
  const [scene, setScene] = useState(0)

  useImperativeHandle(ref, () => ({
    setProgress(value) {
      progressRef.current = value
      instanceRef.current?.setProgress(value)
      setScene(sceneOf(value))
    },
  }))

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined

    let cancelled = false
    const idle = window.requestIdleCallback ?? (cb => window.setTimeout(cb, 200))
    const cancelIdle = window.cancelIdleCallback ?? window.clearTimeout

    const handle = idle(
      () => {
        import('../lib/journey.js')
          .then(({ createJourney }) => {
            if (cancelled) return
            const instance = createJourney(canvas, {
              tier,
              animate,
              onFallback: mode => {
                document.documentElement.dataset.background = mode
              },
            })
            instance.setProgress(progressRef.current)
            instanceRef.current = instance
            document.documentElement.dataset.background = instance.mode
            setReady(true)
          })
          .catch(error => {
            document.documentElement.dataset.background = `css (${String(error?.message || error).slice(0, 80)})`
          })
      },
      { timeout: 1000 },
    )

    return () => {
      cancelled = true
      cancelIdle(handle)
      instanceRef.current?.destroy()
      instanceRef.current = null
      setReady(false)
    }
  }, [tier, animate])

  return (
    <div className="cosmos" data-scene={ready ? undefined : scene} aria-hidden="true">
      <div className="cosmos-poster" />
      <canvas ref={canvasRef} className={`cosmos-canvas ${ready ? 'is-ready' : ''}`} />
    </div>
  )
})

export default JourneyCanvas
