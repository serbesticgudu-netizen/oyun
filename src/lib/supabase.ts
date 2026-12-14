import { createBrowserClient } from '@supabase/ssr'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'

let previewClient: ReturnType<typeof createSupabaseClient> | undefined

export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

  // The Cloud preview can block application cookies. This opt-in applies
  // only to client-side Auth in that preview build.
  if (process.env.NEXT_PUBLIC_SUPABASE_PREVIEW_STORAGE === 'local' && typeof window !== 'undefined') {
    previewClient ??= createSupabaseClient(url, key, { auth: { flowType: 'pkce' } })
    return previewClient
  }

  return createBrowserClient(url, key)
}
