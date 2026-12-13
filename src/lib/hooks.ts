import { useSyncExternalStore } from 'react'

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
