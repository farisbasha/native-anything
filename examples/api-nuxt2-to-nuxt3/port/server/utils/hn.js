// server/api/hn/{index,feeds,item,user}.ts of the original (h3 0.2, mounted with `serverMiddleware` at /api/hn), as plain
// functions for the Nitro middleware in server/middleware/1.hn.js (server.01, server.02). ohmyfetch's $fetch became ofetch's
// $fetch (server.05); the mapping of Firebase's fields, the slice from `page * 10` and the error texts are the original's.
import { getQuery, parseURL, withoutLeadingSlash } from 'ufo'
import { feeds, validFeeds } from '~/utils/api'

export const baseURL = 'https://hacker-news.firebaseio.com/v0'

// h3 0.2's createError: an Error with a statusCode and a statusMessage
export function hnError({ statusCode, statusMessage }) {
  const err = new Error()
  err.statusCode = statusCode
  err.statusMessage = statusMessage
  return err
}

const feedUrls = {
  ask: 'askstories',
  jobs: 'jobstories',
  show: 'showstories',
  newest: 'newstories',
  news: 'topstories',
}

export async function fetchItem(id, withComments = false) {
  const item = await $fetch(`${baseURL}/item/${id}.json`)
  item.kids = item.kids || {}
  return {
    id: item.id,
    user: item.by,
    points: item.score,
    time: item.time,
    content: item.text,
    url: item.url,
    type: item.type,
    title: item.title,
    comments_count: Object.values(item.kids).length,
    comments: withComments ? await Promise.all(Object.values(item.kids).map((id) => fetchItem(id, withComments))) : [],
  }
}

async function fetchFeed(feed, page = '1') {
  const entries = Object.values(await $fetch(`${baseURL}/${feedUrls[feed]}.json`)).slice(
    Number(page) * 10,
    Number(page) * 10 + 10,
  )
  return Promise.all(entries.map((id) => fetchItem(id)))
}

async function fetchUser(id) {
  const user = await $fetch(`${baseURL}/user/${id}.json`)
  return {
    id: user.id,
    karma: user.karma,
    created_time: user.created,
    about: user.about,
  }
}

// feeds.ts: the fallback handler of the app
export function feedsHandler(url) {
  const { pathname, search } = parseURL(url)
  const feed = withoutLeadingSlash(pathname)
  const { page = '1' } = getQuery(search)

  if (!validFeeds.includes(feed) || String(Number(page)) !== page) {
    throw hnError({
      statusCode: 422,
      statusMessage: `Must provide one of ${validFeeds.join(', ')} and a valid page number.`,
    })
  }

  return fetchFeed(feed, page)
}

// item.ts
export function itemHandler(url) {
  const itemId = withoutLeadingSlash(url)
  if (!itemId) {
    throw hnError({
      statusCode: 422,
      statusMessage: 'Must provide a user ID.',
    })
  }
  return fetchItem(itemId, true)
}

// user.ts
export function userHandler(url) {
  const userId = withoutLeadingSlash(url)
  if (!userId) {
    throw hnError({
      statusCode: 422,
      statusMessage: 'Must provide a user ID.',
    })
  }
  return fetchUser(userId)
}

export { feeds }
