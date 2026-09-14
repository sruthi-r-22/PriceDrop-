import { useEffect, useRef, useState } from 'react'

type CountdownProps = {
  targetTime: string | number
  intervalSeconds?: number
  onExpire?: () => void
  className?: string
}

function toMilliseconds(targetTime: string | number) {
  return typeof targetTime === 'number'
    ? targetTime
    : new Date(targetTime).getTime()
}

function formatRemaining(milliseconds: number) {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

export default function Countdown({ targetTime, intervalSeconds = 45, onExpire, className = '' }: CountdownProps) {
  const targetMilliseconds = toMilliseconds(targetTime)
  const [remaining, setRemaining] = useState(() => Math.max(0, targetMilliseconds - Date.now()))
  const onExpireRef = useRef(onExpire)
  const targetRef = useRef(targetMilliseconds)

  useEffect(() => {
    onExpireRef.current = onExpire
  }, [onExpire])

  useEffect(() => {
    targetRef.current = targetMilliseconds

    const update = () => {
      const nextRemaining = Math.max(0, targetRef.current - Date.now())
      setRemaining(nextRemaining)

      if (nextRemaining === 0) {
        onExpireRef.current?.()
        targetRef.current = Date.now() + Math.max(1, intervalSeconds) * 1000
      }
    }

    update()

    const interval = window.setInterval(update, 1000)

    return () => window.clearInterval(interval)
  }, [targetMilliseconds, intervalSeconds])

  return <span className={className}>{formatRemaining(remaining)}</span>
}