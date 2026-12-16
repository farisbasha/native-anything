import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';

import * as api from '../../../src/api';
import { useAuth } from '../../../src/auth';
import { ArticlePreview, Avatar, Pagination } from '../../../src/components/Article';
import { FollowButton } from '../../../src/components/FollowButton';
import { A, Btn, ButtonLine, H4, Icon, Li, P, Txt, Ul } from '../../../src/html';
import { useTranslations } from '../../../src/i18n';
import type { ArticleItem, ArticlesResp } from '../../../src/types';

// app/(browse)/[locale]/profile/[username]/page.tsx + ProfileTab. The web path carries an "@": strip it as there.
export default function Profile() {
  const params = useLocalSearchParams<{ username: string; tab?: string; page?: string }>();
  const username = decodeURIComponent(params.username).replace(/@/, '');
  const tab = params.tab === 'favorited' ? 'favorited' : 'my';
  const page = Number(params.page) || 1;
  const { currentUser } = useAuth();
  const router = useRouter();
  const t = useTranslations('Profile');
  const misc = useTranslations('Misc');
  const [profile, setProfile] = useState<ArticleItem['author'] | null>(null);
  const [data, setData] = useState<ArticlesResp | null>(null);

  useEffect(() => {
    if (currentUser === undefined) return;
    api.getProfile(username).then(setProfile, () => router.replace('/'));
  }, [username, currentUser, router]);
  useEffect(() => {
    setData(null);
    api
      .getArticles(tab === 'my' ? { author: username, page } : { favorited: username, page })
      .then(setData, () => setData({ articles: [], articlesCount: 0 }));
  }, [username, tab, page]);

  if (!profile || !data) return null;
  return (
    <>
      <View style={{ marginTop: 16 }}>
        <Avatar username={profile.username} image={profile.image} />
      </View>
      <H4 style={{ marginTop: 21.28 }}>{profile.username}</H4>
      <P style={{ marginTop: 21.28 }}>{profile.bio}</P>
      <View style={{ marginTop: 16 }}>
        {currentUser?.username === profile.username ? (
          <ButtonLine>
            <A href="/settings">
              <View style={{ flexDirection: 'row' }}>
                <Icon w={14} />
                <Txt>{` ${t('edit-profile')}`}</Txt>
              </View>
            </A>
          </ButtonLine>
        ) : (
          <ButtonLine>
            <FollowButton author={profile.username} following={profile.following} />
          </ButtonLine>
        )}
      </View>
      <Ul style={{ marginTop: 16 }}>
        <Li>
          <A href={{ pathname: '/profile/[username]', params: { username: params.username, tab: 'my' } }}>
            {t('my')}
          </A>
        </Li>
        <Li>
          <A
            href={{
              pathname: '/profile/[username]',
              params: { username: params.username, tab: 'favorited' },
            }}
          >
            {t('favorite')}
          </A>
        </Li>
      </Ul>
      {data.articlesCount === 0 ? (
        <Txt style={{ marginTop: 16 }}>{misc('no-articles')}</Txt>
      ) : (
        <>
          {data.articles.map((a) => (
            <ArticlePreview article={a} key={a.id} />
          ))}
          <Pagination count={data.articlesCount} page={page} query={{ tab }} />
          <View style={{ height: 16 }} />
        </>
      )}
    </>
  );
}
void Btn;
