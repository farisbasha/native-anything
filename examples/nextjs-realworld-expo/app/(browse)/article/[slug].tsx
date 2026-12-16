import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import * as api from '../../../src/api';
import { useAuth } from '../../../src/auth';
import { Avatar, AuthorLines, FavoriteButton } from '../../../src/components/Article';
import { FollowButton } from '../../../src/components/FollowButton';
import { A, Btn, ButtonLine, Field, H1, Li, Txt, Ul } from '../../../src/html';
import { useFormatDateTime, useTranslations } from '../../../src/i18n';
import { Markdown } from '../../../src/markdown';
import { Prose } from '../../../src/prose';
import type { ArticleItem, CommentItem } from '../../../src/types';

// app/(browse)/[locale]/article/[slug]/page.tsx and its _components. A missing article redirects home, as there.
export default function ArticlePage() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const [article, setArticle] = useState<ArticleItem | null>(null);
  const { currentUser } = useAuth();

  useEffect(() => {
    if (currentUser === undefined) return;
    api.getArticle(slug).then(setArticle, () => router.replace('/'));
  }, [slug, currentUser, router]);
  if (!article) return null;

  return (
    <>
      <H1 style={{ marginTop: 21.44 }}>{article.title}</H1>
      <ArticleMeta article={article} setArticle={setArticle} first />
      <Markdown source={article.body} />
      <Ul style={{ marginTop: 16 }}>
        {article.tagList.map((tag) => (
          <Li key={tag}>
            <Txt>{tag}</Txt>
          </Li>
        ))}
      </Ul>
      {/* the list's 16 dp margin, then <br /> */}
      <View style={{ height: 38 }} />
      <ArticleMeta article={article} setArticle={setArticle} />
      <Comments slug={article.slug} />
    </>
  );
}

function ArticleMeta({
  article,
  setArticle,
  first,
}: {
  article: ArticleItem;
  setArticle: (a: ArticleItem) => void;
  first?: boolean;
}) {
  const { currentUser } = useAuth();
  const router = useRouter();
  const isAuthor = currentUser?.id === article.author.id;
  const remove = () =>
    Alert.alert('', 'Are you sure you wish to delete the article?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'OK',
        onPress: async () => {
          await api.deleteArticle(article.slug);
          router.push('/');
        },
      },
    ]);
  return (
    <View style={{ marginTop: first ? 21.44 : 0 }}>
      <AuthorLines article={article} />
      <ButtonLine>
        {isAuthor ? (
          <>
            <A
              href={{ pathname: '/editor/[slug]', params: { slug: article.slug } }}
              style={{ marginRight: 16 }}
            >
              <Btn icon={12} title={' Edit Article'} />
            </A>
            <Btn icon={12} title={' Delete Article'} onPress={remove} />
          </>
        ) : (
          <>
            <View style={{ marginRight: 16 }}>
              <FollowButton author={article.author.username} following={article.author.following} />
            </View>
            <FavoriteButton article={article} onChange={setArticle} showText />
          </>
        )}
      </ButtonLine>
    </View>
  );
}

// ArticleComments.tsx
function Comments({ slug }: { slug: string }) {
  const { currentUser } = useAuth();
  const t = useTranslations();
  const formatDateTime = useFormatDateTime();
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [text, setText] = useState('');
  useEffect(() => {
    api.getComments(slug).then(setComments, () => setComments([]));
  }, [slug]);

  if (!currentUser)
    return (
      // the <p> keeps its 16 px margins: 16 above (collapsed with the meta line) and 16 before the footer
      <View style={{ marginTop: 16, marginBottom: 16 }}>
        <Prose
          pieces={[
            { link: t('Auth.sign-in'), href: '/login' },
            ` ${t('Misc.or')} `,
            { link: t('Auth.sign-up'), href: '/register' },
            ` ${t('Article.comment-later')}`,
          ]}
        />
      </View>
    );
  return (
    <View>
      <Field
        multiline
        placeholder={t('Article.write-comment')}
        value={text}
        onChangeText={setText}
        style={{ height: 51, width: 170, marginBottom: 5 }}
      />
      <View style={s.postRow}>
        <Avatar username={currentUser.username} image={currentUser.image} />
        <Btn
          style={{ marginTop: 3 }}
          title={t('Article.post-comment')}
          onPress={async () => {
            if (!text) return;
            const c = await api.postComment(slug, text);
            setComments([c, ...comments]);
            setText('');
          }}
        />
      </View>
      {comments.map((c) => (
        <View key={c.id} style={{ marginTop: 8 }}>
          <Txt>{c.body}</Txt>
          <A href={{ pathname: '/profile/[username]', params: { username: `@${c.author.username}` } }}>
            <Avatar username={c.author.username} image={c.author.image} />
          </A>
          <A href={{ pathname: '/profile/[username]', params: { username: `@${c.author.username}` } }}>
            {c.author.username}
          </A>
          <Txt>{formatDateTime(c.updatedAt)}</Txt>
          {currentUser.id === c.author.id && (
            <Btn
              title="Delete comment"
              onPress={async () => {
                await api.deleteComment(slug, c.id);
                setComments(comments.filter((x) => x.id !== c.id));
              }}
            />
          )}
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  postRow: { flexDirection: 'row', alignItems: 'flex-start', height: 24 },
});
