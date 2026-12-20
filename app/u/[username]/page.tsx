import type { Metadata } from 'next'
import { SiteView } from '@/components/site/site-view'

type Props = {
  params: Promise<{ username: string }>
  searchParams: Promise<{ edit?: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params
  return { title: `@${decodeURIComponent(username)} — Poke Me!` }
}

export default async function SitePage({ params, searchParams }: Props) {
  const [{ username }, { edit }] = await Promise.all([params, searchParams])
  return <SiteView username={decodeURIComponent(username)} initialEdit={edit === '1'} />
}
