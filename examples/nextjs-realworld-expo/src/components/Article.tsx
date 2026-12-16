import { useRouter } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';

import * as api from '../api';
import { useAuth } from '../auth';
import { A, Btn, ButtonLine, H1, HIDDEN, Icon, Li, P, Txt, Ul } from '../html';
import { useFormatDateTime, useTranslations } from '../i18n';
import { ARTICLE_PAGE_LIMIT, type ArticleItem } from '../types';

/**
 * `next/image` with `src=""` (the seed users have no avatar): Chrome draws a broken image, a 16 dp icon followed by
 * the alt text, on one 22 dp line. A real avatar is 26 x 26. The alt text is kept out of the accessibility tree, as the
 * web driver's tree leaves an image's alt out of the name of the link around it.
 */
export function Avatar({ username, image, size = 26 }: { username: string; image: string; size?: number }) {
  if (image)
    return (
      <Image accessibilityLabel={username} source={{ uri: image }} style={{ width: size, height: size }} />
    );
  return (
    <View accessible accessibilityRole="image" style={s.broken}>
      <Icon w={16} />
      <Txt {...HIDDEN} style={{ color: 'transparent' }}>
        {username}
      </Txt>
    </View>
  );
}

// components/common/FavoriteButton.tsx
export function FavoriteButton({
  article,
  onChange,
  showText,
}: {
  article: ArticleItem;
  onChange: (a: ArticleItem) => void;
  showText?: boolean;
}) {
  const { currentUser } = useAuth();
  const router = useRouter();
  const t = useTranslations('Article');
  const [loading, setLoading] = React.useState(false);
  const title = showText
    ? `  ${article.favorited ? t('unfavorite') : t('favorite')} (${article.favoritesCount})`
    : `  ${article.favoritesCount}`;
  return (
    <Btn
      icon={12}
      title={title}
      disabled={loading}
      onPress={async () => {
        if (!currentUser) {
          router.push({ pathname: '/login', params: { callback: `/article/${article.slug}` } });
          return;
        }
        setLoading(true);
        try {
          onChange(await api.setFavorite(article.slug, !article.favorited));
        } finally {
          setLoading(false);
        }
      }}
    />
  );
}

/** The author line of a preview and of an article: avatar link, then the name and date, then (the caller) the buttons. */
export function AuthorLines({ article }: { article: ArticleItem }) {
  const formatDateTime = useFormatDateTime();
  const user = {
    pathname: '/profile/[username]',
    params: { username: `@${article.author.username}` },
  } as const;
  return (
    <>
      <A href={user}>
        <Avatar username={article.author.username} image={article.author.image} />
      </A>
      <View style={s.info}>
        <A href={user}>{article.author.username}</A>
        <Txt>{formatDateTime(article.updatedAt)}</Txt>
      </View>
    </>
  );
}

// components/article/ArticlePreview.tsx. Margins are collapsed values taken from the original's layout (see MAPPING.md).
export function ArticlePreview({ article: initial }: { article: ArticleItem }) {
  const [article, setArticle] = React.useState(initial);
  return (
    <View style={{ marginTop: 16 }}>
      <AuthorLines article={article} />
      <ButtonLine>
        <FavoriteButton article={article} onChange={setArticle} />
      </ButtonLine>
      {/* the h1's top margin lies outside the link's box in the browser, so it goes on the link here */}
      <A
        block
        style={{ marginTop: 21.44 }}
        href={{ pathname: '/article/[slug]', params: { slug: article.slug } }}
      >
        <View>
          <H1>{article.title}</H1>
          <P style={{ marginTop: 21.44 }}>{article.description}</P>
          <Txt style={{ marginTop: 16 }}>Read more...</Txt>
          {article.tagList.length > 0 ? (
            <Ul style={{ marginTop: 16 }}>
              {article.tagList.map((tag) => (
                <Li key={tag}>
                  <Txt>{tag}</Txt>
                </Li>
              ))}
            </Ul>
          ) : null}
        </View>
      </A>
    </View>
  );
}

// components/article/Pagination.tsx
export function Pagination({
  count,
  page,
  query,
}: {
  count: number;
  page: number;
  query: Record<string, string | undefined>;
}) {
  const pageCount = Math.ceil(count / ARTICLE_PAGE_LIMIT);
  void page;
  return (
    <Ul style={{ marginTop: 16 }}>
      {Array.from({ length: pageCount }, (_, i) => (
        <Li key={i}>
          <A href={{ pathname: '.', params: { ...query, page: String(i + 1) } } as never}>{String(i + 1)}</A>
        </Li>
      ))}
    </Ul>
  );
}

const s = StyleSheet.create({
  broken: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', height: 22 },
  info: { flexDirection: 'row', alignItems: 'flex-start' },
});
