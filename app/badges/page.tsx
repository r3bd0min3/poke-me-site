import type { Metadata } from 'next'
import { BadgeCollection } from '@/components/badge-collection'

export const metadata: Metadata = {
  title: 'Badge Collection — Poke Me!',
  description: 'Track your community missions and choose which badges to show on your Poke Site.',
}

export default function BadgesPage() {
  return <BadgeCollection />
}
