// components/HotelCard.jsx of the original: the cover (gradient, icon, wishlist heart, discount ribbon, type pill) and the body link.
import type { ReactNode } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { router } from 'expo-router';
import { Heart, MapPin, Star } from 'lucide-react-native';
import { useStore } from '../state/store';
import { inr } from '../lib/storage';
import { AMENITIES, type Hotel } from '../lib/data';
import { S, T, font, size } from '../ui/text';
import { useTheme } from '../ui/theme';
import { Badge, Grad } from '../ui/kit';

/** .cover: the hotel's gradient at 135deg, the icon centred at 64px (the dotted pattern, a radial-gradient image, is not drawn). */
export function Cover({ h, height = 170, children, style }: { h: Pick<Hotel, 'grad' | 'icon'>; height?: number; children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <Grad deg={135} colors={[h.grad[0], h.grad[1]]} style={[{ height, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }, style]}>
      <T style={size(64)}>{h.icon}</T>
      {children}
    </Grad>
  );
}

/** .ribbon and .type-pill: 12px 700 white, padding 4 10, a pill, 12 dp from the corner. */
const pill = (pos: ViewStyle, bg: string, text: string) => (
  <View style={[{ position: 'absolute', paddingVertical: 4, paddingHorizontal: 10, borderRadius: 999, backgroundColor: bg, zIndex: 2 }, pos]}>
    <T style={[size(12), font('700'), { color: '#ffffff' }]}>{text}</T>
  </View>
);

/** The link's accessible name as the browser computes it: the texts of its blocks joined by a space. */
function bodyName(h: Hotel, price: number, nights: number) {
  const amen = h.amenities.slice(0, 4).map((k) => AMENITIES.find((x) => x.k === k)?.i ?? '');
  return [
    h.name,
    String(h.rating),
    `${h.area}, ${h.city} · ${h.distance} km from centre`,
    ...amen,
    ...(h.amenities.length > 4 ? [`+${h.amenities.length - 4}`] : []),
    `${h.discount > 0 ? inr(h.price) + ' ' : ''}${inr(price)} / night`,
    ...(nights > 1 ? [`${inr(price * nights)} for ${nights} nights`] : []),
    ...(h.roomsLeft <= 3 ? [`Only ${h.roomsLeft} left`] : h.freeCancel ? ['Free cancel'] : []),
  ].join(' ');
}

export default function HotelCard({ h, nights = 1 }: { h: Hotel; nights?: number }) {
  const t = useTheme();
  const { wish, toggleWish } = useStore();
  const liked = wish.includes(h.id);
  const price = h.price * (1 - h.discount / 100);
  return (
    // .card.hotel: padding 0, overflow hidden
    <View style={{ backgroundColor: t.c.surface, borderWidth: 1, borderColor: t.c.border, borderRadius: t.radius, overflow: 'hidden', elevation: 1 }}>
      <Cover h={h}>
        {/* .heart: 36 dp circle, 12 from the top right, white at .92, #334155 (#e11d48 when saved) */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Wishlist"
          onPress={() => toggleWish(h.id)}
          style={{ position: 'absolute', top: 12, right: 12, width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255, 255, 255, 0.92)', alignItems: 'center', justifyContent: 'center', zIndex: 2 }}
        >
          <Heart size={18} color={liked ? '#e11d48' : '#334155'} fill={liked ? '#e11d48' : 'none'} />
        </Pressable>
        {h.discount > 0 ? pill({ left: 12, top: 12 }, '#e11d48', `-${h.discount}% today`) : null}
        {/* the pill's backdrop blur is not drawn */}
        {pill({ left: 12, bottom: 12 }, 'rgba(0, 0, 0, 0.35)', h.type)}
      </Cover>
      {/* Link.hotel-body: a column, gap 6, padding 14 16 16 */}
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={bodyName(h, price, nights)}
        onPress={() => router.push(`/hotel/${h.id}`)}
        style={{ gap: 6, paddingTop: 14, paddingHorizontal: 16, paddingBottom: 16 }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <T style={[size(16), font('700'), { flexShrink: 1 }]}>{h.name}</T>
          {/* .rating: inline-flex, #16a34a, white 700 .8rem, padding 2 8, radius 8 */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#16a34a', paddingVertical: 2, paddingHorizontal: 8, borderRadius: 8 }}>
            <Star size={13} color="#ffffff" fill="#ffffff" />
            <T style={[size(12.8), font('700'), { color: '#ffffff' }]}>{String(h.rating)}</T>
          </View>
        </View>
        {/* .muted.small.row.nowrap: the pin 3 dp down, items at the start */}
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
          <View style={{ marginTop: 3 }}>
            <MapPin size={13} color={t.c.muted} />
          </View>
          <T style={[size(13.6), { color: t.c.muted, flexShrink: 1 }]}>
            {h.area}, {h.city} · {h.distance} km from centre
          </T>
        </View>
        {/* .amen-row: gap 8, 16px */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {h.amenities.slice(0, 4).map((k) => (
            <T key={k} style={size(16)}>
              {AMENITIES.find((x) => x.k === k)?.i}
            </T>
          ))}
          {h.amenities.length > 4 ? <T style={[size(13.6), { color: t.c.muted }]}>+{h.amenities.length - 4}</T> : null}
        </View>
        {/* .row.between.price-row: margin-top 4 */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginTop: 4 }}>
          <View style={{ flexShrink: 1 }}>
            {/* one line of inline runs (text.02); its line box is the tallest run's, .price at 1.15rem x 1.5 */}
            <T style={{ lineHeight: 18.4 * 1.5 }}>
              {h.discount > 0 ? (
                <>
                  <S style={{ fontSize: 13.6, color: t.c.muted, textDecorationLine: 'line-through' }}>{inr(h.price)}</S>{' '}
                </>
              ) : null}
              <S style={{ fontSize: 18.4, fontWeight: '800' }}>{inr(price)}</S>
              <S style={{ fontSize: 12.5, color: t.c.muted }}> / night</S>
            </T>
            {nights > 1 ? (
              <T style={[size(13.6), { color: t.c.muted }]}>
                {inr(price * nights)} for {nights} nights
              </T>
            ) : null}
          </View>
          {h.roomsLeft <= 3 ? <Badge text={`Only ${h.roomsLeft} left`} tone="bad" /> : h.freeCancel ? <Badge text="Free cancel" tone="good" /> : null}
        </View>
      </Pressable>
    </View>
  );
}
