'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { SWRConfig } from 'swr'
import { toast } from 'sonner'
import { Toaster } from '@/components/ui/sonner'
import { AuthDialog } from '@/components/auth-dialog'
import { ChatDrawer } from '@/components/chat/chat-drawer'
import { ApiError, fetcher } from '@/lib/api'
import { createLocalDemo, LOCAL_DEMO_STORAGE_KEY, updateLocalDemo, type LocalDemo } from '@/lib/guest-demo'
import type { EditableSite } from '@/lib/types'

type AuthMode = 'login' | 'signup'

interface UIContextValue {
  openAuth: (mode: AuthMode) => void
  openChat: (threadId?: string | null) => void
  guestDemo: LocalDemo | null
  guestDemoLoaded: boolean
  startGuestDemo: () => LocalDemo
  saveGuestDemo: (site: EditableSite) => void
  endGuestDemo: () => void
}

const UIContext = createContext<UIContextValue | null>(null)

export function useUI() {
  const ctx = useContext(UIContext)
  if (!ctx) throw new Error('useUI must be used inside AppProviders')
  return ctx
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [authMode, setAuthMode] = useState<AuthMode | null>(null)
  const [chatOpen, setChatOpen] = useState(false)
  const [activeThread, setActiveThread] = useState<string | null>(null)
  const [guestDemo, setGuestDemo] = useState<LocalDemo | null>(null)
  const [guestDemoLoaded, setGuestDemoLoaded] = useState(false)

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LOCAL_DEMO_STORAGE_KEY)
      if (saved) {
        const parsed = JSON.parse(saved) as LocalDemo
        if (parsed.user?.id === 'local-demo' && parsed.user.isDemo && parsed.site?.username === parsed.user.username) {
          setGuestDemo(parsed)
        } else {
          window.localStorage.removeItem(LOCAL_DEMO_STORAGE_KEY)
        }
      }
    } catch (error) {
      console.error('Could not restore the local demo site', error)
      toast.error('Could not restore your local demo site from this browser.')
    } finally {
      setGuestDemoLoaded(true)
    }
  }, [])

  const openChat = useCallback((threadId?: string | null) => {
    setActiveThread(threadId ?? null)
    setChatOpen(true)
  }, [])

  const startGuestDemo = useCallback(() => {
    if (guestDemo) return guestDemo
    const demo = createLocalDemo()
    window.localStorage.setItem(LOCAL_DEMO_STORAGE_KEY, JSON.stringify(demo))
    setGuestDemo(demo)
    return demo
  }, [guestDemo])

  const saveGuestDemo = useCallback(
    (site: EditableSite) => {
      if (!guestDemo) throw new Error('The local demo site is no longer available.')
      const next = updateLocalDemo(guestDemo, site)
      window.localStorage.setItem(LOCAL_DEMO_STORAGE_KEY, JSON.stringify(next))
      setGuestDemo(next)
    },
    [guestDemo],
  )

  const endGuestDemo = useCallback(() => {
    window.localStorage.removeItem(LOCAL_DEMO_STORAGE_KEY)
    setGuestDemo(null)
  }, [])

  const value = useMemo<UIContextValue>(
    () => ({
      openAuth: setAuthMode,
      openChat,
      guestDemo,
      guestDemoLoaded,
      startGuestDemo,
      saveGuestDemo,
      endGuestDemo,
    }),
    [openChat, guestDemo, guestDemoLoaded, startGuestDemo, saveGuestDemo, endGuestDemo],
  )

  return (
    <SWRConfig
      value={{
        fetcher,
        revalidateOnFocus: true,
        // Coming back to the tab refreshes things once, not every time focus flickers.
        focusThrottleInterval: 20_000,
        dedupingInterval: 5_000,
        // Retry failed requests with growing, jittered delays; never retry "no" answers.
        onErrorRetry: (error, _key, _config, revalidate, { retryCount }) => {
          if (error instanceof ApiError && [401, 403, 404, 429].includes(error.status)) return
          if (retryCount >= 4) return
          setTimeout(() => revalidate({ retryCount }), 5_000 * 2 ** retryCount * (0.8 + Math.random() * 0.4))
        },
      }}
    >
      <UIContext.Provider value={value}>
        {children}
        <AuthDialog mode={authMode} onModeChange={setAuthMode} />
        <ChatDrawer
          open={chatOpen}
          onOpenChange={setChatOpen}
          activeThread={activeThread}
          onActiveThreadChange={setActiveThread}
        />
        <Toaster position="bottom-center" />
      </UIContext.Provider>
    </SWRConfig>
  )
}
