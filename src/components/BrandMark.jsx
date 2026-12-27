import { motion } from 'framer-motion'
import { usePerformanceProfile } from '../lib/performance.js'

export default function BrandMark() {
  const performance = usePerformanceProfile()

  return (
    <div className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-accent/40">
      {performance.motionEnabled && (
        <motion.div
          className="absolute inset-[-40%] bg-[conic-gradient(from_0deg,transparent,rgba(255,122,61,.75),rgba(139,125,255,.5),transparent)]"
          animate={{ rotate: 360 }}
          transition={{ duration: 9, repeat: Infinity, ease: 'linear' }}
        />
      )}
      <div className="absolute inset-[1.5px] rounded-full bg-ink" />
      <span className="relative font-display text-base italic text-paper">M</span>
    </div>
  )
}
