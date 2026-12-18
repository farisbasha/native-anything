// Offline stand-in for the Hacker News Firebase API (https://github.com/HackerNews/API), the upstream that both sides' server
// routes read. Only what the application calls, with Firebase's shapes:
//   GET /v0/topstories.json, newstories, askstories, showstories, jobstories   -> an array of item ids
//   GET /v0/item/<id>.json                                                     -> the item (story, job, comment), or null
//   GET /v0/user/<id>.json                                                     -> the user, or null
// An unknown item or user is `null` with status 200, as Firebase answers; any other path is `null` too. The data is ours:
// invented titles, texts and user names, built below from a fixed seed (no random value at run time). Every time is a whole
// number of minutes before NOW, the instant both servers' clock is fixed to (rig/clock.cjs) and the flow's `now`.
// Nothing is written, so no reset is needed. Usage: node server.mjs [port]   (default 18421)
import http from 'node:http';

const port = Number(process.argv[2] ?? 18421);
const NOW = Date.UTC(2026, 2, 2, 12, 0, 0) / 1000; // 2 March 2026 12:00 UTC, in seconds
const MIN = 60;
const HOUR = 3600;
const DAY = 86400;

// mulberry32: the same sequence on every start
let seed = 0x5eed2021;
const rand = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = (a) => a[Math.floor(rand() * a.length)];

const ADJ = ['Quiet', 'Tiny', 'Practical', 'Unusual', 'Slow', 'Portable', 'Boring', 'Honest', 'Forgotten', 'Careful', 'Small', 'Plain'];
const NOUN = ['compilers', 'spreadsheets', 'parsers', 'kitchen timers', 'tide tables', 'bus schedules', 'file formats', 'sewing patterns',
  'garden sensors', 'map tiles', 'chess engines', 'typefaces', 'bike lights', 'weather logs', 'library catalogues'];
const TAIL = ['that still work', 'in 400 lines', 'explained with diagrams', 'for the rest of us', 'from first principles',
  'without a framework', 'on a single board computer', 'and what they taught us', 'a field report', 'revisited'];
const HOSTS = ['https://www.example.com/posts/', 'https://blog.example.org/', 'https://docs.sample.dev/guide?id=', 'http://news.example.net/item?id=',
  'https://deep.sub.example.co.uk/a/', 'https://example.io/', 'https://www.notes.example.edu/'];
const AUTHORS = ['grace_h', 'linus_t', 'ken_t', 'barbara_l', 'edsger_d', 'frances_a', 'dennis_r', 'radia_p', 'plain_user'];

const items = {};
const users = {};
const put = (o) => {
  items[o.id] = o;
  return o.id;
};

// a story with the given id, minutes old and kid count; every kid is a real comment
let nextComment = 59001;
const fillerComments = (n, parentTime) => {
  const kids = [];
  for (let k = 0; k < n; k++) {
    kids.push(put({ by: pick(AUTHORS), id: nextComment++, parent: 0, text: `Comment number ${k + 1}.`, time: parentTime + MIN, type: 'comment' }));
  }
  return kids;
};
const story = (id, ageMinutes, { url = true, kids } = {}) => {
  const time = NOW - ageMinutes * MIN;
  const title = `${pick(ADJ)} ${pick(NOUN)} ${pick(TAIL)}`;
  const o = { by: pick(AUTHORS), descendants: 0, id, score: 1 + Math.floor(rand() * 600), time, title, type: 'story' };
  if (url) o.url = `${pick(HOSTS)}${id}`;
  const n = kids ?? Math.floor(rand() * 4);
  if (n > 0) o.kids = fillerComments(n, time);
  o.descendants = n;
  return put(o);
};

// ages in minutes: spread over minutes, hours and days, never on a boundary that a few seconds could cross
const age = (i) => [1, 2, 7, 45, 59, 60, 61, 119, 120, 300, 1439, 1440, 1441, 2880, 10080][i % 15] + Math.floor(i / 15) * 3 * 1440;

// news: 110 stories (10 pages of the original's slice); 40011 is the featured story, the first of page 1
const news = [];
for (let i = 0; i < 110; i++) {
  const id = 40001 + i;
  if (id === 40011) {
    news.push(id);
    continue;
  }
  news.push(story(id, age(i), { url: i % 5 !== 3, kids: i % 9 === 0 ? 1 : undefined }));
}
// the featured story: nested comments, a deleted one, HTML in texts, one reply and several replies
put({ by: 'ada_l', descendants: 8, id: 40011, kids: [50001, 50002, 50003, 50004], score: 412,
  time: NOW - 3 * HOUR, title: 'A tour of the 1985 compiler that still runs our payroll', type: 'story',
  url: 'https://www.example.com/blog/payroll-compiler' });
put({ by: 'plain_user', id: 50001, kids: [50011, 50012], parent: 40011, time: NOW - 2 * HOUR, type: 'comment',
  text: '<p>I maintained a system like this for six years.</p><p>The manual is still <a href="https://example.org/manual" rel="nofollow">online</a>, and it is better than most new ones.</p>' });
put({ by: 'grace_h', id: 50011, kids: [50021], parent: 50001, time: NOW - HOUR, type: 'comment', text: 'Same here. Nobody dares to touch the build.' });
put({ by: 'ada_l', id: 50021, parent: 50011, time: NOW - 59 * MIN, type: 'comment',
  text: 'The trick was a test for every report:<p><pre><code>  MOVE TOTAL TO PRINT-LINE.\n  WRITE PRINT-LINE.\n</code></pre>' });
put({ deleted: true, id: 50012, parent: 50001, time: NOW - 50 * MIN, type: 'comment' });
put({ by: 'linus_t', id: 50002, kids: [50013], parent: 40011, time: NOW - MIN, type: 'comment', text: 'Short and good.' });
put({ by: 'grace_h', id: 50013, parent: 50002, time: NOW - MIN, type: 'comment', text: 'Agreed &amp; bookmarked, it&#x27;s rare.' });
put({ dead: true, deleted: true, id: 50003, parent: 40011, time: NOW - 30 * MIN, type: 'comment' });
put({ by: 'ken_t', id: 50004, parent: 40011, time: NOW - 2 * DAY, type: 'comment', text: 'We replaced ours in 2019 and regretted it.' });

// newest: 40 stories, all younger than the news ones
const newest = [];
for (let i = 0; i < 40; i++) newest.push(story(44001 + i, 1 + i * 7));

// ask: 25 Ask HN items (no url); 41021 is the first of page 2 and has no comment
const ask = [];
for (let i = 0; i < 25; i++) {
  const id = 41001 + i;
  if (id === 41021) {
    ask.push(put({ by: 'plain_user', descendants: 0, id, score: 31, text: '<p>What do you use to keep notes for twenty years?</p>',
      time: NOW - 5 * HOUR, title: 'Ask HN: What file format outlives its software?', type: 'story' }));
    continue;
  }
  const id2 = story(id, age(i + 3), { url: false });
  items[id2].title = `Ask HN: ${items[id2].title}?`;
  ask.push(id2);
}

// show: 8 stories, fewer than the original's slice skips
const show = [];
for (let i = 0; i < 8; i++) {
  const id2 = story(42001 + i, age(i + 5));
  items[id2].title = `Show HN: ${items[id2].title}`;
  show.push(id2);
}

// jobs: 16 job items (no comments, score 1)
const jobs = [];
for (let i = 0; i < 16; i++) {
  const id = 43001 + i;
  jobs.push(put({ by: 'frances_a', id, score: 1, time: NOW - age(i) * MIN, title: `Example Labs ${i + 1} is hiring a ${pick(NOUN).replace(/s$/, '')} engineer`,
    type: 'job', url: `https://jobs.example.com/${id}` }));
}

// users: one with an about text, one without (karma 0), the rest plain
users.ada_l = { about: '<p>Writes compilers for fun.</p><p>Notes: <a href="https://example.com/ada" rel="nofollow">example.com/ada</a></p>',
  created: NOW - 400 * DAY, id: 'ada_l', karma: 15230, submitted: [40011, 50021] };
users.plain_user = { created: NOW - DAY, id: 'plain_user', karma: 0, submitted: [50001] };
for (const name of AUTHORS) {
  if (!users[name]) users[name] = { about: `Hello, I am ${name}.`, created: NOW - (30 + name.length) * DAY, id: name, karma: 10 * name.length };
}

const FEEDS = { topstories: news, newstories: newest, askstories: ask, showstories: show, jobstories: jobs };

http
  .createServer((req, res) => {
    const path = new URL(req.url, 'http://mock').pathname;
    let body = null;
    let m;
    if ((m = path.match(/^\/v0\/(\w+)\.json$/)) && FEEDS[m[1]]) body = FEEDS[m[1]];
    else if ((m = path.match(/^\/v0\/item\/([^/]+)\.json$/))) body = items[m[1]] ?? null;
    else if ((m = path.match(/^\/v0\/user\/([^/]+)\.json$/))) body = users[m[1]] ?? null;
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-cache' });
    res.end(JSON.stringify(body));
  })
  .listen(port, '0.0.0.0', () => console.log(`hn mock on ${port}`));
