// store.jsx of the original: bookings, wishlist, reviews, listings and recently viewed, per signed-in user, kept in storage.
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useAuth } from './auth';
import { load, save, uid } from '../lib/storage';
import { HOTELS, TIERS, today, type Hotel, type Review } from '../lib/data';

export interface Booking {
  id: string;
  hotelId: string;
  room: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  rooms: number;
  total: number;
  status: string;
  createdAt: string;
  guest?: { name: string; phone: string; requests: string };
  coupon?: string | null;
}

function seedBookings(): Booking[] {
  const h = HOTELS;
  return [
    { id: 'BK' + uid().toUpperCase(), hotelId: h[2].id, room: 'std', checkIn: today(-60), checkOut: today(-57), guests: 2, rooms: 1, total: h[2].price * 3 * 1.12, status: 'completed', createdAt: today(-80) },
    { id: 'BK' + uid().toUpperCase(), hotelId: h[7].id, room: 'ste', checkIn: today(-25), checkOut: today(-23), guests: 2, rooms: 1, total: h[7].price * 2 * 2.1 * 1.12, status: 'completed', createdAt: today(-40) },
    { id: 'BK' + uid().toUpperCase(), hotelId: h[4].id, room: 'fam', checkIn: today(12), checkOut: today(15), guests: 4, rooms: 1, total: h[4].price * 3 * 1.45 * 1.12, status: 'confirmed', createdAt: today(-3) },
  ];
}

type Tier = (typeof TIERS)[number];

interface Api {
  hotels: Hotel[];
  byId: (id: string) => Hotel | undefined;
  bookings: Booking[];
  wish: string[];
  recent: string[];
  myReviews: Review[];
  listings: Hotel[];
  points: number;
  tier: Tier;
  nextTier: Tier | undefined;
  toggleWish: (id: string) => void;
  viewed: (id: string) => void;
  book: (b: Omit<Booking, 'id' | 'status' | 'createdAt'>) => Booking;
  cancel: (id: string) => void;
  addReview: (rv: { hotelId: string; rating: number; text: string }) => void;
  addListing: (l: Omit<Hotel, 'id'>) => void;
  removeListing: (id: string) => void;
}

const Ctx = createContext<Api | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const k = (s: string) => `${user?.email}:${s}`;
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [wish, setWish] = useState<string[]>([]);
  const [myReviews, setMyReviews] = useState<Review[]>([]);
  const [listings, setListings] = useState<Hotel[]>([]);
  const [recent, setRecent] = useState<string[]>([]);

  useEffect(() => {
    if (!user) return;
    setBookings(load<Booking[] | null>(k('bookings'), null) ?? seedBookings());
    setWish(load(k('wish'), [HOTELS[1].id, HOTELS[9].id]));
    setMyReviews(load(k('reviews'), []));
    setListings(load(k('listings'), []));
    setRecent(load(k('recent'), []));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.email]);

  useEffect(() => { if (user) save(k('bookings'), bookings); }, [bookings]); // eslint-disable-line
  useEffect(() => { if (user) save(k('wish'), wish); }, [wish]); // eslint-disable-line
  useEffect(() => { if (user) save(k('reviews'), myReviews); }, [myReviews]); // eslint-disable-line
  useEffect(() => { if (user) save(k('listings'), listings); }, [listings]); // eslint-disable-line
  useEffect(() => { if (user) save(k('recent'), recent); }, [recent]); // eslint-disable-line

  const hotels = useMemo(() => [...HOTELS, ...listings], [listings]);
  const byId = (id: string) => hotels.find((h) => h.id === id);

  const points = Math.round(bookings.filter((b) => b.status !== 'cancelled').reduce((s, b) => s + b.total / 10, 0));
  const tier = [...TIERS].reverse().find((t) => points >= t.min) as Tier;
  const nextTier = TIERS[TIERS.indexOf(tier) + 1];

  const api: Api = {
    hotels,
    byId,
    bookings,
    wish,
    recent,
    myReviews,
    listings,
    points,
    tier,
    nextTier,
    toggleWish: (id) => setWish((w) => (w.includes(id) ? w.filter((x) => x !== id) : [...w, id])),
    viewed: (id) => setRecent((r) => [id, ...r.filter((x) => x !== id)].slice(0, 6)),
    book: (b) => {
      const nb: Booking = { ...b, id: 'BK' + uid().toUpperCase(), status: 'confirmed', createdAt: new Date().toISOString() };
      setBookings((bs) => [nb, ...bs]);
      return nb;
    },
    cancel: (id) => setBookings((bs) => bs.map((b) => (b.id === id ? { ...b, status: 'cancelled' } : b))),
    addReview: (rv) => setMyReviews((r) => [{ ...rv, id: uid('rv'), date: new Date().toISOString(), name: user?.name ?? '' }, ...r]),
    addListing: (l) => setListings((ls) => [{ ...l, id: uid('L'), owner: user?.email }, ...ls]),
    removeListing: (id) => setListings((ls) => ls.filter((l) => l.id !== id)),
  };
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export const useStore = () => useContext(Ctx) as Api;

export function tripStatus(b: Booking) {
  if (b.status === 'cancelled') return 'cancelled';
  return new Date(b.checkOut) < new Date(today()) ? 'completed' : 'upcoming';
}
