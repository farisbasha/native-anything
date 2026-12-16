import { useRouter } from 'expo-router';
import React, { useState } from 'react';

import * as api from '../api';
import { useAuth } from '../auth';
import { Btn } from '../html';
import { useTranslations } from '../i18n';

// components/common/FollowButton.tsx (+ FollowProvider: the state lives next to the button here)
export function FollowButton({ author, following: initial }: { author: string; following: boolean | null }) {
  const [following, setFollowing] = useState(Boolean(initial));
  const [loading, setLoading] = useState(false);
  const { currentUser } = useAuth();
  const router = useRouter();
  const t = useTranslations('Profile');
  return (
    <Btn
      icon={12}
      title={`  ${following ? t('unfollow') : t('follow')} ${author}`}
      disabled={loading}
      onPress={async () => {
        if (!currentUser) {
          router.push('/login');
          return;
        }
        setLoading(true);
        try {
          setFollowing((await api.setFollow(author, !following)).profile.following);
        } finally {
          setLoading(false);
        }
      }}
    />
  );
}
