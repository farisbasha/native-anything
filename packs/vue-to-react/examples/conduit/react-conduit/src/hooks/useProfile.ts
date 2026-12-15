// composable/use-profile.ts: watch(username, fetchProfile, { immediate: true }) -> useEffect on username.
import { useEffect, useState } from 'react';
import { type Profile, api } from '../services/api';

export function useProfile(username: string) {
  const [profile, setProfile] = useState<Profile | null>(null);
  useEffect(() => {
    setProfile(null);
    if (!username) return;
    let live = true;
    api.getProfile(username).then((r) => live && setProfile(r.profile));
    return () => {
      live = false;
    };
  }, [username]);
  return { profile, updateProfile: setProfile };
}
