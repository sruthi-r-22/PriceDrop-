import { useEffect, useState } from 'react'

const LOAD_DURATION = 1800
const EXIT_DURATION = 500

export default function IntroLoader() {
  const [progress, setProgress] = useState(0)
  const [exiting, setExiting] = useState(false)
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    const startedAt = performance.now()
    let frameId
    let exitTimeout

    function advance(now) {
      const nextProgress = Math.min(100, ((now - startedAt) / LOAD_DURATION) * 100)
      setProgress(nextProgress)

      if (nextProgress < 100) {
        frameId = requestAnimationFrame(advance)
      } else {
        setExiting(true)
        exitTimeout = window.setTimeout(() => setVisible(false), EXIT_DURATION)
      }
    }

    frameId = requestAnimationFrame(advance)

    return () => {
      cancelAnimationFrame(frameId)
      window.clearTimeout(exitTimeout)
    }
  }, [])

  if (!visible) return null

  return (
    <div
      className={`intro-loader ${exiting ? 'intro-loader--exiting' : ''}`}
      role="status"
      aria-label="Loading PriceDrop"
    >
      <div className="intro-loader__halo" aria-hidden="true" />
      <div className="intro-loader__content">
        <span className="intro-loader__eyebrow">Live marketplace</span>
        <h1 className="intro-loader__title">
          Price<span>Drop</span>
        </h1>
        <p className="intro-loader__status">Finding your next drop</p>
      </div>
      <div className="intro-loader__progress" aria-hidden="true">
        <div className="intro-loader__progress-fill" style={{ width: `${progress}%` }} />
      </div>
    </div>
  )
}