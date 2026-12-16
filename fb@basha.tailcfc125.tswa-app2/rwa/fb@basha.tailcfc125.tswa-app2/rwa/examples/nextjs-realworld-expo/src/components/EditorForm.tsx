import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';

import * as api from '../api';
import { Btn, ButtonLine, Field, Fieldset, Li, Txt, Ul } from '../html';
import { useTranslations } from '../i18n';
import type { ArticleItem } from '../types';
import { ListErrors } from './ListErrors';

// components/editor/EditorForm.tsx: tags are added with the keyboard's "done" key (Enter in the original).
export function EditorForm({ article: initial }: { article?: ArticleItem | null }) {
  const t = useTranslations('Editor');
  const router = useRouter();
  const [errors, setErrors] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [article, setArticle] = useState({
    title: initial?.title || '',
    description: initial?.description || '',
    body: initial?.body || '',
    tagList: initial?.tagList || [],
  });
  const [tag, setTag] = useState('');
  const set = (v: Partial<typeof article>) => setArticle((a) => ({ ...a, ...v }));

  const submit = async () => {
    setLoading(true);
    try {
      const data = await api.saveArticle(article, initial?.slug);
      router.push({ pathname: '/article/[slug]', params: { slug: data.article.slug } });
    } catch (e) {
      setErrors((e as api.ApiError).errors ?? ['Something went wrong']);
    } finally {
      setLoading(false);
    }
  };
  return (
    <View style={{ marginTop: 16 }}>
      <ListErrors errors={errors} />
      <Fieldset style={{ paddingTop: 5.6 }}>
        <Fieldset>
          <Field
            placeholder={t('title')}
            value={article.title}
            editable={!loading}
            onChangeText={(title) => set({ title })}
          />
        </Fieldset>
        <Fieldset>
          <Field
            placeholder={t('description')}
            value={article.description}
            editable={!loading}
            onChangeText={(description) => set({ description })}
          />
        </Fieldset>
        <Fieldset style={{ height: 151 }}>
          <Field
            multiline
            placeholder={t('body')}
            value={article.body}
            editable={!loading}
            onChangeText={(body) => set({ body })}
          />
        </Fieldset>
        <Fieldset>
          <Field
            placeholder={t('tags')}
            value={tag}
            editable={!loading}
            onChangeText={setTag}
            returnKeyType="done"
            onSubmitEditing={() => {
              if (!tag) return;
              set({ tagList: [...article.tagList, tag] });
              setTag('');
            }}
          />
          <Ul>
            {article.tagList.map((tg) => (
              <Li key={tg}>
                <Txt onPress={() => set({ tagList: article.tagList.filter((x) => x !== tg) })}>{tg}</Txt>
              </Li>
            ))}
          </Ul>
        </Fieldset>
        <ButtonLine>
          <Btn title={t('publish')} disabled={loading} onPress={submit} />
        </ButtonLine>
      </Fieldset>
    </View>
  );
}
