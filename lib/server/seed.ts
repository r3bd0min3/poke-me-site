import type { PokeSite } from '../types'

type SeedSite = Omit<
  PokeSite,
  | 'userId'
  | 'updatedAt'
  | 'overlays'
  | 'sexualityFlag'
  | 'customSexualityImage'
  | 'showSexualityFlag'
  | 'showPokeCount'
  | 'commentsEnabled'
  | 'otherLinks'
  | 'displayBadges'
>

export const DEMO_PASSWORD = 'demo1234'

export const SEED_SITES: SeedSite[] = [
  {
    username: 'peach',
    displayName: 'Peach',
    avatar: '/demo/peach.png',
    bio: "hiii i'm peach!! 19, she/her, bi and very much a sanrio adult. i collect hair bows, rewatch studio ghibli movies when i'm sad and i will absolutely talk your ear off about sailor moon. looking for friends to do long-distance movie nights with + people to trade stickers with. poke me if you like cute things, strawberry milk or crying at Spirited Away.",
    age: 19,
    pronouns: 'she/her',
    sexuality: 'Bisexual',
    languages: ['English'], mbti: 'ENFP', avatarShape: 'circle',
    fandoms: ['Sanrio', 'Studio Ghibli', 'Sailor Moon'],
    tags: ['coquette', 'stickers', 'movie nights'],
    socials: [
      { label: 'instagram @peachbows', url: 'https://instagram.com' },
      { label: 'pinterest', url: 'https://pinterest.com' },
    ],
    theme: { background: '#fbd3df', card: '#fff7f9', border: '#c2185b', text: '#5a1030', font: 'cute' },
    blocks: [
      { id: 'p1', type: 'text', width: 4, content: 'welcome to my lil corner of the internet <3', font: 'cute', size: 'xl', align: 'left' },
      { id: 'p2', type: 'sticker', width: 2, src: '/demo/sticker-bow.png', alt: 'pink satin bow sticker', rotate: -8 },
      { id: 'p3', type: 'music', width: 3, source: 'youtube', ref: 'jfKfPfyJRdk', title: 'lofi to make bows to', style: 'vinyl' },
      { id: 'p4', type: 'sticker', width: 3, src: '/demo/sticker-cherries.png', alt: 'cherry sticker', rotate: 6 },
      {
        id: 'p5',
        type: 'shelf',
        width: 6,
        heading: 'comfort watches',
        items: [
          { id: 's1', title: 'Spirited Away', year: '2001', poster: '', kind: 'movie' },
          { id: 's2', title: 'Sailor Moon', year: '1992', poster: '', kind: 'series' },
          { id: 's3', title: "Kiki's Delivery Service", year: '1989', poster: '', kind: 'movie' },
        ],
      },
    ],
  },
  {
    username: 'juniper',
    displayName: 'Juniper',
    avatar: '/demo/juniper.png',
    bio: '22 · she/they · lesbian. i press flowers, play way too much stardew valley and think about twin peaks every single day. currently learning to bind books. would love a pen pal who also listens to hozier on loop.',
    age: 22,
    pronouns: 'she/they',
    sexuality: 'Lesbian',
    languages: ['English'], mbti: 'INFJ', avatarShape: 'circle',
    fandoms: ['Twin Peaks', 'Stardew Valley', 'Hozier'],
    tags: ['cottagecore', 'bookbinding', 'pen pals'],
    socials: [{ label: 'tumblr', url: 'https://tumblr.com' }],
    theme: { background: '#e3ead9', card: '#fbf8f1', border: '#3f5a3a', text: '#26331f', font: 'serif' },
    blocks: [
      { id: 'j1', type: 'text', width: 6, content: 'a garden, a moth, a very long letter.', font: 'handwritten', size: 'xl', align: 'center' },
      { id: 'j2', type: 'music', width: 4, source: 'youtube', ref: 'PVjiKRfKpPI', title: 'Hozier — Take Me to Church', style: 'cassette' },
      { id: 'j3', type: 'sticker', width: 2, src: '/demo/sticker-mushroom.png', alt: 'toadstool mushroom sticker', rotate: 4 },
      {
        id: 'j4',
        type: 'shelf',
        width: 6,
        heading: 'on the nightstand',
        items: [
          { id: 's1', title: 'Twin Peaks', year: '1990', poster: '', kind: 'series' },
          { id: 's2', title: 'Portrait of a Lady on Fire', year: '2019', poster: '', kind: 'movie' },
        ],
      },
    ],
  },
  {
    username: 'milo',
    displayName: 'Milo',
    avatar: '/demo/milo.png',
    bio: "milo, 24, he/him, gay. pixel artist by night. i've watched arcane four times and i'm not done. animal crossing island is called froglet. looking for co-op gaming buddies and people who send each other memes at 3am.",
    age: 24,
    pronouns: 'he/him',
    sexuality: 'Gay',
    languages: ['English'], mbti: 'INTP', avatarShape: 'square',
    fandoms: ['Arcane', 'Animal Crossing', 'Studio Ghibli'],
    tags: ['pixel art', 'co-op games', 'frogs'],
    socials: [
      { label: 'itch.io', url: 'https://itch.io' },
      { label: 'bluesky', url: 'https://bsky.app' },
    ],
    theme: { background: '#d7ecf5', card: '#ffffff', border: '#1f4b5e', text: '#123040', font: 'pixel' },
    blocks: [
      { id: 'm1', type: 'text', width: 6, content: 'PRESS START TO BE FRIENDS', font: 'pixel', size: 'xl', align: 'center' },
      {
        id: 'm2',
        type: 'shelf',
        width: 4,
        heading: 'currently obsessed',
        items: [
          { id: 's1', title: 'Arcane', year: '2021', poster: '', kind: 'series' },
          { id: 's2', title: "Howl's Moving Castle", year: '2004', poster: '', kind: 'movie' },
        ],
      },
      { id: 'm3', type: 'text', width: 2, content: 'fav frog fact: some frogs can freeze solid and thaw out fine.', font: 'retro', size: 'sm', align: 'left' },
    ],
  },
  {
    username: 'ren',
    displayName: 'Ren',
    avatar: '/demo/ren.png',
    bio: '20, they/them, pan. film photography + night walks. hunter x hunter changed my brain chemistry. i rate every movie i watch on letterboxd and i will judge you (lovingly). fleabag is the best show ever made, fight me.',
    age: 20,
    pronouns: 'they/them',
    sexuality: 'Pansexual',
    languages: ['English'], mbti: 'ISTP', avatarShape: 'circle',
    fandoms: ['Hunter x Hunter', 'Fleabag', 'A24'],
    tags: ['film photography', 'letterboxd', 'night walks'],
    socials: [{ label: 'letterboxd', url: 'https://letterboxd.com' }],
    theme: { background: '#1d1a33', card: '#2b2650', border: '#b7a6ff', text: '#efeaff', font: 'retro' },
    blocks: [
      { id: 'r1', type: 'text', width: 6, content: 'shot on 35mm, developed at 2am', font: 'retro', size: 'lg', align: 'left' },
      {
        id: 'r2',
        type: 'shelf',
        width: 6,
        heading: '5 stars only',
        items: [
          { id: 's1', title: 'Fleabag', year: '2016', poster: '', kind: 'series' },
          { id: 's2', title: 'Everything Everywhere All at Once', year: '2022', poster: '', kind: 'movie' },
          { id: 's3', title: 'Hunter x Hunter', year: '2011', poster: '', kind: 'series' },
        ],
      },
    ],
  },
  {
    username: 'sol',
    displayName: 'Sol',
    avatar: '/demo/sol.png',
    bio: "Sol, 27, he/him, straight. Forever DM, occasional player. Lord of the Rings extended editions are a personality trait. Looking for people to join a weekly online D&D one-shot and swap Star Wars theories.",
    age: 27,
    pronouns: 'he/him',
    sexuality: 'Straight',
    languages: ['English'], mbti: 'ENTP', avatarShape: 'square',
    fandoms: ['Lord of the Rings', 'D&D', 'Star Wars'],
    tags: ['tabletop', 'worldbuilding'],
    socials: [{ label: 'discord server', url: 'https://discord.com' }],
    theme: { background: '#f3e6cf', card: '#fffaf0', border: '#7a4a12', text: '#3b2408', font: 'serif' },
    blocks: [
      { id: 'o1', type: 'text', width: 6, content: 'Roll for initiative. Then roll to be my friend.', font: 'serif', size: 'lg', align: 'center' },
      {
        id: 'o2',
        type: 'shelf',
        width: 6,
        heading: 'Rewatch every winter',
        items: [
          { id: 's1', title: 'The Lord of the Rings: The Fellowship of the Ring', year: '2001', poster: '', kind: 'movie' },
          { id: 's2', title: 'Andor', year: '2022', poster: '', kind: 'series' },
        ],
      },
    ],
  },
]
