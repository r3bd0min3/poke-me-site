'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { SWRConfig } from 'swr'
import { toast } from 'sonner'
import { Toaster } from '@/components/ui/sonner'
import { AuthDialog } from '@/components/auth-dialog'
import { ChatDrawer } from '@/components/chat/chat-drawer'
import { ApiError, fetcher } from '@/lib/api'
import { createLocalDemo, LOCAL_DEMO_STORAGE_KEY, updateLocalDemo, type LocalDemo } from '@/lib/guest-demo'
import type { EditableSite } from '@/lib/types'

type AuthMode = 'login' | 'signup'
type SoundEffect = 'poke' | 'mutual' | 'message'
const SOUND_PREFERENCE_KEY = 'poke-me:sounds-enabled'

interface UIContextValue {
  openAuth: (mode: AuthMode) => void
  openChat: (threadId?: string | null) => void
  soundsEnabled: boolean
  setSoundsEnabled: (enabled: boolean) => void
  playSound: (effect: SoundEffect) => void
  playMessageSound: (messageId: string) => void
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
  const [soundsEnabled, setSoundsEnabled] = useState(true)
  const [soundPreferenceLoaded, setSoundPreferenceLoaded] = useState(false)
  const [guestDemo, setGuestDemo] = useState<LocalDemo | null>(null)
  const [guestDemoLoaded, setGuestDemoLoaded] = useState(false)
  const audioContext = useRef<AudioContext | null>(null)
  const playedMessageIds = useRef(new Set<string>())

  useEffect(() => {
    try {
      if (window.localStorage.getItem(SOUND_PREFERENCE_KEY) === 'false') setSoundsEnabled(false)
    } catch (error) {
      console.error('Could not read the sound preference', error)
    } finally {
      setSoundPreferenceLoaded(true)
    }
  }, [])

  useEffect(() => {
    if (!soundPreferenceLoaded) return
    try {
      window.localStorage.setItem(SOUND_PREFERENCE_KEY, String(soundsEnabled))
    } catch (error) {
      console.error('Could not save the sound preference', error)
    }
  }, [soundPreferenceLoaded, soundsEnabled])

  useEffect(() => {
    const unlockAudio = () => {
      window.removeEventListener('pointerdown', unlockAudio)
      window.removeEventListener('keydown', unlockAudio)
      try {
        const context = audioContext.current ?? new window.AudioContext()
        audioContext.current = context
        if (context.state === 'suspended') void context.resume().catch((error) => console.warn('Could not enable notification audio.', error))
      } catch (error) {
        console.warn('Could not enable notification audio.', error)
      }
    }
    window.addEventListener('pointerdown', unlockAudio)
    window.addEventListener('keydown', unlockAudio)
    return () => {
      window.removeEventListener('pointerdown', unlockAudio)
      window.removeEventListener('keydown', unlockAudio)
    }
  }, [])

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

  const playSound = useCallback(
    (effect: SoundEffect) => {
      if (!soundsEnabled) return
      const notes: Record<SoundEffect, number[]> = {
        poke: [587.33, 783.99],
        mutual: [523.25, 659.25, 783.99],
        message: [659.25],
      }

      try {
        const context = audioContext.current ?? new window.AudioContext()
        audioContext.current = context
        const playNotes = () => {
          notes[effect].forEach((frequency, index) => {
            const start = context.currentTime + index * 0.11
            const oscillator = context.createOscillator()
            const volume = context.createGain()
            oscillator.type = 'sine'
            oscillator.frequency.setValueAtTime(frequency, start)
            volume.gain.setValueAtTime(0.0001, start)
            volume.gain.exponentialRampToValueAtTime(0.045, start + 0.01)
            volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.1)
            oscillator.connect(volume)
            volume.connect(context.destination)
            oscillator.start(start)
            oscillator.stop(start + 0.1)
          })
        }

        if (context.state === 'suspended') {
          void context.resume().then(playNotes).catch((error) => console.warn('Could not play notification sound.', error))
        } else {
          playNotes()
        }
      } catch (error) {
        console.warn('Could not play notification sound.', error)
      }
    },
    [soundsEnabled],
  )

  const playMessageSound = useCallback(
    (messageId: string) => {
      if (!messageId || playedMessageIds.current.has(messageId)) return
      playedMessageIds.current.add(messageId)
      if (playedMessageIds.current.size > 500) {
        const oldest = playedMessageIds.current.values().next().value
        if (oldest) playedMessageIds.current.delete(oldest)
      }
      playSound('message')
    },
    [playSound],
  )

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
      soundsEnabled,
      setSoundsEnabled,
      playSound,
      playMessageSound,
      guestDemo,
      guestDemoLoaded,
      startGuestDemo,
      saveGuestDemo,
      endGuestDemo,
    }),
    [openChat, soundsEnabled, playSound, playMessageSound, guestDemo, guestDemoLoaded, startGuestDemo, saveGuestDemo, endGuestDemo],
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
