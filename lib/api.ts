import { mutate } from 'swr'
import { LOCAL_DEMO_STORAGE_KEY } from '@/lib/guest-demo'

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
    public data?: Record<string, unknown>,
  ) {
    super(message)
  }
}

async function parse<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const body = data as { error?: string; code?: string }
    throw new ApiError(body.error ?? 'Something went wrong', response.status, body.code, data as Record<string, unknown>)
  }
  return data as T
}

export const fetcher = <T,>(url: string) => fetch(url, { credentials: 'include' }).then((r) => parse<T>(r))

export function sendJSON<T>(url: string, body?: unknown, method = 'POST') {
  return fetch(url, {
    method,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).then((r) => parse<T>(r))
}

export async function uploadFile(file: File, kind: 'image' | 'audio' | 'video'): Promise<string> {
  if (typeof window !== 'undefined' && window.localStorage.getItem(LOCAL_DEMO_STORAGE_KEY)) {
    const demoFileLimit = 512 * 1024
    if (file.size > demoFileLimit) throw new Error('Local demo uploads are limited to 512 KB per file.')
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => {
        if (typeof reader.result === 'string') resolve(reader.result)
        else reject(new Error('Could not read the selected file.'))
      }
      reader.onerror = () => reject(new Error('Could not read the selected file.'))
      reader.readAsDataURL(file)
    })
  }
  const form = new FormData()
  form.append('file', file)
  form.append('kind', kind)
  const res = await fetch('/api/media', { method: 'POST', body: form, credentials: 'include' })
  const data = await parse<{ url: string }>(res)
  return data.url
}

/** Refetch everything after the active account changes. */
export function revalidateAll() {
  return mutate(() => true)
}
