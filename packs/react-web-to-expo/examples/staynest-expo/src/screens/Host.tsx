// pages/Host.jsx of the original: host stats, the weekly revenue chart and the listings table (when there are listings), the empty
// state, and the New listing dialog with its form and live preview.
import { useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import Svg, { Defs, Line, LinearGradient as SvgGradient, Path, Stop, Text as SvgText } from 'react-native-svg';
import { Plus, Trash2, IndianRupee, Percent, Building2, Star } from 'lucide-react-native';
import { useStore } from '../state/store';
import { useToast } from '../state/toast';
import { CITIES, TYPES, AMENITIES } from '../lib/data';
import { inr } from '../lib/storage';
import { Page } from './Layout';
import { Cover } from './HotelCard';
import { Badge, Btn, Card, Chip, Empty, Field, H3, IconBtn, Label, Modal, PageHead, Range, Select, Stat } from '../ui/kit';
import { T, font, size } from '../ui/text';
import { useTheme } from '../ui/theme';

const ICONS: Record<string, string> = { Resort: '🏝️', Boutique: '🏡', Villa: '🏖️', Hotel: '🏨', Homestay: '🛖' };
const GRADS = [['#0ea5e9', '#6366f1'], ['#f97316', '#ec4899'], ['#10b981', '#0ea5e9'], ['#8b5cf6', '#ec4899']];

interface Form { name: string; city: string; area: string; type: string; stars: number; price: number; amenities: string[]; description: string }

/** recharts AreaChart, 306 x 240: margins 5, YAxis 60 wide, XAxis 30 tall. The monotone curve is drawn as straight segments (gap). */
function RevenueChart({ data }: { data: { w: string; revenue: number }[] }) {
  const t = useTheme();
  const W = 306;
  const H = 240;
  const left = 65;
  const top = 5;
  const right = W - 5;
  const bottom = H - 35;
  const max = Math.max(1, ...data.map((d) => d.revenue));
  const rough = max / 4;
  const digits = Math.floor(Math.log10(rough)) + 1;
  const unit = Math.pow(10, digits);
  const scale = digits !== 1 ? 0.05 : 0.1;
  let step = Math.ceil(rough / unit / scale) * scale * unit;
  while (step * 4 < max) step += scale * unit;
  const ticks = [0, 1, 2, 3, 4].map((i) => step * i);
  const y = (v: number) => bottom - ((bottom - top) * v) / ticks[4];
  const x = (i: number) => left + ((right - left) * i) / (data.length - 1);
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i)},${y(d.revenue)}`).join(' ');
  return (
    <Svg width={W} height={H}>
      <Defs>
        <SvgGradient id="rev" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={t.accent} stopOpacity={0.5} />
          <Stop offset="1" stopColor={t.accent} stopOpacity={0} />
        </SvgGradient>
      </Defs>
      {ticks.map((v) => (
        <Line key={v} x1={left} x2={right} y1={y(v)} y2={y(v)} stroke={t.c.border} strokeDasharray="3 3" />
      ))}
      <Line x1={left} x2={left} y1={top} y2={bottom} stroke={t.c.muted} />
      <Line x1={left} x2={right} y1={bottom} y2={bottom} stroke={t.c.muted} />
      {ticks.map((v) => (
        <SvgText key={'y' + v} x={left - 8} y={y(v) + 4} fontSize={12} fill={t.c.muted} textAnchor="end">{`₹${Math.round(v / 1000)}k`}</SvgText>
      ))}
      {data.map((d, i) => (
        <SvgText key={d.w} x={x(i)} y={bottom + 18} fontSize={12} fill={t.c.muted} textAnchor="middle">{d.w}</SvgText>
      ))}
      <Path d={`${line} L${right},${bottom} L${left},${bottom} Z`} fill="url(#rev)" />
      <Path d={line} stroke={t.accent} strokeWidth={2.5} fill="none" />
    </Svg>
  );
}

export default function Host() {
  const t = useTheme();
  const { listings, addListing, removeListing } = useStore();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const blank: Form = { name: '', city: 'Goa', area: '', type: 'Villa', stars: 4, price: 4500, amenities: ['wifi'], description: '' };
  const [f, setF] = useState<Form>(blank);
  const occupancy = listings.length ? 62 + ((listings.length * 7) % 30) : 0;
  const revenue = Array.from({ length: 12 }, (_, i) => ({
    w: `W${i + 1}`,
    revenue: listings.reduce((s, l, j) => s + Math.round(l.price * (2 + ((i * 3 + j * 5) % 5)) * (0.8 + Math.sin(i / 2) * 0.2)), 0),
  }));
  const total = revenue.reduce((s, r) => s + r.revenue, 0);
  const grad = GRADS[listings.length % 4];

  function submit() {
    // The browser's required-field check runs before submit; the port shows its message (gap: no in-page bubble).
    if (!f.name || !f.area) {
      Alert.alert('Please fill out this field.');
      return;
    }
    const c = CITIES.find((x) => x.name === f.city)!;
    addListing({
      ...f,
      icon: ICONS[f.type],
      grad: GRADS[listings.length % GRADS.length],
      rating: 4.5,
      reviewsCount: 0,
      reviews: [],
      discount: 0,
      roomsLeft: 5,
      distance: 1.2,
      freeCancel: true,
      x: c.x,
      y: c.y,
      rooms: [
        { id: 'std', name: 'Deluxe Room', beds: '1 King bed', guests: 2, size: 28, mult: 1 },
        { id: 'fam', name: 'Family Room', beds: '2 Queen beds', guests: 4, size: 40, mult: 1.45 },
        { id: 'ste', name: 'Signature Suite', beds: '1 King + living room', guests: 3, size: 62, mult: 2.1 },
      ],
      description: f.description || `A lovely ${f.type.toLowerCase()} in ${f.city}.`,
    });
    setOpen(false);
    setF(blank);
    toast('Listing published — it is now live in Explore 🚀');
  }

  // In a .date-grid cell the label is inline (not a flex item), so its margin-top has no effect and its line box is the cell's
  // 15px x 1.5 strut (22.5).
  const cellLabel = { lineHeight: 22.5 };
  const th = [size(11.7), font('700'), { color: t.c.muted, textTransform: 'uppercase' as const, letterSpacing: 0.468 }];
  const cell = { paddingVertical: 10, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: t.c.border, justifyContent: 'center' as const };

  return (
    <>
      <Page>
        <PageHead title="Host studio" sub="List your property and track how it performs.">
          <Btn label="New listing" kind="primary" icon={Plus} onPress={() => setOpen(true)} />
        </PageHead>
        {/* .grid.stats: one column at this width */}
        <View style={{ gap: t.gap }}>
          <Stat icon={Building2} label="Live listings" value={listings.length} />
          <Stat icon={IndianRupee} label="Revenue (12 wks)" value={inr(total)} tone="good" />
          <Stat icon={Percent} label="Avg occupancy" value={occupancy + '%'} tone="info" />
          <Stat icon={Star} label="Host rating" value={listings.length ? '4.8' : '—'} tone="warn" />
        </View>
        {listings.length > 0 ? (
          <Card>
            <H3>Weekly revenue</H3>
            <RevenueChart data={revenue} />
          </Card>
        ) : null}
        {listings.length === 0 ? (
          <Empty
            icon="🏡"
            title="No listings yet"
            text="Publish your first property in under a minute."
            action={<Btn label="Create listing" kind="primary" style={{ alignSelf: 'center' }} onPress={() => setOpen(true)} />}
          />
        ) : (
          // .card.table-wrap: the table scrolls sideways when it is wider than the card
          <Card>
            <ScrollView horizontal>
              <View>
                <View style={{ flexDirection: 'row' }}>
                  {['Property', 'City', 'Type', 'Price', 'Status', ''].map((h, i) => (
                    <View key={i} style={[cell, { width: i === 0 ? 200 : i === 5 ? 52 : 100 }]}>
                      <T style={th}>{h}</T>
                    </View>
                  ))}
                </View>
                {listings.map((l) => (
                  <View key={l.id} style={{ flexDirection: 'row' }}>
                    <View style={[cell, { width: 200 }]}>
                      <T style={size(14.4)}>
                        {l.icon} <T style={[size(14.4), font('700')]}>{l.name}</T>
                      </T>
                    </View>
                    <View style={[cell, { width: 100 }]}>
                      <T style={size(14.4)}>{l.city}</T>
                    </View>
                    <View style={[cell, { width: 100 }]}>
                      <T style={size(14.4)}>{l.type}</T>
                    </View>
                    <View style={[cell, { width: 100 }]}>
                      <T style={size(14.4)}>{inr(l.price)}</T>
                    </View>
                    <View style={[cell, { width: 100 }]}>
                      <Badge text="Live" tone="good" style={{ alignSelf: 'flex-start' }} />
                    </View>
                    <View style={[cell, { width: 52 }]}>
                      <IconBtn icon={Trash2} name="Remove" size={16} onPress={() => removeListing(l.id)} />
                    </View>
                  </View>
                ))}
              </View>
            </ScrollView>
          </Card>
        )}
      </Page>

      <Modal open={open} onClose={() => setOpen(false)} title="New listing" wide>
        {/* .host-form: one column below 1000px, gap 20 */}
        <View style={{ gap: 20 }}>
          {/* .form: a column, gap 8; its labels are flex items with margin-top 6 */}
          <View style={{ gap: 8 }}>
            <Label text="Property name" style={{ marginTop: 6 }} />
            <Field value={f.name} onChangeText={(v) => setF({ ...f, name: v })} placeholder="Sunset Bay Villas" />
            {/* .date-grid: two equal columns, gap 8 (two rows of cells) */}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flexGrow: 1, flexBasis: 0 }}>
                <Label text="City" style={cellLabel} />
                <Select value={f.city} onChange={(v) => setF({ ...f, city: v })} options={CITIES.map((c) => ({ value: c.name, label: c.name }))} />
              </View>
              <View style={{ flexGrow: 1, flexBasis: 0 }}>
                <Label text="Area" style={cellLabel} />
                <Field value={f.area} onChangeText={(v) => setF({ ...f, area: v })} placeholder="Beachfront" />
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flexGrow: 1, flexBasis: 0 }}>
                <Label text="Type" style={cellLabel} />
                <Select value={f.type} onChange={(v) => setF({ ...f, type: v })} options={TYPES.map((x) => ({ value: x, label: x }))} />
              </View>
              <View style={{ flexGrow: 1, flexBasis: 0 }}>
                <Label text="Stars" style={cellLabel} />
                <Select value={String(f.stars)} onChange={(v) => setF({ ...f, stars: +v })} options={[3, 4, 5].map((s) => ({ value: String(s), label: String(s) }))} />
              </View>
            </View>
            <Label text={`Base price / night: ${inr(f.price)}`} style={{ marginTop: 6 }} />
            <Range value={f.price} min={1000} max={20000} step={100} onChange={(v) => setF({ ...f, price: v })} />
            <Label text="Amenities" style={{ marginTop: 6 }} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
              {AMENITIES.map((a) => (
                <Chip
                  key={a.k}
                  label={`${a.i} ${a.l}`}
                  active={f.amenities.includes(a.k)}
                  onPress={() => setF({ ...f, amenities: f.amenities.includes(a.k) ? f.amenities.filter((x) => x !== a.k) : [...f.amenities, a.k] })}
                />
              ))}
            </View>
            <Label text="Description" style={{ marginTop: 6 }} />
            <Field rows={3} value={f.description} onChangeText={(v) => setF({ ...f, description: v })} />
            {/* a button in the .form column is stretched to its width */}
            <Btn label="Publish listing" kind="primary" block onPress={submit} />
          </View>
          <View>
            {/* outside .form: an inline label above a block card */}
            <Label text="Live preview" style={cellLabel} />
            <View style={{ backgroundColor: t.c.surface, borderWidth: 1, borderColor: t.c.border, borderRadius: t.radius, overflow: 'hidden', elevation: 1 }}>
              <Cover h={{ grad: grad, icon: ICONS[f.type] }} height={150} />
              <View style={{ gap: 6, paddingTop: 14, paddingHorizontal: 16, paddingBottom: 16 }}>
                <T style={[size(16), font('700')]}>{f.name || 'Your property name'}</T>
                <T style={[size(13.6), { color: t.c.muted }]}>
                  {f.area || 'Area'}, {f.city} · {'★'.repeat(f.stars)}
                </T>
                <T style={size(16)}>{f.amenities.map((k) => AMENITIES.find((a) => a.k === k)?.i).join('')}</T>
                {/* strong.price and small are separate flex items of the column body */}
                <T style={[size(18.4), font('800'), { alignSelf: 'flex-start' }]}>{inr(f.price)}</T>
                <T style={[size(12.5), { color: t.c.muted, alignSelf: 'flex-start' }]}>/ night</T>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}
