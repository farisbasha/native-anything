// pages/Trips.jsx of the original: tabs by status, the trip cards, the cancel dialog and the invoice dialog.
import { useState } from 'react';
import { Pressable, Share, View } from 'react-native';
import { router } from 'expo-router';
import { CalendarPlus, Printer, CircleX, MapPin, Clock } from 'lucide-react-native';
import { useStore, tripStatus, type Booking } from '../state/store';
import { useToast } from '../state/toast';
import { inr } from '../lib/storage';
import { nightsBetween, today, type Hotel } from '../lib/data';
import { dmy, weekdayDayMonth } from '../lib/format';
import { Page } from './Layout';
import { Badge, Btn, Card, Empty, Modal, PageHead, Tabs, Grad } from '../ui/kit';
import { S, T, font, size } from '../ui/text';
import { useTheme } from '../ui/theme';
import { INFO, alpha } from '../ui/tokens';

/** The original downloads an .ics file; the port hands the same calendar text to the system share sheet. */
function ics(b: Booking, h: Hotel) {
  const d = (s: string) => s.replaceAll('-', '');
  const body = `BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//StayNest//EN\nBEGIN:VEVENT\nUID:${b.id}@staynest\nDTSTART;VALUE=DATE:${d(b.checkIn)}\nDTEND;VALUE=DATE:${d(b.checkOut)}\nSUMMARY:Stay at ${h.name}\nLOCATION:${h.area}, ${h.city}\nDESCRIPTION:Booking ${b.id}\nEND:VEVENT\nEND:VCALENDAR`;
  Share.share({ title: `${b.id}.ics`, message: body }).catch(() => {});
}

export default function Trips() {
  const t = useTheme();
  const { bookings, byId, cancel } = useStore();
  const toast = useToast();
  const [tab, setTab] = useState('upcoming');
  const [invoice, setInvoice] = useState<Booking | null>(null);
  const [cancelling, setCancelling] = useState<Booking | null>(null);
  const list = bookings.filter((b) => tripStatus(b) === tab);
  const counts = ['upcoming', 'completed', 'cancelled'].map((s) => bookings.filter((b) => tripStatus(b) === s).length);

  const refundFor = (b: Booking) => {
    const days = nightsBetween(today(), b.checkIn);
    const h = byId(b.hotelId);
    if (h?.freeCancel && days >= 2) return { pct: 100, note: 'Full refund — free cancellation' };
    if (days >= 7) return { pct: 75, note: '75% refund — more than 7 days before check-in' };
    return { pct: 25, note: '25% refund — late cancellation' };
  };

  return (
    <>
      <Page>
        <PageHead title="My trips" sub="Every booking, invoice and itinerary in one place." />
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'upcoming', label: `Upcoming (${counts[0]})` },
            { value: 'completed', label: `Past (${counts[1]})` },
            { value: 'cancelled', label: `Cancelled (${counts[2]})` },
          ]}
        />
        {list.length === 0 ? (
          <Empty icon="🧳" title={`No ${tab} trips`} text="Your next adventure is a search away." action={<Btn label="Explore stays" kind="primary" link style={{ alignSelf: 'center' }} onPress={() => router.navigate('/')} />} />
        ) : null}
        {/* .trips: a column, gap 14 */}
        <View style={{ gap: 14 }}>
          {list.map((b) => {
            const h = byId(b.hotelId);
            if (!h) return null;
            const n = nightsBetween(b.checkIn, b.checkOut);
            const until = nightsBetween(today(), b.checkIn);
            return (
              // .card.trip: padding 14, a column below 600px, gap 16
              <Card key={b.id} pad={14} style={{ gap: 16 }}>
                {/* .trip-cover: full width below 600px, min-height 100, the icon at 54px */}
                <Grad deg={135} colors={[h.grad[0], h.grad[1]]} style={{ minHeight: 100, borderRadius: t.radius, alignItems: 'center', justifyContent: 'center' }}>
                  <T style={size(54)}>{h.icon}</T>
                </Grad>
                {/* .trip-body: a column, gap 8 */}
                <View style={{ gap: 8 }}>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                    <Pressable accessibilityRole="link" accessibilityLabel={h.name} onPress={() => router.push(`/hotel/${h.id}`)}>
                      <T style={[size(16), font('700')]}>{h.name}</T>
                    </Pressable>
                    <Badge text={tab === 'upcoming' ? 'confirmed' : tab} tone={tab === 'cancelled' ? 'bad' : tab === 'completed' ? 'info' : 'good'} />
                  </View>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
                    <MapPin size={13} color={t.c.muted} />
                    <T style={[size(13.6), { color: t.c.muted, flexShrink: 1 }]}>
                      {h.city} · {h.rooms.find((r) => r.id === b.room)?.name} · {b.guests} guests
                    </T>
                  </View>
                  {/* .trip-dates: row, gap 14; the line between is flex 1 (max 160), 12px 700 accent, a 2 dp dashed bottom border, line-height .2 */}
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                    <View>
                      <T style={[size(12), { color: t.c.muted }]}>Check-in</T>
                      <T style={font('700')}>{weekdayDayMonth(b.checkIn)}</T>
                    </View>
                    <View style={{ flex: 1, maxWidth: 160, borderBottomWidth: 2, borderStyle: 'dashed', borderColor: t.accent }}>
                      <T style={[size(12, 0.2), font('700'), { color: t.accent, textAlign: 'center' }]}>{n}N</T>
                    </View>
                    <View>
                      <T style={[size(12), { color: t.c.muted }]}>Check-out</T>
                      <T style={font('700')}>{weekdayDayMonth(b.checkOut)}</T>
                    </View>
                  </View>
                  {tab === 'upcoming' ? (
                    // .countdown-pill: inline-flex at the start, gap 6, accent on accent-soft, padding 4 10, .82rem 700
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: t.accentSoft, paddingVertical: 4, paddingHorizontal: 10, borderRadius: 999 }}>
                      <Clock size={14} color={t.accent} />
                      <T style={[size(13.12), font('700'), { color: t.accent }]}>{until === 0 ? 'Check-in today!' : `${until} day${until > 1 ? 's' : ''} to go`}</T>
                    </View>
                  ) : null}
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                    {/* one line of runs (text.02): small.muted, " · ", strong */}
                    <T>
                      <S style={{ fontSize: 12.5, color: t.c.muted }}>Booking {b.id}</S> · <S style={{ fontWeight: '700' }}>{inr(b.total)}</S>
                    </T>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
                      <Btn label="Invoice" kind="ghost" sm icon={Printer} row onPress={() => setInvoice(b)} />
                      {tab === 'upcoming' ? (
                        <>
                          <Btn label="Calendar" kind="ghost" sm icon={CalendarPlus} row onPress={() => ics(b, h)} />
                          <Btn label="Cancel" kind="danger" sm icon={CircleX} row onPress={() => setCancelling(b)} />
                        </>
                      ) : null}
                      {tab === 'completed' ? <Btn label="Book again" kind="soft" sm link row onPress={() => router.push(`/hotel/${h.id}`)} /> : null}
                    </View>
                  </View>
                </View>
              </Card>
            );
          })}
        </View>
      </Page>

      <Modal open={!!cancelling} onClose={() => setCancelling(null)} title="Cancel booking?">
        {cancelling ? (
          <View style={{ gap: 8 }}>
            <T style={{ marginBottom: 8 }}>
              {byId(cancelling.hotelId)?.name} · {cancelling.id}
            </T>
            {/* .alert.info: padding 10 12, radius 10, .9rem, the info colour on 12 % of it */}
            <View style={{ paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10, backgroundColor: alpha(INFO, 0.12) }}>
              <T style={[size(14.4), { color: INFO }]}>
                {refundFor(cancelling).note}: <S style={{ fontWeight: '700' }}>{inr((cancelling.total * refundFor(cancelling).pct) / 100)}</S>
              </T>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
              <Btn
                label="Yes, cancel"
                kind="danger"
                row
                onPress={() => {
                  cancel(cancelling.id);
                  setCancelling(null);
                  toast('Booking cancelled — refund initiated', 'info');
                }}
              />
              <Btn label="Keep booking" kind="ghost" row onPress={() => setCancelling(null)} />
            </View>
          </View>
        ) : null}
      </Modal>

      <Modal open={!!invoice} onClose={() => setInvoice(null)} title="Tax invoice">
        {invoice ? <Invoice b={invoice} /> : null}
      </Modal>
    </>
  );
}

/** The invoice table: th and td with padding 8 4 (.invoice), a bottom border, .9rem; the total row in th (muted, uppercase, .78rem). */
function Invoice({ b }: { b: Booking }) {
  const t = useTheme();
  const { byId } = useStore();
  const h = byId(b.hotelId);
  if (!h) return null;
  const base = b.total / 1.12;
  const rows: [string, string][] = [
    ['Property', `${h.name}, ${h.city}`],
    ['Stay', `${b.checkIn} → ${b.checkOut}`],
    ['Room charges', inr(base)],
    ['CGST 6%', inr(base * 0.06)],
    ['SGST 6%', inr(base * 0.06)],
  ];
  const cell = { paddingVertical: 8, paddingHorizontal: 4, borderBottomWidth: 1, borderBottomColor: t.c.border } as const;
  const text = `StayNest #${b.id}\n${rows.map((r) => r.join(': ')).join('\n')}\nTotal paid: ${inr(b.total)}`;
  return (
    <View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <T style={font('700')}>🏨 StayNest</T>
        <T style={[size(12.5), { color: t.c.muted }]}>#{b.id}</T>
      </View>
      <T style={[size(13.6), { color: t.c.muted, marginBottom: 8 }]}>Issued {dmy(b.createdAt)}</T>
      {rows.map(([k, v]) => (
        <View key={k} style={{ flexDirection: 'row' }}>
          <View style={[cell, { flex: 1 }]}>
            <T style={size(14.4)}>{k}</T>
          </View>
          <View style={[cell, { flex: 1.4 }]}>
            <T style={size(14.4)}>{v}</T>
          </View>
        </View>
      ))}
      <View style={{ flexDirection: 'row' }}>
        <View style={[cell, { flex: 1 }]}>
          <T style={[size(11.7), font('700'), { color: t.c.muted, textTransform: 'uppercase', letterSpacing: 0.468 }]}>Total paid</T>
        </View>
        <View style={[cell, { flex: 1.4 }]}>
          <T style={[size(11.7), font('700'), { color: t.c.muted, textTransform: 'uppercase', letterSpacing: 0.468 }]}>{inr(b.total)}</T>
        </View>
      </View>
      {/* window.print(): the port hands the invoice text to the share sheet */}
      <Btn label="Print" kind="primary" icon={Printer} style={{ marginTop: 18 }} onPress={() => Share.share({ message: text }).catch(() => {})} />
    </View>
  );
}
