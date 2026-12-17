// The types the components import from the original's lib/db/schema.ts, as the JSON the server sends (dates are strings).
export type User = {
  id: number;
  name: string | null;
  email: string;
  passwordHash: string;
  role: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

export type Team = {
  id: number;
  name: string;
  createdAt: string;
  updatedAt: string;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  stripeProductId: string | null;
  planName: string | null;
  subscriptionStatus: string | null;
};

export type TeamMember = { id: number; userId: number; teamId: number; role: string; joinedAt: string };

export type TeamDataWithMembers = Team & {
  teamMembers: (TeamMember & { user: Pick<User, 'id' | 'name' | 'email'> })[];
};

export enum ActivityType {
  SIGN_UP = 'SIGN_UP',
  SIGN_IN = 'SIGN_IN',
  SIGN_OUT = 'SIGN_OUT',
  UPDATE_PASSWORD = 'UPDATE_PASSWORD',
  DELETE_ACCOUNT = 'DELETE_ACCOUNT',
  UPDATE_ACCOUNT = 'UPDATE_ACCOUNT',
  CREATE_TEAM = 'CREATE_TEAM',
  REMOVE_TEAM_MEMBER = 'REMOVE_TEAM_MEMBER',
  INVITE_TEAM_MEMBER = 'INVITE_TEAM_MEMBER',
  ACCEPT_INVITATION = 'ACCEPT_INVITATION',
}
