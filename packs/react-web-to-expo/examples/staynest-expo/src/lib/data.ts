// data.js of the original, unchanged apart from TypeScript types (pre-port step 3: data files are reused as they are).
// Deterministic seeded data so every visitor sees the same catalogue
function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 9301 + 49297) % 233280) / 233280);
}
const r = rng(42);
const pick = <T,>(a: T[]): T => a[Math.floor(r() * a.length)];

export const CITIES = [
  { name: 'Goa', emoji: '🏖️', x: 22, y: 64, vibe: 'Beaches & nightlife' },
  { name: 'Jaipur', emoji: '🏰', x: 30, y: 33, vibe: 'Pink city palaces' },
  { name: 'Udaipur', emoji: '🛶', x: 25, y: 41, vibe: 'City of lakes' },
  { name: 'Munnar', emoji: '🍃', x: 31, y: 86, vibe: 'Tea hills & mist' },
  { name: 'Manali', emoji: '🏔️', x: 33, y: 13, vibe: 'Snow & adventure' },
  { name: 'Pondicherry', emoji: '🌊', x: 42, y: 78, vibe: 'French quarter' },
  { name: 'Bengaluru', emoji: '🌆', x: 34, y: 74, vibe: 'Cafés & tech' },
  { name: 'Mumbai', emoji: '🌇', x: 20, y: 54, vibe: 'Sea-face skyline' },
  { name: 'Coorg', emoji: '☕', x: 29, y: 76, vibe: 'Coffee estates' },
  { name: 'Rishikesh', emoji: '🧘', x: 38, y: 20, vibe: 'Ganga & yoga' },
];

export const TYPES = ['Resort', 'Boutique', 'Villa', 'Hotel', 'Homestay'];
export const AMENITIES = [
  { k: 'wifi', l: 'Free Wi-Fi', i: '📶' },
  { k: 'pool', l: 'Pool', i: '🏊' },
  { k: 'spa', l: 'Spa', i: '💆' },
  { k: 'breakfast', l: 'Breakfast', i: '🥐' },
  { k: 'parking', l: 'Parking', i: '🅿️' },
  { k: 'gym', l: 'Gym', i: '🏋️' },
  { k: 'pets', l: 'Pet friendly', i: '🐶' },
  { k: 'ac', l: 'Air conditioning', i: '❄️' },
  { k: 'view', l: 'Scenic view', i: '🌄' },
  { k: 'bar', l: 'Bar', i: '🍸' },
];
const GRADS = [
  ['#0ea5e9', '#6366f1'],
  ['#f97316', '#ec4899'],
  ['#10b981', '#0ea5e9'],
  ['#8b5cf6', '#ec4899'],
  ['#f59e0b', '#ef4444'],
  ['#14b8a6', '#84cc16'],
  ['#6366f1', '#a855f7'],
  ['#e11d48', '#f59e0b'],
];
const PREFIX = ['The Azure', 'Casa', 'Royal', 'Serene', 'Lotus', 'Palm Grove', 'Misty', 'Heritage', 'Coral', 'Amber', 'Saffron', 'Silver Oak', 'Banyan', 'Tidewater', 'Maple'];
const SUFFIX: Record<string, string> = { Resort: 'Resort & Spa', Boutique: 'Boutique Stay', Villa: 'Private Villas', Hotel: 'Grand Hotel', Homestay: 'Homestay' };
const ICONS: Record<string, string> = { Resort: '🏝️', Boutique: '🏡', Villa: '🏖️', Hotel: '🏨', Homestay: '🛖' };
const AREAS = ['Old Town', 'Lakeside', 'Beachfront', 'City Centre', 'Hilltop', 'Riverside', 'Market Road', 'Palace Lane'];
const REVIEWERS = ['Ananya', 'Rahul', 'Meera', 'Arjun', 'Priya', 'Vikram', 'Sneha', 'Karthik', 'Divya', 'Rohan'];
const QUOTES = [
  'Spotless rooms and the staff went out of their way for us.',
  'The view from the balcony was unreal. Breakfast spread was huge.',
  'Great value for money, will definitely come back.',
  'Location is perfect — walking distance to everything.',
  'Loved the pool and the evening live music.',
  'Check-in was quick and the bed was super comfortable.',
  'A little noisy at night, but otherwise a lovely stay.',
  'Perfect for a family trip — kids loved it.',
];

export const HOTELS: Hotel[] = Array.from({ length: 36 }, (_, i) => {
  const city = CITIES[i % CITIES.length];
  const type = pick(TYPES);
  const stars = 3 + Math.floor(r() * 3);
  const base = Math.round((1800 + stars * 1100 + r() * 4200) / 50) * 50;
  const amen = AMENITIES.filter(() => r() > 0.45).map((a) => a.k);
  if (!amen.includes('wifi')) amen.unshift('wifi');
  const rating = +(3.7 + r() * 1.3).toFixed(1);
  const reviews = Array.from({ length: 3 + Math.floor(r() * 4) }, (_, j) => ({
    id: `r${i}-${j}`,
    name: pick(REVIEWERS),
    rating: Math.min(5, Math.max(3, Math.round(rating + (r() - 0.5) * 2))),
    text: pick(QUOTES),
    date: new Date(2026, Math.floor(r() * 9), 1 + Math.floor(r() * 27)).toISOString(),
  }));
  const area = pick(AREAS);
  return {
    id: 'h' + (i + 1),
    name: `${pick(PREFIX)} ${SUFFIX[type]}`,
    city: city.name,
    area,
    type,
    icon: ICONS[type],
    stars,
    rating,
    reviewsCount: 40 + Math.floor(r() * 900),
    price: base,
    discount: r() > 0.6 ? 10 + Math.floor(r() * 4) * 5 : 0,
    amenities: amen,
    grad: GRADS[i % GRADS.length],
    roomsLeft: 1 + Math.floor(r() * 9),
    distance: +(0.3 + r() * 8).toFixed(1),
    x: city.x + (r() - 0.5) * 6,
    y: city.y + (r() - 0.5) * 6,
    freeCancel: r() > 0.35,
    reviews,
    rooms: [
      { id: 'std', name: 'Deluxe Room', beds: '1 King bed', guests: 2, size: 28, mult: 1 },
      { id: 'fam', name: 'Family Room', beds: '2 Queen beds', guests: 4, size: 40, mult: 1.45 },
      { id: 'ste', name: 'Signature Suite', beds: '1 King + living room', guests: 3, size: 62, mult: 2.1 },
    ],
    description: `${type === 'Homestay' ? 'A warm, family-run' : 'A beautifully designed'} ${type.toLowerCase()} in the ${area.toLowerCase()} area of ${city.name}, known for ${city.vibe.toLowerCase()}. Expect thoughtful service, local food and rooms made for slow mornings.`,
  };
});

export const COUPONS: Record<string, number> = { NEST10: 0.1, MONSOON15: 0.15, FIRSTSTAY: 0.2 };
export const GST = 0.12;

export const TIERS = [
  { name: 'Explorer', min: 0, color: '#64748b', perk: 'Member prices' },
  { name: 'Silver', min: 1500, color: '#94a3b8', perk: '5% off + late checkout' },
  { name: 'Gold', min: 5000, color: '#f59e0b', perk: '10% off + free breakfast' },
  { name: 'Platinum', min: 12000, color: '#8b5cf6', perk: '15% off + room upgrades' },
];

export const nightsBetween = (a: string, b: string) => Math.max(0, Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86400000));
export const today = (off = 0): string => {
  const d = new Date();
  d.setDate(d.getDate() + off);
  return d.toISOString().slice(0, 10);
};

export interface Review { id: string; name: string; rating: number; text: string; date: string; hotelId?: string }
export interface Room { id: string; name: string; beds: string; guests: number; size: number; mult: number }
export interface Hotel {
  id: string; name: string; city: string; area: string; type: string; icon: string; stars: number; rating: number; reviewsCount: number;
  price: number; discount: number; amenities: string[]; grad: string[]; roomsLeft: number; distance: number; x: number; y: number;
  freeCancel: boolean; reviews: Review[]; rooms: Room[]; description: string; owner?: string;
}
