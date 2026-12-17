import { Injectable } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { Db } from './db';
import { unauthorized } from './http';
import { sendFail } from './render';

export interface User {
  id: string;
  email: string;
  username: string;
  password: string | null;
  bio: string | null;
  image: string | null;
}

export type AuthedRequest = Request & { principal?: User };

const SECRET = Buffer.from(
  'nRvyYC4soFxBdZ-F-5Nnzz5USXstR1YylsTd-mA0aKtI9HUlriGrtkf-TiuDapkLiUCogO3JOK7kwZisrHp6wA',
  'utf8',
);
const SESSION_SECONDS = 86400;

@Injectable()
export class JwtService {
  toToken(user: User): string {
    return jwt.sign({}, SECRET, { algorithm: 'HS512', subject: user.id, expiresIn: SESSION_SECONDS });
  }

  getSub(token: string): string | undefined {
    try {
      const claims = jwt.verify(token, SECRET, { algorithms: ['HS512'] });
      return typeof claims === 'object' && typeof claims.sub === 'string' ? claims.sub : undefined;
    } catch {
      return undefined;
    }
  }
}

/** `header.split(" ")` in Java drops trailing empty strings; the token is the second element, whatever the scheme. */
export function tokenOf(header: string | undefined): string | undefined {
  if (header === undefined) return undefined;
  const parts = header.split(' ');
  while (parts.length > 0 && parts[parts.length - 1] === '') parts.pop();
  return parts.length < 2 ? undefined : parts[1];
}

export function findUser(db: Db, column: 'id' | 'username' | 'email', value: string | null): User | undefined {
  if (value === null) return undefined;
  return db.get(`select id, username, email, password, bio, image from users where ${column} = ?`, value) as
    | User
    | undefined;
}

/** JwtTokenFilter: a valid token for an existing user authenticates the request; anything else is anonymous. */
export function jwtFilter(db: Db, jwtService: JwtService) {
  return (req: AuthedRequest, _res: Response, next: NextFunction): void => {
    const token = tokenOf(req.headers.authorization);
    const sub = token === undefined ? undefined : jwtService.getSub(token);
    if (sub !== undefined) req.principal = findUser(db, 'id', sub);
    next();
  };
}

const eq = (p: string) => (path: string) => path === p;
const rootOrBelow = (p: string) => (path: string) => path === p || path.startsWith(`${p}/`);

const PERMIT_ALL: [string | undefined, (path: string) => boolean][] = [
  [undefined, rootOrBelow('/graphiql')],
  [undefined, rootOrBelow('/graphql')],
  ['POST', eq('/users')],
  ['POST', eq('/users/login')],
  ['GET', rootOrBelow('/articles')],
  ['GET', rootOrBelow('/profiles')],
  ['GET', eq('/tags')],
];

/** WebSecurityConfig: which requests may be anonymous; every other request needs a valid token (401, no body). */
export function securityGate() {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    const path = req.path;
    if (req.method === 'OPTIONS') return next();
    if (!(req.method === 'GET' && path === '/articles/feed')) {
      for (const [method, matches] of PERMIT_ALL) if ((method === undefined || method === req.method) && matches(path)) return next();
    }
    if (req.principal) return next();
    sendFail(req, res, unauthorized());
  };
}
