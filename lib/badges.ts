import type { BadgeDefinition, BadgeRarity } from '@/lib/types'

export const CREATOR_USERNAME = 'rebdoomer'

export const CREATOR_BADGE: BadgeDefinition = {
  id: 'verified-creator',
  title: 'Verified Creator',
  description: 'The unique verified owner of Poke Me!',
  kind: 'creator',
  rarity: 'legendary',
  verified: true,
}

export const BADGE_DEFINITIONS: BadgeDefinition[] = [
  {
    id: 'beta-tester',
    title: 'Beta Tester!',
    description: 'You joined Poke Me! during this version’s beta rollout.',
    kind: 'beta',
    rarity: 'rare',
    verified: true,
  },
  { id: 'basic-commenter', title: 'Basic Commenter', description: 'Leave 1 comment on someone’s Poke Site.', kind: 'comments', rarity: 'common', threshold: 1 },
  { id: 'avid-commenter', title: 'Avid Commenter', description: 'Leave 10 comments on Poke Sites.', kind: 'comments', rarity: 'uncommon', threshold: 10 },
  { id: 'absolute-loudmouth', title: 'Absolute Loudmouth!', description: 'Leave 50 comments on Poke Sites.', kind: 'comments', rarity: 'rare', threshold: 50 },
  { id: 'conversation-starter', title: 'Conversation Starter', description: 'Leave 150 comments on Poke Sites.', kind: 'comments', rarity: 'epic', threshold: 150 },
  { id: 'legendary-yapper', title: 'Legendary Yapper', description: 'Leave 500 comments on Poke Sites.', kind: 'comments', rarity: 'epic', threshold: 500 },
  { id: 'eternal-chatterbox', title: 'Eternal Chatterbox', description: 'Leave 1,000 comments on Poke Sites.', kind: 'comments', rarity: 'legendary', threshold: 1000 },
  { id: 'first-poke-given', title: 'First Poke', description: 'Send your first poke.', kind: 'pokesGiven', rarity: 'common', threshold: 1 },
  { id: 'friendly-face', title: 'Friendly Face', description: 'Send 10 pokes.', kind: 'pokesGiven', rarity: 'uncommon', threshold: 10 },
  { id: 'poke-enthusiast', title: 'Poke Enthusiast', description: 'Send 50 pokes.', kind: 'pokesGiven', rarity: 'rare', threshold: 50 },
  { id: 'poke-champion', title: 'Poke Champion', description: 'Send 200 pokes.', kind: 'pokesGiven', rarity: 'epic', threshold: 200 },
  { id: 'poke-legend', title: 'Poke Legend', description: 'Send 500 pokes.', kind: 'pokesGiven', rarity: 'epic', threshold: 500 },
  { id: 'poke-icon', title: 'Poke Icon', description: 'Send 1,000 pokes.', kind: 'pokesGiven', rarity: 'legendary', threshold: 1000 },
  { id: 'first-poke-received', title: 'First Impression', description: 'Receive your first poke.', kind: 'pokesReceived', rarity: 'common', threshold: 1 },
  { id: 'popular-pal', title: 'Popular Pal', description: 'Receive 10 pokes.', kind: 'pokesReceived', rarity: 'uncommon', threshold: 10 },
  { id: 'poke-magnet', title: 'Poke Magnet', description: 'Receive 50 pokes.', kind: 'pokesReceived', rarity: 'rare', threshold: 50 },
  { id: 'beloved-by-the-pokeverse', title: 'Beloved by the Pokeverse', description: 'Receive 200 pokes.', kind: 'pokesReceived', rarity: 'epic', threshold: 200 },
  { id: 'poke-celebrity', title: 'Poke Celebrity', description: 'Receive 500 pokes.', kind: 'pokesReceived', rarity: 'epic', threshold: 500 },
  { id: 'poke-royalty', title: 'Poke Royalty', description: 'Receive 1,000 pokes.', kind: 'pokesReceived', rarity: 'legendary', threshold: 1000 },
  { id: 'first-nuzzle-given', title: 'First Nuzzle', description: 'Nuzzle your first post.', kind: 'nuzzlesGiven', rarity: 'common', threshold: 1 },
  { id: 'nuzzle-friend', title: 'Nuzzle Friend', description: 'Nuzzle 10 posts.', kind: 'nuzzlesGiven', rarity: 'uncommon', threshold: 10 },
  { id: 'nuzzle-enthusiast', title: 'Nuzzle Enthusiast', description: 'Nuzzle 50 posts.', kind: 'nuzzlesGiven', rarity: 'rare', threshold: 50 },
  { id: 'nuzzle-champion', title: 'Nuzzle Champion', description: 'Nuzzle 200 posts.', kind: 'nuzzlesGiven', rarity: 'epic', threshold: 200 },
  { id: 'nuzzle-legend', title: 'Nuzzle Legend', description: 'Nuzzle 500 posts.', kind: 'nuzzlesGiven', rarity: 'epic', threshold: 500 },
  { id: 'nuzzle-icon', title: 'Nuzzle Icon', description: 'Nuzzle 1,000 posts.', kind: 'nuzzlesGiven', rarity: 'legendary', threshold: 1000 },
  { id: 'first-nuzzle-received', title: 'First Nuzzle Received', description: 'Receive your first Nuzzle on a post.', kind: 'nuzzlesReceived', rarity: 'common', threshold: 1 },
  { id: 'nuzzle-magnet', title: 'Nuzzle Magnet', description: 'Receive 10 Nuzzles on your posts.', kind: 'nuzzlesReceived', rarity: 'uncommon', threshold: 10 },
  { id: 'nuzzle-favorite', title: 'Community Favorite', description: 'Receive 50 Nuzzles on your posts.', kind: 'nuzzlesReceived', rarity: 'rare', threshold: 50 },
  { id: 'nuzzle-beloved', title: 'Beloved Creator', description: 'Receive 200 Nuzzles on your posts.', kind: 'nuzzlesReceived', rarity: 'epic', threshold: 200 },
  { id: 'nuzzle-celebrity', title: 'Nuzzle Celebrity', description: 'Receive 500 Nuzzles on your posts.', kind: 'nuzzlesReceived', rarity: 'epic', threshold: 500 },
  { id: 'nuzzle-royalty', title: 'Nuzzle Royalty', description: 'Receive 1,000 Nuzzles on your posts.', kind: 'nuzzlesReceived', rarity: 'legendary', threshold: 1000 },
]

export const BADGE_BY_ID = new Map(
  [CREATOR_BADGE, ...BADGE_DEFINITIONS].map((badge) => [badge.id, badge]),
)

export const BADGE_RARITY_COLORS: Record<BadgeRarity, { background: string; border: string; text: string }> = {
  common: { background: '#fde2ea', border: '#ee9eb8', text: '#76223f' },
  uncommon: { background: '#f8c5d5', border: '#df6f96', text: '#64152f' },
  rare: { background: '#f2dfff', border: '#cb8be8', text: '#5d2875' },
  epic: { background: '#e5c4ff', border: '#a96bd2', text: '#48215f' },
  legendary: { background: '#d8b5ff', border: '#8950bd', text: '#35134e' },
}
