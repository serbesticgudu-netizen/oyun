import type { SupabaseClient } from '@supabase/supabase-js'

// Sekme odağa geldiğinde aynı kullanıcı için SIGNED_IN tekrarlanabilir.
export function oturumIzle(client: SupabaseClient, degisti:()=>void) {
  let kimlik:string|null|undefined
  return client.auth.onAuthStateChange((event,session)=>{
    const yeni = session?.user.id ?? null
    const fark = kimlik !== yeni
    kimlik = yeni
    if (event !== 'INITIAL_SESSION' && (fark || event === 'USER_UPDATED' || event === 'SIGNED_OUT')) degisti()
  })
}
