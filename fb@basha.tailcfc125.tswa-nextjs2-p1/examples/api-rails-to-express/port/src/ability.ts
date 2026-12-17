import { isAdmin, isNewbie, USER_STATE, type Reply, type Topic, type User } from './models.js';
import { config } from './config.js';

/**
 * app/models/ability.rb (CanCan) for the objects the API asks about. The original builds a list of rules per
 * user state; the later rule wins. Written here as one function per (subject, action) with the same outcome.
 */
export type Subject = { kind: 'Topic'; topic: Topic } | { kind: 'TopicClass' } | { kind: 'Reply'; reply: Reply; topicClosed: boolean } | { kind: 'ReplyClass' } | { kind: 'User'; user: User };

type Role = 'anonymous' | 'admin' | 'member' | 'vip' | 'maintainer';

/** Ability#initialize: admin, member, hr, vip, maintainer in this order; anything else (blocked, deleted, no user) is anonymous. */
function role(u: User | null): Role {
  if (!u) return 'anonymous';
  if (isAdmin(u)) return 'admin';
  if (u.state === USER_STATE.member || u.state === USER_STATE.hr) return 'member';
  if (u.state === USER_STATE.vip) return 'vip';
  if (u.state === USER_STATE.maintainer) return 'maintainer';
  return 'anonymous';
}

const currentLockReply = (u: User): boolean => {
  if (!isNewbie(u) || !config.rejectNewbieReplyInTheEvening) return false;
  const h = new Date().getUTCHours();
  return h > 22 || h < 9;
};

export function can(u: User | null, action: string, s: Subject): boolean {
  const r = role(u);
  if (r === 'admin') return true; // can :manage, :all
  if (r === 'anonymous') return s.kind === 'TopicClass' || s.kind === 'Topic' ? ['read', 'feed', 'node'].includes(action) : s.kind === 'Reply' ? ['read', 'reply_to'].includes(action) : false;
  const me = u as User;
  switch (s.kind) {
    case 'TopicClass':
      if (r === 'maintainer') return true;
      if (action === 'create') return !isNewbie(me);
      return ['read', 'feed', 'node', 'favorite', 'unfavorite', 'follow', 'unfollow'].includes(action);
    case 'Topic': {
      if (r === 'maintainer') return true; // can :manage, Topic (and :lock_node)
      const t = s.topic;
      if (['read', 'feed', 'node', 'favorite', 'unfavorite', 'follow', 'unfollow'].includes(action)) return true;
      if (['update', 'open', 'close'].includes(action)) return t.user_id === me.id;
      if (action === 'change_node') return t.user_id === me.id && t.lock_node === false;
      if (action === 'destroy') return t.user_id === me.id && t.replies_count === 0;
      if (action === 'create') return !isNewbie(me);
      return false;
    }
    case 'ReplyClass':
      if (r === 'maintainer') return true;
      if (action === 'create') return !currentLockReply(me);
      return ['read', 'reply_to', 'update', 'destroy'].includes(action); // conditions do not count for a class
    case 'Reply': {
      if (r === 'maintainer') return true; // can :manage, Reply, after the closed-topic rule, so it wins
      if (['create', 'update', 'destroy'].includes(action)) {
        if (s.topicClosed) return false; // cannot %i[create update destroy], Reply, topic: { closed?: true }
        if (action === 'create') return !currentLockReply(me);
        return s.reply.user_id === me.id;
      }
      return ['read', 'reply_to'].includes(action);
    }
    case 'User':
      return false;
  }
}
