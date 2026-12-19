// pages/Hotel.jsx of the original: gallery, details, rooms, reviews, the booking box, the confirm dialog and the confirmation.
import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, Share, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, Heart, MapPin, Share2, Star, Users, BedDouble, Maximize, ShieldCheck, Tag } from 'lucide-react-native';
import { useStore, type Booking } from '../state/store';
import { useToast } from '../state/toast';
import { AMENITIES, COUPONS, GST, nightsBetween, today } from '../lib/data';
import { inr } from '../lib/storage';
import { dateString, dayMonthYear } from '../lib/format';
import { Cover } from './HotelCard';
import { Page } from './Layout';
import { Badge, Btn, Card, Empty, Field, Grad, H1, H3, Label, Modal, Progress, Stars } from '../ui/kit';
import { S, T, font, size } from '../ui/text';
import { useTheme } from '../ui/theme';
import { alpha, BAD, GOOD } from '../ui/tokens';

export default function Hotel() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { byId, wish, toggleWish, book, viewed, myReviews, addReview, tier } = useStore();
  const toast = useToast();
  const h = byId(String(id));
  const [room, setRoom] = useState('std');
  const [dates, setDates] = useState({ in: today(7), out: today(9) });
  const [guests, setGuests] = useState(2);
  const [rooms, setRooms] = useState(1);
  const [coupon, setCoupon] = useState('');
  const [applied, setApplied] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [done, setDone] = useState<Booking | null>(null);
  const [guest, setGuest] = useState({ name: '', phone: '', requests: '' });
  const [rv, setRv] = useState({ rating: 5, text: '' });
  const [photo, setPhoto] = useState(0);

  useEffect(() => {
    if (h) viewed(h.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const reviews = useMemo(() => (h ? [...myReviews.filter((r) => r.hotelId === h.id), ...h.reviews] : []), [h, myReviews]);
  if (!h)
    return (
      <Page>
        <Empty icon="🏚️" title="Hotel not found" action={<Btn label="Back to explore" kind="primary" link style={{ alignSelf: 'center' }} onPress={() => router.navigate('/')} />} />
      </Page>
    );

  const r = h.rooms.find((x) => x.id === room)!;
  const nights = nightsBetween(dates.in, dates.out);
  const rate = Math.round(h.price * r.mult * (1 - h.discount / 100));
  const sub = rate * nights * rooms;
  const tierOff = ({ Explorer: 0, Silver: 0.05, Gold: 0.1, Platinum: 0.15 } as Record<string, number>)[tier.name] || 0;
  const loyalty = Math.round(sub * tierOff);
  const couponOff = applied ? Math.round((sub - loyalty) * COUPONS[applied]) : 0;
  const taxes = Math.round((sub - loyalty - couponOff) * GST);
  const total = sub - loyalty - couponOff + taxes;
  const capacityOk = guests <= r.guests * rooms;
  const liked = wish.includes(h.id);
  const dist = [5, 4, 3, 2, 1].map((s) => ({ s, n: reviews.filter((x) => x.rating === s).length }));
  const avg = reviews.length ? (reviews.reduce((a, b) => a + b.rating, 0) / reviews.length).toFixed(1) : h.rating;

  function applyCoupon() {
    const c = coupon.trim().toUpperCase();
    if (COUPONS[c]) {
      setApplied(c);
      toast(`Coupon ${c} applied — ${COUPONS[c] * 100}% off 🎉`);
    } else toast('Invalid coupon code', 'error');
  }

  function confirmBooking() {
    // required fields and the phone pattern are the browser's checks (a native alert here, form.09)
    if (!guest.name || !guest.phone) return Alert.alert('Please fill out this field.');
    if (!/^[0-9+ ]{10,14}$/.test(guest.phone)) return Alert.alert('Please match the requested format.');
    const b = book({ hotelId: h!.id, room, checkIn: dates.in, checkOut: dates.out, guests, rooms, total, guest, coupon: applied });
    setConfirm(false);
    setDone(b);
    // confetti() is not ported (an animation)
  }

  const muted = { color: t.c.muted };
  const cellLabel = [size(13.6), font('600'), muted, { lineHeight: 22.5 }];
  const billRow = { flexDirection: 'row' as const, justifyContent: 'space-between' as const };

  return (
    <>
      <Page>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <Btn label="Back" kind="ghost" sm icon={ArrowLeft} row onPress={() => (router.canGoBack() ? router.back() : router.navigate('/'))} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
            <Btn
              label="Share"
              kind="ghost"
              sm
              icon={Share2}
              row
              onPress={() => {
                // navigator.clipboard has no module in the dependencies: the link goes to the share sheet
                Share.share({ message: `staynest-expo://hotel/${h.id}` }).catch(() => {});
                toast('Link copied to clipboard');
              }}
            />
            <Btn label={liked ? 'Saved' : 'Save'} kind={liked ? 'danger' : 'ghost'} sm icon={Heart} row onPress={() => toggleWish(h.id)} />
          </View>
        </View>

        {/* .gallery: one column below 1000px, gap 10 */}
        <View style={{ gap: 10 }}>
          <Cover h={{ grad: photo % 2 ? [h.grad[1], h.grad[0]] : h.grad, icon: ['🏨', '🛏️', '🏊', '🍽️', '🌅'][photo] || h.icon }} height={340} style={{ borderRadius: t.radius }}>
            <View style={{ position: 'absolute', bottom: 14, flexDirection: 'row', gap: 6, zIndex: 2 }}>
              {[0, 1, 2, 3, 4].map((i) => (
                <Pressable
                  key={i}
                  accessibilityRole="button"
                  accessibilityLabel={`Photo ${i + 1}`}
                  onPress={() => setPhoto(i)}
                  style={{ width: photo === i ? 24 : 8, height: 8, borderRadius: 999, backgroundColor: photo === i ? '#ffffff' : 'rgba(255, 255, 255, 0.5)' }}
                />
              ))}
            </View>
          </Cover>
          {/* .thumbs: two columns, gap 10; .thumb a button (13.333px, line-height normal, padding 1 6), white 700 on its gradient */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {['🛏️ Rooms', '🏊 Pool', '🍽️ Dining', '🌅 Views'].map((x, i) => (
              <Pressable key={x} accessibilityRole="button" accessibilityLabel={x} onPress={() => setPhoto(i + 1)} style={{ width: '48.5%', flexGrow: 1 }}>
                <Grad deg={135} colors={[h.grad[(i + 1) % 2], h.grad[i % 2]]} style={{ borderRadius: t.radius, paddingVertical: 1, paddingHorizontal: 6, alignItems: 'center' }}>
                  <T style={[{ fontSize: 13.333, lineHeight: undefined, includeFontPadding: false, color: '#ffffff' }, font('700')]}>{x}</T>
                </Grad>
              </Pressable>
            ))}
          </View>
        </View>

        {/* .detail-grid: one column below 1000px; .col a column with gap var(--gap) */}
        <View style={{ gap: t.gap }}>
          <Card>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
              <Badge text={h.type} />
              <T style={muted}>{'★'.repeat(h.stars)}</T>
              {h.freeCancel ? <Badge text="Free cancellation" tone="good" /> : null}
            </View>
            <H1 style={{ marginTop: 10 }}>{h.name}</H1>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <MapPin size={15} color={t.c.muted} />
              <T style={[muted, { flexShrink: 1 }]}>
                {h.area}, {h.city} · {h.distance} km from centre
              </T>
            </View>
            <T style={{ marginBottom: 8 }}>{h.description}</T>
            <H3 style={{ marginTop: 18 }}>Amenities</H3>
            {/* .amen-grid: auto-fill minmax(160px, 1fr), gap 8, margin-top 8: one column in 306 (2 x 160 + 8 > 306) */}
            <View style={{ gap: 8, marginTop: 8 }}>
              {AMENITIES.map((a) => {
                const on = h.amenities.includes(a.k);
                return (
                  <View key={a.k} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 10, backgroundColor: t.c.surface2, opacity: on ? 1 : 0.35 }}>
                    <T style={[size(14.4), on ? null : { textDecorationLine: 'line-through' }]}>{a.i}</T>
                    <T style={[size(14.4), on ? null : { textDecorationLine: 'line-through' }]}>{a.l}</T>
                  </View>
                );
              })}
            </View>
          </Card>

          <Card>
            <H3>Choose your room</H3>
            {/* .rooms: auto-fit minmax(190px, 1fr), gap 10, margin-top 10: one column here */}
            <View style={{ gap: 10, marginTop: 10 }}>
              {h.rooms.map((x) => {
                const p = Math.round(h.price * x.mult * (1 - h.discount / 100));
                const on = room === x.id;
                return (
                  // .room: a button column, gap 4, padding 14, border 2; active: accent border and accent-soft, 2 dp up
                  <Pressable
                    key={x.id}
                    accessibilityRole="button"
                    accessibilityLabel={`${x.name} ${x.beds} up to ${x.guests} · ${x.size} m² ${inr(p)} /night`}
                    onPress={() => setRoom(x.id)}
                    style={{
                      gap: 4,
                      padding: 14,
                      borderRadius: t.radius,
                      borderWidth: 2,
                      borderColor: on ? t.accent : t.c.border,
                      backgroundColor: on ? t.accentSoft : t.c.surface2,
                      transform: [{ translateY: on ? -2 : 0 }],
                    }}
                  >
                    <T style={[{ fontSize: 13.333, lineHeight: undefined }, font('700')]}>{x.name}</T>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
                      <BedDouble size={14} color={t.c.muted} />
                      <T style={[size(13.6), muted]}>{x.beds}</T>
                    </View>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
                      <Users size={14} color={t.c.muted} />
                      <T style={[size(13.6), muted]}>up to {x.guests} ·</T>
                      <Maximize size={14} color={t.c.muted} />
                      <T style={[size(13.6), muted]}>{x.size} m²</T>
                    </View>
                    <T style={[size(18.4), font('800')]}>
                      {inr(p)}
                      <S style={{ fontSize: 15.33, fontWeight: '400', color: t.c.muted }}> /night</S>
                    </T>
                  </Pressable>
                );
              })}
            </View>
          </Card>

          <Card>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <H3>Guest reviews</H3>
              {/* .rating.big: #16a34a, white 700 .95rem, padding 4 10, radius 8 */}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#16a34a', paddingVertical: 4, paddingHorizontal: 10, borderRadius: 8 }}>
                <Star size={16} color="#ffffff" fill="#ffffff" />
                <T style={[size(15.2), font('700'), { color: '#ffffff' }]}>
                  {avg} · {h.reviewsCount + reviews.length - h.reviews.length} reviews
                </T>
              </View>
            </View>
            {/* .review-bars: gap 6, margin 12 0; .rbar: columns 30 / 1fr / 30, gap 10, .85rem */}
            <View style={{ gap: 6, marginVertical: 12 }}>
              {dist.map((d) => (
                <View key={d.s} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <T style={[size(13.6), { width: 30 }]}>{d.s}★</T>
                  <View style={{ flex: 1 }}>
                    <Progress value={reviews.length ? (d.n / reviews.length) * 100 : 0} />
                  </View>
                  <T style={[size(11.33), muted, { width: 30 }]}>{d.n}</T>
                </View>
              ))}
            </View>
            {/* .review-form: a wrapping row, gap 10, centred, padding 12, surface-2; the input flex 1, min-width 180 */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, padding: 12, backgroundColor: t.c.surface2, borderRadius: t.radius }}>
              <Stars value={rv.rating} onChange={(v) => setRv({ ...rv, rating: v })} size={22} />
              <View style={{ flexGrow: 1, flexBasis: 0, minWidth: 180 }}>
                <Field value={rv.text} onChangeText={(v) => setRv({ ...rv, text: v })} placeholder="Share your experience…" />
              </View>
              <Btn
                label="Post"
                kind="primary"
                row
                onPress={() => {
                  if (rv.text.trim().length < 5) return toast('Write a few more words', 'error');
                  addReview({ hotelId: h.id, ...rv });
                  setRv({ rating: 5, text: '' });
                  toast('Thanks for your review! ⭐');
                }}
              />
            </View>
            {/* .reviews: a column, gap 14, margin-top 14; .review a row, gap 12, the 36 dp avatar */}
            <View style={{ gap: 14, marginTop: 14 }}>
              {reviews.map((x) => (
                <View key={x.id} style={{ flexDirection: 'row', gap: 12 }}>
                  <View style={{ width: 36, height: 36, borderRadius: 18, borderWidth: 2, borderColor: t.accent, backgroundColor: t.accentSoft, alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <T style={[{ fontSize: 18, lineHeight: undefined, includeFontPadding: false }, font('700')]}>{x.name[0]}</T>
                  </View>
                  <View style={{ flexShrink: 1 }}>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
                      <T style={font('700')}>{x.name}</T>
                      <Stars value={x.rating} size={13} />
                      <T style={[size(12.5), muted]}>{dayMonthYear(x.date)}</T>
                    </View>
                    <T style={{ marginBottom: 8 }}>{x.text}</T>
                  </View>
                </View>
              ))}
            </View>
          </Card>

          {/* aside.card.booking-box: a column, gap 12 (static below 1000px) */}
          <Card style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <T style={{ lineHeight: 25.6 * 1.5 }}>
                {h.discount > 0 ? <S style={{ color: t.c.muted, textDecorationLine: 'line-through' }}>{inr(h.price * r.mult)}</S> : null}{' '}
                <S style={{ fontSize: 25.6, fontWeight: '800' }}>{inr(rate)}</S>
                <S style={{ fontSize: 12.5, color: t.c.muted }}> / night</S>
              </T>
              {h.roomsLeft <= 3 ? <Badge text={`${h.roomsLeft} left!`} tone="bad" /> : null}
            </View>
            {/* .date-grid: two columns, gap 8; inline labels on the 22.5 strut */}
            <View style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <T style={cellLabel}>Check-in</T>
                  <Field value={dates.in} onChangeText={(v) => setDates({ ...dates, in: v })} name="" />
                </View>
                <View style={{ flex: 1 }}>
                  <T style={cellLabel}>Check-out</T>
                  <Field value={dates.out} onChangeText={(v) => setDates({ ...dates, out: v })} name="" />
                </View>
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <T style={cellLabel}>Guests</T>
                  <Field keyboardType="number-pad" value={String(guests)} onChangeText={(v) => setGuests(Math.min(12, Math.max(1, +v || 1)))} name="" />
                </View>
                <View style={{ flex: 1 }}>
                  <T style={cellLabel}>Rooms</T>
                  <Field keyboardType="number-pad" value={String(rooms)} onChangeText={(v) => setRooms(Math.min(5, Math.max(1, +v || 1)))} name="" />
                </View>
              </View>
            </View>
            {!capacityOk ? (
              <View style={{ paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10, backgroundColor: alpha(BAD, 0.12) }}>
                <T style={[size(14.4), { color: BAD }]}>
                  {r.name} fits {r.guests} guests per room — add a room or pick a larger one.
                </T>
              </View>
            ) : null}
            {/* .coupon: a row, gap 8, centred, muted */}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Tag size={15} color={t.c.muted} />
              <View style={{ flex: 1 }}>
                <Field value={coupon} onChangeText={setCoupon} placeholder="Coupon (try NEST10)" />
              </View>
              <Btn label="Apply" kind="soft" sm row onPress={applyCoupon} />
            </View>
            {/* .bill: a column, gap 8, padding 12, surface-2, .9rem; rows space-between */}
            <View style={{ gap: 8, padding: 12, borderRadius: t.radius, backgroundColor: t.c.surface2 }}>
              <View style={billRow}>
                <T style={size(14.4)}>
                  {inr(rate)} × {nights} night{nights !== 1 ? 's' : ''} × {rooms} room{rooms > 1 ? 's' : ''}
                </T>
                <T style={size(14.4)}>{inr(sub)}</T>
              </View>
              {loyalty > 0 ? (
                <View style={billRow}>
                  <T style={[size(14.4), { color: GOOD }]}>{tier.name} member discount</T>
                  <T style={[size(14.4), { color: GOOD }]}>−{inr(loyalty)}</T>
                </View>
              ) : null}
              {couponOff > 0 ? (
                <View style={billRow}>
                  <T style={[size(14.4), { color: GOOD }]}>Coupon {applied}</T>
                  <T style={[size(14.4), { color: GOOD }]}>−{inr(couponOff)}</T>
                </View>
              ) : null}
              <View style={billRow}>
                <T style={size(14.4)}>GST ({GST * 100}%)</T>
                <T style={size(14.4)}>{inr(taxes)}</T>
              </View>
              <View style={[billRow, { borderTopWidth: 1, borderStyle: 'dashed', borderColor: t.c.border, paddingTop: 8 }]}>
                <T style={[size(15.12), font('800')]}>Total</T>
                <T style={[size(15.12), font('800')]}>{inr(total)}</T>
              </View>
            </View>
            <Btn label="Reserve now" kind="primary" block disabled={!nights || !capacityOk} onPress={() => setConfirm(true)} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 10, marginBottom: 8 }}>
              <ShieldCheck size={14} color={t.c.muted} />
              <T style={[size(13.6), muted, { textAlign: 'center', flexShrink: 1 }]}>You won&apos;t be charged yet · earn {Math.round(total / 10)} points</T>
            </View>
          </Card>
        </View>
      </Page>

      <Modal open={confirm} onClose={() => setConfirm(false)} title="Confirm your booking">
        <View style={{ gap: 8 }}>
          {/* .summary: a column, padding 12, accent-soft */}
          <View style={{ padding: 12, borderRadius: t.radius, backgroundColor: t.accentSoft }}>
            <T style={font('700')}>{h.name}</T>
            <T style={muted}>
              {r.name} · {nights} nights · {guests} guests
            </T>
            <T style={muted}>
              {dateString(dates.in)} → {dateString(dates.out)}
            </T>
          </View>
          <Label text="Lead guest name" style={{ marginTop: 6 }} />
          <Field value={guest.name} onChangeText={(v) => setGuest({ ...guest, name: v })} />
          <Label text="Mobile number" style={{ marginTop: 6 }} />
          <Field keyboardType="phone-pad" value={guest.phone} onChangeText={(v) => setGuest({ ...guest, phone: v })} placeholder="10-digit mobile" />
          <Label text="Special requests" style={{ marginTop: 6 }} />
          <Field rows={2} value={guest.requests} onChangeText={(v) => setGuest({ ...guest, requests: v })} placeholder="Early check-in, high floor…" />
          <Label text="Payment" style={{ marginTop: 6 }} />
          {/* .seg: a row, surface-2, 1 dp border, padding 4, gap 4; buttons flex 1, padding 8, 600 */}
          <View style={{ flexDirection: 'row', gap: 4, padding: 4, borderWidth: 1, borderColor: t.c.border, borderRadius: t.radius * 0.7, backgroundColor: t.c.surface2 }}>
            <Pressable accessibilityRole="button" accessibilityLabel="💳 Pay at hotel" style={{ flex: 1, padding: 8, borderRadius: t.radius * 0.5, backgroundColor: t.c.surface, alignItems: 'center', elevation: 1 }}>
              <T style={[font('600'), { color: t.accent }]}>💳 Pay at hotel</T>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="📱 UPI (demo)"
              onPress={() => toast('Demo app — online payment is simulated', 'info')}
              style={{ flex: 1, padding: 8, borderRadius: t.radius * 0.5, alignItems: 'center' }}
            >
              <T style={[font('600'), muted]}>📱 UPI (demo)</T>
            </Pressable>
          </View>
          <Btn label={`Confirm & pay ${inr(total)}`} kind="primary" block onPress={confirmBooking} />
        </View>
      </Modal>

      <Modal open={!!done} onClose={() => setDone(null)} title="Booking confirmed 🎉">
        {done ? (
          <View style={{ alignItems: 'stretch' }}>
            {/* .success-check: 84 round, good, white 42px, margin 0 auto 12, a 12 dp ring of good at 20% */}
            <View style={{ width: 84, height: 84, borderRadius: 42, alignSelf: 'center', marginBottom: 12, backgroundColor: GOOD, alignItems: 'center', justifyContent: 'center', boxShadow: `0 0 0 12px ${alpha(GOOD, 0.2)}` }}>
              <T style={{ fontSize: 42, lineHeight: 63, color: '#ffffff' }}>✓</T>
            </View>
            <T accessibilityRole="header" style={[size(22.5, 1.2), font('700'), { letterSpacing: -0.225, marginBottom: 6, textAlign: 'center' }]}>
              You&apos;re going to {h.city}!
            </T>
            <T style={[muted, { textAlign: 'center', marginBottom: 8 }]}>
              Booking ID <S style={{ fontWeight: '700' }}>{done.id}</S> · confirmation sent to your email
            </T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
              <Btn
                label="View my trips"
                kind="primary"
                link
                row
                onPress={() => {
                  setDone(null);
                  router.push('/trips');
                }}
              />
              <Btn label="Close" kind="ghost" row onPress={() => setDone(null)} />
            </View>
          </View>
        ) : null}
      </Modal>
    </>
  );
}
