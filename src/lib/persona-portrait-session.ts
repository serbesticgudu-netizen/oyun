import { createClient } from '@/lib/supabase'
import { portraitBucket } from '@/lib/persona-portrait'

const lifetimeSeconds = 300
const refreshMarginMs = 25_000

type Listener = (url: string | null) => void
type Entry = {
  listeners: Set<Listener>
  url: string | null
  expiresAt: number
  pending: boolean
  recovered: boolean
  timer?: ReturnType<typeof setTimeout>
}

const entries = new Map<string, Entry>()
let client: ReturnType<typeof createClient> | undefined
let userId: string | null = null
let generation = 0

function publish(entry: Entry, url: string | null) {
  entry.url = url
  entry.listeners.forEach(listener => listener(url))
}

function schedule(path: string, entry: Entry) {
  clearTimeout(entry.timer)
  if (!entry.listeners.size) {
    const remaining = entry.expiresAt - Date.now()
    if (remaining <= 0) entries.delete(path)
    else entry.timer = setTimeout(() => {
      if (!entry.listeners.size && entries.get(path) === entry) entries.delete(path)
    }, remaining)
  } else if (entry.url) {
    entry.timer = setTimeout(() => resolve(path, entry), Math.max(0, entry.expiresAt - Date.now() - refreshMarginMs))
  }
}

async function resolve(path: string, entry: Entry, force = false) {
  if (!client || !userId || entry.pending || !entry.listeners.size) return
  if (!force && entry.url && entry.expiresAt - Date.now() > refreshMarginMs) {
    schedule(path, entry)
    return
  }

  const requestGeneration = generation
  const startedAt = Date.now()
  entry.pending = true
  try {
    const { data } = await client.storage.from(portraitBucket).createSignedUrl(path, lifetimeSeconds)
    if (requestGeneration !== generation || entries.get(path) !== entry) return
    entry.expiresAt = data ? startedAt + lifetimeSeconds * 1000 : 0
    publish(entry, data?.signedUrl ?? null)
  } catch {
    if (requestGeneration === generation && entries.get(path) === entry) {
      entry.expiresAt = 0
      publish(entry, null)
    }
  } finally {
    if (requestGeneration === generation && entries.get(path) === entry) {
      entry.pending = false
      schedule(path, entry)
    }
  }
}

function initialize() {
  if (client) return
  client = createClient()
  client.auth.onAuthStateChange((_event, session) => {
    const next = session?.user.id ?? null
    if (next === userId) return
    userId = next
    generation++
    for (const [path, entry] of entries) {
      clearTimeout(entry.timer)
      entry.pending = false
      entry.recovered = false
      entry.expiresAt = 0
      if (entry.listeners.size) publish(entry, null)
      else entries.delete(path)
    }
    // Supabase serializes auth callbacks. Start Storage requests after the callback returns.
    if (next) setTimeout(() => {
      for (const [path, entry] of entries) void resolve(path, entry)
    }, 0)
  })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      for (const [path, entry] of entries) {
        if (entry.listeners.size && entry.expiresAt > 0) void resolve(path, entry)
      }
    }
  })
}

export function subscribePortrait(path: string, listener: Listener) {
  initialize()
  const entry = entries.get(path) ?? { listeners: new Set<Listener>(), url: null, expiresAt: 0, pending: false, recovered: false }
  entries.set(path, entry)
  clearTimeout(entry.timer)
  entry.listeners.add(listener)
  listener(entry.expiresAt > Date.now() ? entry.url : null)
  void resolve(path, entry)
  return () => {
    entry.listeners.delete(listener)
    schedule(path, entry)
  }
}

export function recoverPortrait(path: string, failedUrl: string) {
  const entry = entries.get(path)
  if (!entry || failedUrl !== entry.url || entry.recovered) return
  entry.recovered = true
  void resolve(path, entry, true)
}

export function portraitLoaded(path: string, url: string) {
  const entry = entries.get(path)
  if (entry?.url === url) entry.recovered = false
}
