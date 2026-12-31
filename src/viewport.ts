import { useLayoutEffect } from 'react'

// Some mobile browsers pan the visual viewport without resizing the layout
// viewport. Keep the composer and modal rail inside the unobscured area.
export function useViewport() {
  useLayoutEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    const root = document.documentElement
    function sync() {
      if (!viewport || viewport.scale !== 1) return
      root.style.setProperty('--viewport-height', viewport.height + 'px')
      root.style.setProperty('--viewport-top', viewport.offsetTop + 'px')
    }
    sync()
    viewport.addEventListener('resize', sync)
    viewport.addEventListener('scroll', sync)
    return () => {
      viewport.removeEventListener('resize', sync)
      viewport.removeEventListener('scroll', sync)
      root.style.removeProperty('--viewport-height')
      root.style.removeProperty('--viewport-top')
    }
  }, [])
}
