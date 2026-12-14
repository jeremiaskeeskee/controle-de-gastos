import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

/** true enquanto a media query casar (ex.: '(max-width: 899px)') */
export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (cb) => {
      const mq = matchMedia(query)
      mq.addEventListener('change', cb)
      return () => mq.removeEventListener('change', cb)
    },
    () => matchMedia(query).matches,
  )
}

/** Respeita a preferência do sistema por menos movimento (gráficos sem animação) */
export const useReducedMotion = () => useMediaQuery('(prefers-reduced-motion: reduce)')

/**
 * Número que "conta" até o valor (ex.: R$ 0 → R$ 2.656 em meio segundo).
 * Quando o valor muda, anima do valor anterior até o novo. Sem animação para quem pediu menos movimento.
 */
export function useCountUp(value: number, duration = 650) {
  const reduced = useReducedMotion()
  const [shown, setShown] = useState(reduced ? value : 0)
  const from = useRef(reduced ? value : 0)

  useEffect(() => {
    if (reduced) {
      from.current = value
      return
    }
    const start = performance.now()
    const a = from.current
    let raf = 0
    const tick = (now: number) => {
      const k = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - k, 3) // desacelera no final
      const v = a + (value - a) * eased
      from.current = v
      setShown(v)
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    // Com a aba em segundo plano o navegador pausa a animação: garante que o número termina no valor certo
    const done = setTimeout(() => {
      cancelAnimationFrame(raf)
      from.current = value
      setShown(value)
    }, duration + 100)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(done)
    }
  }, [value, duration, reduced])

  return reduced ? value : Math.round(shown * 100) / 100
}
