'use client'

import { useParams } from 'next/navigation'
import { SorumluYonetim } from '@/components/bulusmalar/SorumluYonetim'

export default function Page() {
  const { id } = useParams<{ id: string }>()
  return <SorumluYonetim key={id} id={id} />
}
