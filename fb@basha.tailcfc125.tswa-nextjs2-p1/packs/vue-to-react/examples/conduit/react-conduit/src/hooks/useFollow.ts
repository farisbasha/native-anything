import { type Profile, api } from '../services/api';
import useAsync from './useAsync';

export function useFollow(username: string, following: boolean, onUpdate: (p: Profile) => void) {
  const { active, run } = useAsync(async () => {
    const res = await (following ? api.unfollow(username) : api.follow(username));
    onUpdate(res.profile);
  });
  return { followProcessGoing: active, toggleFollow: run };
}
