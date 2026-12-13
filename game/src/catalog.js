// Dawnlight Angler catalog: every spot, species, rod, bait and quest the game can show.
// Rarity tiers drive colour, fight strength and price; spots gate the rarer half of the book.

export const RARITIES = [
  { id: 'common', label: 'Common', color: '#b8c7c2', priceMul: 1, fight: 0.7 },
  { id: 'uncommon', label: 'Uncommon', color: '#7fd08a', priceMul: 1.8, fight: 1.0 },
  { id: 'rare', label: 'Rare', color: '#5fb6e8', priceMul: 3.4, fight: 1.45 },
  { id: 'epic', label: 'Epic', color: '#c792ea', priceMul: 6.5, fight: 1.9 },
  { id: 'legendary', label: 'Legendary', color: '#ffc857', priceMul: 14, fight: 2.6 },
];

export const SPOTS = [
  {
    id: 'willow', name: 'Willow Cove', unlock: 0, depth: 'Shallows · 2–6 m',
    blurb: 'Dawn mist, glassy water, perch under the roots.',
    sky: ['#ffd9a0', '#ffb27d', '#7fb6c9'], water: ['#3d8fa8', '#14586e'], sun: '#fff3c4',
    hill: '#5d7d5a', tree: '#3f6647', weather: 'Dawn mist · calm', biteRate: 1.0,
  },
  {
    id: 'mangrove', name: 'Mangrove Channel', unlock: 180, depth: 'Channel · 4–10 m',
    blurb: 'Brackish current between red roots; catfish country.',
    sky: ['#cdeac0', '#8fc7a8', '#4e8d7c'], water: ['#2e7d74', '#0d4a4a'], sun: '#fff8d6',
    hill: '#3c6b52', tree: '#2c5741', weather: 'Humid · light current', biteRate: 1.1,
  },
  {
    id: 'falls', name: 'Crystal Falls', unlock: 520, depth: 'Plunge pool · 6–14 m',
    blurb: 'Cold, clear and loud. Trout hold in the white water.',
    sky: ['#bfe6ff', '#8fd0f2', '#5aa7d6'], water: ['#2f9ec4', '#0b5d86'], sun: '#ffffff',
    hill: '#6b8f9e', tree: '#39655e', weather: 'Bright · spray rainbows', biteRate: 1.2,
  },
  {
    id: 'moonlit', name: 'Moonlit Pier', unlock: 1100, depth: 'Night pier · 8–18 m',
    blurb: 'Lantern light on black water. Something old swims here.',
    sky: ['#1d2a52', '#31497e', '#5b7fa6'], water: ['#1d4e6e', '#082a44'], sun: '#f4f1de',
    hill: '#26354f', tree: '#1c2c3a', weather: 'Clear night · lanterns', biteRate: 1.35,
  },
];

// body/accent/fin paint the fish; pattern: stripes | spots | bands | plain | glow
export const SPECIES = [
  { id: 'sunperch', name: 'Sunperch', rarity: 0, spots: ['willow', 'mangrove'], kg: [0.2, 0.9], base: 9, body: '#f2b04e', accent: '#d96f32', fin: '#c9552e', pattern: 'stripes', note: 'Bold at dawn, first to any bait.' },
  { id: 'glassminnow', name: 'Glass Minnow', rarity: 0, spots: ['willow', 'falls'], kg: [0.05, 0.3], base: 6, body: '#cfe8e4', accent: '#8fc7bd', fin: '#a8d8ce', pattern: 'plain', note: 'Almost invisible until it flashes.' },
  { id: 'willowcarp', name: 'Willow Carp', rarity: 0, spots: ['willow', 'mangrove'], kg: [0.8, 3.4], base: 14, body: '#b98a4e', accent: '#8a6234', fin: '#7d5a30', pattern: 'spots', note: 'Slow, heavy, surprisingly stubborn.' },
  { id: 'silverdace', name: 'Silver Dace', rarity: 0, spots: ['falls', 'willow'], kg: [0.15, 0.7], base: 8, body: '#d7dee2', accent: '#93a7b2', fin: '#b9c9d1', pattern: 'bands', note: 'Darts in bright shoals below the falls.' },
  { id: 'reedpike', name: 'Reed Pike', rarity: 1, spots: ['willow', 'mangrove'], kg: [1.2, 4.8], base: 26, body: '#6f9e57', accent: '#486e38', fin: '#557f42', pattern: 'spots', note: 'Ambush hunter; hits like a thrown boot.' },
  { id: 'mossback', name: 'Mossback Catfish', rarity: 1, spots: ['mangrove', 'moonlit'], kg: [2.0, 7.5], base: 34, body: '#5d6e5a', accent: '#3e4d3c', fin: '#4a5c48', pattern: 'plain', note: 'Whiskers first, opinions later.' },
  { id: 'coraltrout', name: 'Coral Trout', rarity: 1, spots: ['falls'], kg: [0.6, 2.6], base: 30, body: '#e8836b', accent: '#c24e3a', fin: '#d96a50', pattern: 'spots', note: 'Pink as the spray at first light.' },
  { id: 'emberkoi', name: 'Ember Koi', rarity: 2, spots: ['willow', 'moonlit'], kg: [1.0, 4.2], base: 55, body: '#f2762e', accent: '#fff1dd', fin: '#e85d1f', pattern: 'bands', note: 'A drifting coal that learned to swim.' },
  { id: 'tidebass', name: 'Tide Bass', rarity: 2, spots: ['mangrove', 'moonlit'], kg: [1.5, 6.0], base: 62, body: '#4e7fa0', accent: '#2f5875', fin: '#3d6a88', pattern: 'stripes', note: 'Runs with the current, then against you.' },
  { id: 'frostling', name: 'Frostling Char', rarity: 2, spots: ['falls'], kg: [0.8, 3.8], base: 70, body: '#7fb8d8', accent: '#e8f6ff', fin: '#5f9cc4', pattern: 'spots', note: 'Cold-water jewel of the plunge pool.' },
  { id: 'lanternfish', name: 'Lanternfish', rarity: 2, spots: ['moonlit'], kg: [0.4, 1.8], base: 78, body: '#3a4a7a', accent: '#ffd76a', fin: '#2c3a63', pattern: 'glow', note: 'Carries its own small moon.' },
  { id: 'goldenmahseer', name: 'Golden Mahseer', rarity: 3, spots: ['falls', 'mangrove'], kg: [3.0, 11.0], base: 140, body: '#e8b93e', accent: '#b9831f', fin: '#d9a62b', pattern: 'bands', note: 'River royalty; the whole pool knows.' },
  { id: 'violetsturgeon', name: 'Violet Sturgeon', rarity: 3, spots: ['moonlit', 'mangrove'], kg: [5.0, 16.0], base: 175, body: '#7a5fa8', accent: '#503a78', fin: '#644c8f', pattern: 'plain', note: 'Armoured, ancient, unimpressed.' },
  { id: 'auroraeel', name: 'Aurora Eel', rarity: 3, spots: ['moonlit'], kg: [1.2, 4.5], base: 160, body: '#37c8a3', accent: '#8a6ae8', fin: '#2aa888', pattern: 'glow', note: 'A ribbon of northern light, biting.' },
  { id: 'oldwillow', name: 'Old Willow', rarity: 4, spots: ['willow'], kg: [9.0, 18.0], base: 420, body: '#8a9e4e', accent: '#f2d06b', fin: '#6e8438', pattern: 'spots', note: 'The cove legend. One angler in a hundred.' },
  { id: 'moonking', name: 'The Moon King', rarity: 4, spots: ['moonlit'], kg: [12.0, 26.0], base: 650, body: '#d9e4f2', accent: '#ffc857', fin: '#aebfd6', pattern: 'glow', note: 'Crowned in lantern light. Release him kindly.' },
];

export const RODS = [
  { id: 'bamboo', name: 'Bamboo Rod', price: 0, power: 1.0, luck: 0, desc: 'Grandfather\u2019s. Honest bend, honest fish.' },
  { id: 'willowflex', name: 'Willowflex Rod', price: 160, power: 1.25, luck: 0.04, desc: 'Casts farther, forgives a late strike.' },
  { id: 'carbon', name: 'Carbon River Rod', price: 480, power: 1.55, luck: 0.09, desc: 'Feather light, hauls like a winch.' },
  { id: 'dawnmaster', name: 'Dawnmaster Rod', price: 1200, power: 1.95, luck: 0.16, desc: 'Inlaid with sunrise. Legends notice it.' },
];

export const BAITS = [
  { id: 'worm', name: 'Garden Worms', price: 0, luck: 0, desc: 'Free, wriggly, universally understood.' },
  { id: 'corn', name: 'Honey Corn', price: 60, luck: 0.05, desc: 'Carp and koi cannot walk past it.' },
  { id: 'shrimp', name: 'River Shrimp', price: 190, luck: 0.11, desc: 'Bass and catfish lose all manners.' },
  { id: 'moonmoth', name: 'Moon Moth Lure', price: 520, luck: 0.2, desc: 'Glows. The night shift approves.' },
];

export const QUESTS = [
  { id: 'q1', name: 'First Light', goal: 'Catch 3 fish today', target: 3, reward: 40, kind: 'count' },
  { id: 'q2', name: 'Full Basket', goal: 'Catch 8 fish today', target: 8, reward: 110, kind: 'count' },
  { id: 'q3', name: 'Something Shiny', goal: 'Land a Rare or better fish', target: 1, reward: 90, kind: 'rare' },
  { id: 'q4', name: 'Heavy Hands', goal: 'Land a fish over 4 kg', target: 1, reward: 120, kind: 'heavy' },
  { id: 'q5', name: 'Market Day', goal: 'Earn 300 coins from catches', target: 300, reward: 150, kind: 'earn' },
  { id: 'q6', name: 'Two Waters', goal: 'Catch fish at 2 different spots', target: 2, reward: 100, kind: 'spots' },
];

export function speciesAtSpot(spotId) {
  return SPECIES.filter((s) => s.spots.includes(spotId));
}
export function rarityOf(species) {
  return RARITIES[species.rarity];
}
