
import { useEffect, useState } from "react"

export type DeviceType = "mobile" | "tablet" | "desktop"

export interface ResponsiveState {
  width: number
  height: number
  device: DeviceType
  isMobile: boolean
  isTablet: boolean
  isDesktop: boolean
  isPortrait: boolean
  isLandscape: boolean
}

function getDeviceType(width: number): DeviceType {
  if (width <= 600) return "mobile"
  if (width <= 1024) return "tablet"
  return "desktop"
}

function getResponsiveState(): ResponsiveState {
  if (typeof window === "undefined") {
    return {
      width: 1024,
      height: 768,
      device: "tablet",
      isMobile: false,
      isTablet: true,
      isDesktop: false,
      isPortrait: true,
      isLandscape: false,
    }
  }

  const width = window.innerWidth
  const height = window.innerHeight
  const device = getDeviceType(width)

  return {
    width,
    height,
    device,
    isMobile: device === "mobile",
    isTablet: device === "tablet",
    isDesktop: device === "desktop",
    isPortrait: height >= width,
    isLandscape: width > height,
  }
}

export function useResponsive(): ResponsiveState {
  const [state, setState] = useState<ResponsiveState>(
    getResponsiveState,
  )

  useEffect(() => {
    let animationFrame = 0

    const updateSize = () => {
      cancelAnimationFrame(animationFrame)

      animationFrame = requestAnimationFrame(() => {
        setState(getResponsiveState())
      })
    }

    window.addEventListener("resize", updateSize)
    window.addEventListener("orientationchange", updateSize)

    updateSize()

    return () => {
      window.removeEventListener("resize", updateSize)
      window.removeEventListener("orientationchange", updateSize)
      cancelAnimationFrame(animationFrame)
    }
  }, [])

  return state
}

export default useResponsive
