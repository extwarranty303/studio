
'use client';

import * as React from "react"

const MOBILE_BREAKPOINT = 768

/**
 * A hook to determine if the current viewport is a mobile device size.
 * It safely handles server-side rendering to prevent hydration errors.
 * 
 * @returns {boolean} `true` if the screen width is less than the mobile breakpoint, otherwise `false`.
 */
export function useIsMobile() {
  const [isMobile, setIsMobile] = React.useState(false);

  React.useEffect(() => {
    const checkIsMobile = () => {
      setIsMobile(window.innerWidth < MOBILE_BREAKPOINT)
    }

    // Set the initial value after the component has mounted on the client.
    checkIsMobile()

    // Add event listener for window resize.
    window.addEventListener("resize", checkIsMobile)
    
    // Cleanup the event listener on component unmount.
    return () => window.removeEventListener("resize", checkIsMobile)
  }, [])

  return isMobile
}
