'use client'

import { Camera, ExternalLink, Plus, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { BadgePill } from '@/components/badge-pill'
import { Input } from '@/components/ui/input'
import { BADGE_BY_ID, CREATOR_BADGE, CREATOR_USERNAME } from '@/lib/badges'
import { uploadFile } from '@/lib/api'
import {
  BIO_LIMIT,
  COMMON_LANGUAGES,
  MBTI_TYPES,
  MAX_IMAGE_MB,
  isStandardSexuality,
  sexualityFlagKey,
  sexualityLabel,
} from '@/lib/site-utils'
import {
  FLAG_DESIGN_CHOICES,
  HeartFlagPicker,
  SexualityMarker,
  STANDARD_SEXUALITY_CHOICES,
} from '@/components/sexuality-picker'
import type { EditableSite, SocialLink, Theme } from '@/lib/types'

function cardStyle(theme: Theme): React.CSSProperties {
  return { background: theme.card, borderColor: theme.border, color: theme.text, boxShadow: `4px 4px 0 0 ${theme.border}` }
}

function ProfileLinkSection({ title, links, theme }: { title: string; links: SocialLink[]; theme: Theme }) {
  if (links.length === 0) return null
  return (
    <section className="border-t pt-3 text-center" style={{ borderColor: `${theme.border}40` }}>
      <h2 className="mb-1 text-xs font-bold uppercase tracking-wide">{title}</h2>
      <ul className="flex flex-col gap-1 text-sm font-semibold">
        {links.map((link) => (
          <li key={link.url + link.label}>
            <a href={link.url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 underline-offset-4 hover:underline">
              {link.label}
              <ExternalLink className="size-3" aria-hidden />
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function ProfilePanel({
  site,
  username,
  receivedPokeCount,
  showPokePrompt,
}: {
  site: EditableSite
  username: string
  receivedPokeCount: number | null
  showPokePrompt: boolean
}) {
  const { theme } = site
  const facts = [site.age != null ? String(site.age) : '', site.pronouns].filter(Boolean)
  const flagKey = sexualityFlagKey(site.sexuality, site.sexualityFlag)
  const visibleBadges = [
    ...(username.toLowerCase() === CREATOR_USERNAME ? [CREATOR_BADGE] : []),
    ...(site.displayBadges ?? []).flatMap((badgeId) => {
      const badge = BADGE_BY_ID.get(badgeId)
      return badge && badge.kind !== 'creator' ? [badge] : []
    }),
  ]
  return (
    <aside className="flex flex-col items-center gap-5">
      <img
        src={site.avatar || '/placeholder.svg'}
        alt={`${site.displayName}'s profile picture`}
        className={`size-36 border-[3px] object-cover ${site.avatarShape === 'square' ? 'rounded-xl' : 'rounded-full'}`}
        style={{ borderColor: theme.border, boxShadow: `4px 4px 0 0 ${theme.border}` }}
      />
      <div className="flex w-full flex-col gap-3 rounded-xl border-2 p-4" style={cardStyle(theme)}>
        <div className="text-center">
          <h1 className="text-2xl leading-tight font-bold text-balance">{site.displayName}</h1>
          {visibleBadges.length > 0 && (
            <div className="mt-2 flex flex-wrap justify-center gap-1.5">
              {visibleBadges.map((badge) => <BadgePill key={badge.id} badge={badge} />)}
            </div>
          )}
          <p className="text-sm opacity-70">@{username}</p>
          {facts.length > 0 && <p className="mt-1 text-sm font-semibold">{facts.join(' · ')}</p>}
          {site.sexuality && (
            <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold">
              <span>{sexualityLabel(site.sexuality)}</span>
              {site.showSexualityFlag && (
                site.customSexualityImage ? (
                  <img src={site.customSexualityImage} alt="Custom sexuality icon" className="size-5 shrink-0 rounded-full object-cover" />
                ) : (
                  <SexualityMarker sexuality={site.sexuality} flagKey={flagKey} />
                )
              )}
            </p>
          )}
        </div>
        {site.showPokeCount && receivedPokeCount !== null && (
          <p className="text-center text-xs opacity-70">
            This user has been poked {receivedPokeCount} {receivedPokeCount === 1 ? 'time' : 'times'}.
            {receivedPokeCount === 0 && showPokePrompt && <span> Don&apos;t be shy and be their first poke!</span>}
          </p>
        )}
        <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">{site.bio}</p>
        {site.mbti && <p className="text-center text-xs font-bold tracking-wider">{site.mbti}</p>}
        {site.languages.length > 0 && <div className="flex flex-wrap justify-center gap-1.5" aria-label="Languages">{site.languages.map((language) => <span key={language} className="rounded-full border px-2 py-0.5 text-xs" style={{ borderColor: theme.border }}> speaks {language}</span>)}</div>}
        {site.fandoms.length > 0 && (
          <ul className="flex flex-wrap gap-1.5" aria-label="Fandoms">
            {site.fandoms.map((f) => (
              <li key={f} className="rounded-full border px-2 py-0.5 text-xs" style={{ borderColor: theme.border }}>
                {f}
              </li>
            ))}
          </ul>
        )}
        <ProfileLinkSection title="Social Links" links={site.socials} theme={theme} />
        <ProfileLinkSection title="Other Links" links={site.otherLinks} theme={theme} />
      </div>
    </aside>
  )
}

const fieldClass = 'border-2 bg-card text-foreground'

export function ProfileEditor({ site, onChange }: { site: EditableSite; onChange: (s: EditableSite) => void }) {
  const fileRef = useRef<HTMLInputElement>(null)
  const sexualityImageRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadingSexualityImage, setUploadingSexualityImage] = useState(false)
  const [fandomText, setFandomText] = useState(site.fandoms.join(', '))
  const [languageText, setLanguageText] = useState(site.languages.join(', '))
  const [languageChoice, setLanguageChoice] = useState('')
  const [customSexuality, setCustomSexuality] = useState(() => Boolean(site.sexuality) && !isStandardSexuality(site.sexuality))
  const set = (patch: Partial<EditableSite>) => onChange({ ...site, ...patch })

  function addLanguage(language: string) {
    setLanguageChoice('')
    if (!language || site.languages.includes(language)) return
    const languages = [...site.languages, language].slice(0, 12)
    setLanguageText(languages.join(', '))
    set({ languages })
  }

  async function onAvatar(file: File | undefined) {
    if (!file) return
    setUploading(true)
    try {
      set({ avatar: await uploadFile(file, 'image') })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  async function onSexualityImage(file: File | undefined) {
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/gif'].includes(file.type)) {
      toast.error('Choose a PNG, JPG or GIF image.')
      return
    }
    setUploadingSexualityImage(true)
    try {
      set({ customSexualityImage: await uploadFile(file, 'image') })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed')
    } finally {
      setUploadingSexualityImage(false)
    }
  }

  function setLinks(field: 'socials' | 'otherLinks', links: SocialLink[]) {
    if (field === 'socials') set({ socials: links })
    else set({ otherLinks: links })
  }

  function updateLink(field: 'socials' | 'otherLinks', index: number, patch: Partial<SocialLink>) {
    setLinks(field, site[field].map((link, i) => (i === index ? { ...link, ...patch } : link)))
  }

  function addLink(field: 'socials' | 'otherLinks') {
    setLinks(field, [...site[field], { label: '', url: 'https://' }])
  }

  function removeLink(field: 'socials' | 'otherLinks', index: number) {
    setLinks(field, site[field].filter((_, i) => i !== index))
  }

  function linkEditor(field: 'socials' | 'otherLinks', title: string) {
    const links = site[field]
    return (
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-xs font-medium">{title}</legend>
        {links.map((link, i) => (
          <div key={i} className="flex gap-1.5">
            <Input
              aria-label={`${title} label ${i + 1}`}
              placeholder="Label"
              value={link.label}
              maxLength={60}
              onChange={(e) => updateLink(field, i, { label: e.target.value })}
              className={`${fieldClass} w-28`}
            />
            <Input
              aria-label={`${title} URL ${i + 1}`}
              placeholder="https://…"
              value={link.url}
              onChange={(e) => updateLink(field, i, { url: e.target.value })}
              className={fieldClass}
            />
            <button
              type="button"
              aria-label={`Remove ${title.toLowerCase()} link ${i + 1}`}
              className="shrink-0 rounded p-1 hover:bg-muted"
              onClick={() => removeLink(field, i)}
            >
              <X className="size-4" />
            </button>
          </div>
        ))}
        {links.length < 7 && (
          <button
            type="button"
            onClick={() => addLink(field)}
            className="flex items-center gap-1 self-start text-xs font-semibold text-primary"
          >
            <Plus className="size-3.5" /> Add link
          </button>
        )}
      </fieldset>
    )
  }

  return (
    <aside className="flex flex-col gap-4 rounded-xl border-2 border-border bg-card p-4 text-card-foreground ink-shadow">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className={`group relative size-20 shrink-0 overflow-hidden border-2 border-border ${site.avatarShape === 'square' ? 'rounded-xl' : 'rounded-full'}`}
          aria-label="Change profile picture"
        >
          <img src={site.avatar || '/placeholder.svg'} alt="" className="size-full object-cover" />
          <span className="absolute inset-0 flex items-center justify-center bg-foreground/50 text-background opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100">
            <Camera className="size-5" />
          </span>
        </button>
        <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/gif" className="sr-only" tabIndex={-1} onChange={(e) => onAvatar(e.target.files?.[0])} />
        <label className="flex flex-1 flex-col gap-1 text-xs font-medium">
          Display name
          <Input value={site.displayName} maxLength={40} onChange={(e) => set({ displayName: e.target.value })} className={fieldClass} />
          {uploading && <span className="text-muted-foreground">Uploading picture…</span>}
        </label>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1 text-xs font-medium">Profile picture shape
          <select value={site.avatarShape} onChange={(e) => set({ avatarShape: e.target.value as EditableSite['avatarShape'] })} className="h-9 rounded-md border-2 border-border bg-card px-2 text-sm">
            <option value="circle">Circle</option><option value="square">Square</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">MBTI
          <select value={site.mbti} onChange={(e) => set({ mbti: e.target.value })} className="h-9 rounded-md border-2 border-border bg-card px-2 text-sm">
            <option value="">Not specified</option>
            {MBTI_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
          </select>
        </label>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1 text-xs font-medium">
          Age
          <Input
            type="number"
            min={13}
            max={120}
            value={site.age ?? ''}
            onChange={(e) => set({ age: e.target.value === '' ? null : Number(e.target.value) })}
            className={fieldClass}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          Pronouns
          <Input value={site.pronouns} maxLength={30} onChange={(e) => set({ pronouns: e.target.value })} className={fieldClass} />
        </label>
        <div className="col-span-2 flex flex-col gap-2">
          <span className="text-xs font-medium">Sexuality</span>
          {customSexuality ? (
            <>
              <Input
                value={site.sexuality}
                maxLength={30}
                onChange={(e) => set({ sexuality: e.target.value })}
                placeholder="Name your sexuality"
                className={fieldClass}
                aria-label="Custom sexuality name"
              />
              <HeartFlagPicker
                value={site.sexualityFlag}
                options={FLAG_DESIGN_CHOICES}
                onChange={(sexualityFlag) => set({ sexualityFlag })}
                ariaLabel="Custom sexuality flag"
              />
              <div className="flex items-center gap-2">
                <input
                  ref={sexualityImageRef}
                  type="file"
                  accept="image/png,image/jpeg,image/gif"
                  className="sr-only"
                  tabIndex={-1}
                  onChange={(event) => {
                    const file = event.target.files?.[0]
                    event.target.value = ''
                    void onSexualityImage(file)
                  }}
                />
                {site.customSexualityImage && (
                  <img src={site.customSexualityImage} alt="Custom sexuality icon preview" className="size-5 rounded-full object-cover" />
                )}
                <button
                  type="button"
                  className="text-xs font-semibold text-primary underline-offset-4 hover:underline disabled:opacity-50"
                  onClick={() => sexualityImageRef.current?.click()}
                  disabled={uploadingSexualityImage}
                >
                  {uploadingSexualityImage ? 'Uploading image…' : site.customSexualityImage ? 'Change custom image' : 'Add custom image'}
                </button>
                {site.customSexualityImage && (
                  <button
                    type="button"
                    className="text-xs text-muted-foreground underline-offset-4 hover:underline"
                    onClick={() => set({ customSexualityImage: '' })}
                  >
                    Remove
                  </button>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                Custom images appear at the same small size as the hearts (max {MAX_IMAGE_MB} MB; 512 KB in local demos).
              </p>
              <p className="text-xs text-muted-foreground">
                Custom sexualities appear on your profile, but not in directory filters or search.
              </p>
              <button
                type="button"
                className="self-start text-xs font-semibold text-primary underline-offset-4 hover:underline"
                onClick={() => {
                  setCustomSexuality(false)
                  set({ sexuality: '', customSexualityImage: '' })
                }}
              >
                Choose a standard sexuality
              </button>
            </>
          ) : (
            <>
              <HeartFlagPicker
                value={site.sexuality}
                options={STANDARD_SEXUALITY_CHOICES}
                onChange={(sexuality) => set({ sexuality, customSexualityImage: '' })}
                ariaLabel="Sexuality"
                emptyLabel="Not specified"
              />
              <button
                type="button"
                className="self-start text-xs font-semibold text-primary underline-offset-4 hover:underline"
                onClick={() => {
                  setCustomSexuality(true)
                  set({ sexuality: '', sexualityFlag: 'rainbow' })
                }}
              >
                Add a custom sexuality
              </button>
            </>
          )}
          <label className="flex items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={site.showSexualityFlag}
              onChange={(e) => set({ showSexualityFlag: e.target.checked })}
            />
            Show my sexuality flag or icon on my profile
          </label>
        </div>
      </div>
      <label className="flex flex-col gap-1 text-xs font-medium">
        <span className="flex justify-between">
          Bio
          <span className={site.bio.length >= BIO_LIMIT ? 'text-destructive' : 'text-muted-foreground'} aria-live="polite">
            {site.bio.length}/{BIO_LIMIT}
          </span>
        </span>
        <textarea
          value={site.bio}
          maxLength={BIO_LIMIT}
          rows={7}
          onChange={(e) => set({ bio: e.target.value })}
          className="rounded-md border-2 border-border bg-card px-2 py-1.5 text-sm leading-relaxed"
        />
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium">
        Fandoms (comma separated)
        <Input
          value={fandomText}
          onChange={(e) => {
            setFandomText(e.target.value)
            set({ fandoms: e.target.value.split(',').map((f) => f.trim()).filter(Boolean).slice(0, 12) })
          }}
          className={fieldClass}
        />
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium">
        Languages spoken (up to 12)
        <select
          aria-label="Add a common language"
          value={languageChoice}
          disabled={site.languages.length >= 12}
          onChange={(e) => addLanguage(e.target.value)}
          className="h-9 rounded-md border-2 border-border bg-card px-2 text-sm disabled:opacity-50"
        >
          <option value="">Add a common language…</option>
          {COMMON_LANGUAGES.map((language) => <option key={language} value={language}>{language}</option>)}
        </select>
        <Input
          value={languageText}
          placeholder="Or type languages, separated by commas"
          onChange={(e) => {
            setLanguageText(e.target.value)
            set({ languages: e.target.value.split(',').map((value) => value.trim()).filter(Boolean).slice(0, 12) })
          }}
          className={fieldClass}
        />
      </label>
      {linkEditor('socials', 'Social Links')}
      {linkEditor('otherLinks', 'Other Links')}
      <fieldset className="flex flex-col gap-3 rounded-lg border-2 border-border p-3">
        <legend className="px-1 text-xs font-medium">Comments & visibility</legend>
        <label className="flex items-start gap-2 text-xs font-medium">
          <input
            type="checkbox"
            className="mt-0.5 size-4 accent-primary"
            checked={site.commentsEnabled}
            onChange={(e) => set({ commentsEnabled: e.target.checked })}
          />
          <span>
            Allow comments on my Poke Site
            <span className="mt-1 block font-normal text-muted-foreground">
              Only logged-in users can comment. You and the commenter can delete comments. Comments are off by default.
            </span>
          </span>
        </label>
        <label className="flex items-start gap-2 text-xs font-medium">
          <input
            type="checkbox"
            className="mt-0.5 size-4 accent-primary"
            checked={site.showPokeCount}
            onChange={(e) => set({ showPokeCount: e.target.checked })}
          />
          Show how many times I&apos;ve been poked
        </label>
      </fieldset>
    </aside>
  )
}
