import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { applySEO, getSEOPage } from './metadata'

export default function SEOManager() {
  const { pathname } = useLocation()

  useEffect(() => {
    if (/^\/analytics\/(?:token|pair)\/0x[a-f\d]{40}$/i.test(pathname)) return
    applySEO(getSEOPage(pathname))
  }, [pathname])

  return null
}
