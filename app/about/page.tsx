import type { Metadata } from 'next'
import Link from 'next/link'
import { TopBar } from '@/components/top-bar'

export const metadata: Metadata = {
  title: 'About Us — Poke Me!',
  description: 'Learn what Poke Me is, how it is run, and what to know before using it.',
}

export default function AboutPage() {
  return (
    <div className="min-h-dvh polka">
      <TopBar />
      <main className="px-4 py-10 sm:py-14">
        <article className="mx-auto flex max-w-3xl flex-col gap-8 rounded-2xl border-2 border-border bg-card p-6 ink-shadow sm:p-10">
          <header className="flex flex-col gap-3">
            <h1 className="font-display text-4xl text-primary sm:text-5xl">About Poke Me!</h1>
            <p className="text-lg leading-relaxed">
              Poke Me! is a social website where you can build a personal page, find people with shared interests, and
              poke each other. When two people poke each other back, a chat unlocks.
            </p>
          </header>

          <section className="flex flex-col gap-2">
            <h2 className="font-display text-2xl">A one-person project</h2>
            <p className="leading-relaxed text-muted-foreground">
              I run and maintain Poke Me! myself. A small group of friends tests features and shares suggestions, but I
              handle the day-to-day work and make the final decisions. Please be patient: this is an independent work
              in progress, and some things may not work as expected.
            </p>
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="font-display text-2xl">Safety and moderation</h2>
            <p className="leading-relaxed text-muted-foreground">
              Poke Me! is intended to discourage harassment, but chats are not actively moderated. There is currently no
              in-site report or complaints form. Use the block feature to hide each other completely. Age information
              is self-reported, and age filters and interaction warnings are safeguards—not guarantees. They may not
              always work as intended.
            </p>
            <p className="leading-relaxed text-muted-foreground">
              Please don&apos;t share private information. If someone makes you uncomfortable, stop engaging and block
              them.
            </p>
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="font-display text-2xl">Fandoms and disagreements</h2>
            <p className="leading-relaxed text-muted-foreground">
              Search filters and blocking are there to help you avoid content or people you don&apos;t want to engage
              with. I can&apos;t mediate personal disagreements or remove a fandom just because someone dislikes it. I
              may review concerns about seriously harmful content or harassment, but please be considerate: there is
              only one person maintaining this site.
            </p>
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="font-display text-2xl">Accounts and passwords</h2>
            <p className="leading-relaxed text-muted-foreground">
              Your username and password are currently the only way to access your account. There is no password
              recovery, so save your login somewhere secure. If you lose it, I may not be able to restore access.
            </p>
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="font-display text-2xl">Technical issues</h2>
            <p className="leading-relaxed text-muted-foreground">
              For technical problems, message or mention{' '}
              <a
                href="https://twitter.com/PokeMeSite"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-primary underline underline-offset-4"
              >
                @PokeMeSite on Twitter
              </a>
              . I refuse to call it X.
            </p>
          </section>

          <Link
            href="/"
            className="self-start rounded-full border-2 border-border px-4 py-2 text-sm font-semibold transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Back to Poke Sites
          </Link>
        </article>
      </main>
    </div>
  )
}
