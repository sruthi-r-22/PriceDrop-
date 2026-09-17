import { useEffect, useRef, useState } from 'react'

type CountdownProps = {
  onExpire?: () => void
  className?: string
}

const COUNTDOWN_SECONDS = 15

function formatRemaining(milliseconds: number) {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

export default function Countdown({ onExpire, className = '' }: CountdownProps) {
  const [remaining, setRemaining] = useState(COUNTDOWN_SECONDS * 1000)
  const onExpireRef = useRef(onExpire)
  const targetRef = useRef(Date.now() + COUNTDOWN_SECONDS * 1000)

  useEffect(() => {
    onExpireRef.current = onExpire
  }, [onExpire])

  useEffect(() => {
    const update = () => {
      const nextRemaining = Math.max(0, targetRef.current - Date.now())
      setRemaining(nextRemaining)

      if (nextRemaining === 0) {
        onExpireRef.current?.()
        targetRef.current = Date.now() + COUNTDOWN_SECONDS * 1000
      }
    }

    update()

    const interval = window.setInterval(update, 1000)

    return () => window.clearInterval(interval)
  }, [])

  return <span className={className}>{formatRemaining(remaining)}</span>
}