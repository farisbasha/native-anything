import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';

import * as api from '../../src/api';
import { useAuth } from '../../src/auth';
import { ArticlePreview, Pagination } from '../../src/components/Article';
import { A, H1, Li, P, Txt, Ul } from '../../src/html';
import { useTranslations } from '../../src/i18n';
import { is } from '../../src/rwa-defects';
import type { ArticlesResp, TagItem } from '../../src/types';

// app/(browse)/[locale]/(home)/page.tsx + FeedToggle + ArticleList + PopularTags
export default function Home() {
  const params = useLocalSearchParams<{ page?: string; tag?: string; feed?: string }>();
  const page = Number(params.page) || 1;
  const { tag, feed } = params;
  const { currentUser } = useAuth();
  const router = useRouter();
  const t = useTranslations('Home');
  const misc = useTranslations('Misc');
  const [data, setData] = useState<ArticlesResp | null>(null);
  const [tags, setTags] = useState<TagItem[] | null>(null);

  // withFeed middleware: a signed-in visitor lands on the personal feed, a guest asking for it goes to /login.
  useEffect(() => {
    if (currentUser === undefined) return;
    if (currentUser && !tag && !feed) router.replace({ pathname: '/', params: { feed: 'feed' } });
    if (!currentUser && feed === 'feed') router.replace('/login');
  }, [currentUser, tag, feed, router]);

  useEffect(() => {
    if (currentUser === undefined) return;
    if ((currentUser && !tag && !feed) || (!currentUser && feed === 'feed')) return;
    setData(null);
    api.getArticles({ page, tag, feed }).then(setData, () => setData({ articles: [], articlesCount: 0 }));
  }, [currentUser, page, tag, feed]);
  useEffect(() => {
    api.getTags().then(setTags, () => setTags([]));
  }, []);

  if (!data || !tags) return null;
  return (
    <>
      <H1
        style={{
          marginTop: is('shifted-block') ? 61.44 : 21.44,
          fontSize: is('larger-type') ? 43 : 32,
          lineHeight: is('larger-type') ? 59 : 43.6,
        }}
      >
        conduit
      </H1>
      {is('missing-text') ? null : (
        <P style={{ marginTop: 21.44 }}>
          {is('changed-text') ? 'A place to share knowledge.' : t('description')}
        </P>
      )}
      <Ul style={{ marginTop: 16 }}>
        {/* The original renders the three <li> even when one is empty; an empty item still draws its bullet. */}
        <Li>
          {currentUser ? <A href={{ pathname: '/', params: { feed: 'feed' } }}>{t('your-feed')}</A> : null}
        </Li>
        <Li>
          <A href={{ pathname: '/', params: { feed: 'global' } }}>{t('global-feed')}</A>
        </Li>
        <Li>{tag ? <A href={{ pathname: '/', params: { tag } }}>{`# ${tag}`}</A> : null}</Li>
      </Ul>
      {data.articles.length === 0 ? (
        <Txt style={{ marginTop: 16 }}>{misc('no-articles')}</Txt>
      ) : (
        <>
          {data.articles.map((a) => (
            <ArticlePreview article={a} key={a.slug} />
          ))}
          <Pagination count={data.articlesCount} page={page} query={{ tag, feed }} />
        </>
      )}
      <P style={{ marginTop: 16 }}>{t('popular-tags')}</P>
      <View style={{ marginTop: 16, flexDirection: 'row', flexWrap: 'wrap' }}>
        {tags.map((tg) => (
          <A key={tg.id} href={{ pathname: '/', params: { tag: tg.name } }}>
            {tg.name}
          </A>
        ))}
      </View>
    </>
  );
}
