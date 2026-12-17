#!/usr/bin/env node
// Builds nextjs-actions-vs-hono.api.json from the compact table below. The JSON is what `rwa prove api` reads and is
// committed; this script is the readable source of the corpus (one line per request, the two wire formats are written once).
//   node rig/make-config.mjs            write ../nextjs-actions-vs-hono.api.json
//   node rig/make-config.mjs --check    exit 1 if the committed JSON is not what this script writes
//
// Each request is ONE logical call that the judge sends to both sides:
//   OLD (Next.js)  a server action: POST <page that imports it> with headers Next-Action/Origin/Accept, a text/plain
//                  JSON array of the arguments, or multipart for FormData actions (React's encoding: fields named
//                  `_1_<name>`, root part `0` = `[prevState,"$K1"]` sent last)
//   NEW (Hono)     an explicit route, JSON or multipart
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, '..', 'nextjs-actions-vs-hono.api.json');
const PEEK = 'http://127.0.0.1:${RWA_RIG_PORT_PEEK:-18197}';
const ORIGIN = { Origin: '{{baseUrl}}' };
const cookie = (u) => ({ Cookie: `taxhacker.session_token={{tok_${u}}}; taxhacker.session_data={{dat_${u}}}` });
const tokenOnly = (u) => ({ Cookie: `taxhacker.session_token={{tok_${u}}}` });
const BAD = { Cookie: 'taxhacker.session_token=garbage.value' };
const NONE = {};

const reqs = [];
const add = (r) => reqs.push(r);

/** A server action called with JSON arguments (`args` is the argument list) vs an explicit JSON route. */
function act(id, { as = 'ann', hdr, action, page, args, method, route, json, captures }) {
  const h = hdr ?? cookie(as);
  add({
    id, method, path: route, headers: { ...ORIGIN, ...h }, ...(json !== undefined ? { json } : {}), ...(captures ? { captures } : {}),
    sides: {
      old: {
        method: 'POST', path: page,
        headers: { ...h, ...ORIGIN, 'Next-Action': `{{act_${action}}}`, Accept: 'text/x-component' },
        contentType: 'text/plain;charset=UTF-8', body: JSON.stringify(args),
      },
    },
  });
}
/** A FormData action. `prev` true: useActionState action (prevState, formData); false: (formData). `files`: [{field, filename, contentType, text|base64}]. */
function form(id, { as = 'ann', hdr, action, page, prev = true, fields = {}, files = [], method, route, newFields, newFiles, captures }) {
  const h = hdr ?? cookie(as);
  const oldFields = Object.fromEntries(Object.entries(fields).map(([k, v]) => [`_1_${k}`, v]));
  const oldFiles = files.map((f) => ({ ...f, field: `_1_${f.field}` }));
  add({
    id, method, path: route, headers: { ...ORIGIN, ...h }, ...(captures ? { captures } : {}),
    form: { fields: newFields ?? fields, ...((newFiles ?? files).length ? { files: newFiles ?? files } : {}) },
    sides: {
      old: {
        method: 'POST', path: page,
        headers: { ...h, ...ORIGIN, 'Next-Action': `{{act_${action}}}`, Accept: 'text/x-component' },
        form: { fields: oldFields, ...(oldFiles.length ? { files: oldFiles } : {}), trailingFields: { 0: prev ? '[null,"$K1"]' : '["$K1"]' } },
      },
    },
  });
}
/** A plain GET (route of the original, same path on both sides). */
const get = (id, p, h, captures) => add({ id, method: 'GET', path: p, headers: h, ...(captures ? { captures } : {}) });
/** Reads an id or the sign-in code from the rig's helper (rig/otp-peek.mjs); the helper's side parameter differs. */
const peek = (id, q, captureVar, from) =>
  add({
    id, method: 'GET', path: `${PEEK}/${q('new')}`, captures: [{ var: captureVar, from }],
    sides: { old: { path: `${PEEK}/${q('old')}` } },
  });

const png = 'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP4z8Dwn+E/EDAwMDAAAA0RAgIAK3tnVwAAAABJRU5ErkJggg==';
const txt = (s) => ({ contentType: 'text/plain', text: s });
const TX = (name, over = {}) => ({ name, merchant: 'Cafe', total: '12.5', currencyCode: 'USD', issuedAt: '2024-05-01', categoryCode: 'food', projectCode: 'personal', note: `note ${name}`, ...over });

// ---------------------------------------------------------------- auth (better-auth, mounted unchanged)
add({ id: 'auth/health', method: 'GET', path: '/api/auth/ok' });
add({ id: 'auth/session-anonymous', method: 'GET', path: '/api/auth/get-session' });
const otp = (id, email) => add({ id, method: 'POST', path: '/api/auth/email-otp/send-verification-otp', headers: ORIGIN, json: { email, type: 'sign-in' } });
otp('auth/otp-unknown-user', 'nobody@rwa.test');
otp('auth/otp-ann', 'ann@rwa.test');
peek('auth/peek-otp-ann', (s) => `otp?side=${s}&email=ann@rwa.test`, 'otp_ann', 'body.otp');
add({ id: 'auth/login-wrong-code', method: 'POST', path: '/api/auth/sign-in/email-otp', headers: ORIGIN, json: { email: 'ann@rwa.test', otp: '1234567' } });
add({
  id: 'auth/login-ann', method: 'POST', path: '/api/auth/sign-in/email-otp', headers: ORIGIN, json: { email: 'ann@rwa.test', otp: '{{otp_ann}}' },
  captures: [{ var: 'tok_ann', from: 'cookie.taxhacker.session_token' }, { var: 'dat_ann', from: 'cookie.taxhacker.session_data' }],
});
otp('auth/otp-bob', 'bob@rwa.test');
peek('auth/peek-otp-bob', (s) => `otp?side=${s}&email=bob@rwa.test`, 'otp_bob', 'body.otp');
add({
  id: 'auth/login-bob', method: 'POST', path: '/api/auth/sign-in/email-otp', headers: ORIGIN, json: { email: 'bob@rwa.test', otp: '{{otp_bob}}' },
  captures: [{ var: 'tok_bob', from: 'cookie.taxhacker.session_token' }, { var: 'dat_bob', from: 'cookie.taxhacker.session_data' }],
});
add({ id: 'auth/session-ann', method: 'GET', path: '/api/auth/get-session', headers: cookie('ann') });

// ---------------------------------------------------------------- no session cookie / a cookie that is not a session
const P_ADD = { action: 'addProjectAction', page: '/settings/projects', method: 'POST', route: '/api/projects' };
act('anon/add-project', { ...P_ADD, hdr: NONE, args: [{ name: 'Anon', color: '#111111' }], json: { name: 'Anon', color: '#111111' } });
act('bad-cookie/add-project', { ...P_ADD, hdr: BAD, args: [{ name: 'Anon', color: '#111111' }], json: { name: 'Anon', color: '#111111' } });
form('anon/create-transaction', { hdr: NONE, action: 'createTransactionAction', page: '/transactions', method: 'POST', route: '/api/transactions', fields: TX('Anon') });
form('bad-cookie/create-transaction', { hdr: BAD, action: 'createTransactionAction', page: '/transactions', method: 'POST', route: '/api/transactions', fields: TX('Anon') });
form('anon/upload', { hdr: NONE, action: 'uploadFilesAction', page: '/unsorted', prev: false, method: 'POST', route: '/api/files/upload', files: [{ field: 'files', filename: 'anon.txt', ...txt('anon') }] });
get('anon/export', '/export/transactions?fields=name,total', NONE);
get('bad-cookie/export', '/export/transactions?fields=name,total', BAD);
get('anon/download', '/files/download/00000000-0000-4000-8000-000000000001', NONE);

// ---------------------------------------------------------------- projects
act('projects/add', { ...P_ADD, args: [{ name: 'Project One', color: '#ff0000' }], json: { name: 'Project One', color: '#ff0000' } });
act('projects/add-name-too-long', { ...P_ADD, args: [{ name: 'x'.repeat(129), color: '#ff0000' }], json: { name: 'x'.repeat(129), color: '#ff0000' } });
act('projects/add-duplicate', { ...P_ADD, args: [{ name: 'Project One', color: '#00ff00' }], json: { name: 'Project One', color: '#00ff00' } });
const P_EDIT = (code) => ({ action: 'editProjectAction', page: '/settings/projects', method: 'PUT', route: `/api/projects/${code}` });
act('projects/edit', { ...P_EDIT('project_one'), args: ['project_one', { name: 'Project 1', color: '#0000ff', llm_prompt: 'p1' }], json: { name: 'Project 1', color: '#0000ff', llm_prompt: 'p1' } });
act('projects/edit-missing', { ...P_EDIT('nope'), args: ['nope', { name: 'X', color: '#0000ff' }], json: { name: 'X', color: '#0000ff' } });
act('projects/edit-other-user', { ...P_EDIT('project_one'), as: 'bob', args: ['project_one', { name: 'Stolen', color: '#0000ff' }], json: { name: 'Stolen', color: '#0000ff' } });
const P_DEL = (code) => ({ action: 'deleteProjectAction', page: '/settings/projects', method: 'DELETE', route: `/api/projects/${code}` });
act('projects/delete-other-user', { ...P_DEL('project_one'), as: 'bob', args: ['project_one'] });
act('projects/add-second', { ...P_ADD, args: [{ name: 'Second', color: '#abcdef' }], json: { name: 'Second', color: '#abcdef' } });
act('projects/delete', { ...P_DEL('second'), args: ['second'] });
act('projects/delete-missing', { ...P_DEL('second'), args: ['second'] });

// ---------------------------------------------------------------- currencies
const C_ADD = { action: 'addCurrencyAction', page: '/settings/currencies', method: 'POST', route: '/api/currencies' };
act('currencies/add', { ...C_ADD, args: [{ code: 'XTS', name: 'Test' }], json: { code: 'XTS', name: 'Test' } });
act('currencies/add-code-too-long', { ...C_ADD, args: [{ code: 'TOOLONGCODE', name: 'Test' }], json: { code: 'TOOLONGCODE', name: 'Test' } });
act('currencies/add-duplicate', { ...C_ADD, args: [{ code: 'XTS', name: 'Again' }], json: { code: 'XTS', name: 'Again' } });
act('currencies/edit', { action: 'editCurrencyAction', page: '/settings/currencies', method: 'PUT', route: '/api/currencies/XTS', args: ['XTS', { code: 'XTS', name: 'Renamed' }], json: { code: 'XTS', name: 'Renamed' } });
act('currencies/delete', { action: 'deleteCurrencyAction', page: '/settings/currencies', method: 'DELETE', route: '/api/currencies/XTS', args: ['XTS'] });
act('currencies/delete-missing', { action: 'deleteCurrencyAction', page: '/settings/currencies', method: 'DELETE', route: '/api/currencies/XTS', args: ['XTS'] });

// ---------------------------------------------------------------- categories
const K_ADD = { action: 'addCategoryAction', page: '/settings/categories', method: 'POST', route: '/api/categories' };
act('categories/add', { ...K_ADD, args: [{ name: 'Travel Test', color: '#123456', llm_prompt: 'trips' }], json: { name: 'Travel Test', color: '#123456', llm_prompt: 'trips' } });
act('categories/add-duplicate', { ...K_ADD, args: [{ name: 'Travel Test', color: '#123456' }], json: { name: 'Travel Test', color: '#123456' } });
act('categories/add-color-too-long', { ...K_ADD, args: [{ name: 'Bad', color: '#12345678' }], json: { name: 'Bad', color: '#12345678' } });
act('categories/edit', { action: 'editCategoryAction', page: '/settings/categories', method: 'PUT', route: '/api/categories/travel_test', args: ['travel_test', { name: 'Travel Edited', color: '#654321' }], json: { name: 'Travel Edited', color: '#654321' } });
act('categories/delete-other-user', { action: 'deleteCategoryAction', page: '/settings/categories', method: 'DELETE', route: '/api/categories/travel_test', as: 'bob', args: ['travel_test'] });
act('categories/add-for-delete', { ...K_ADD, args: [{ name: 'Gone Soon', color: '#222222' }], json: { name: 'Gone Soon', color: '#222222' } });
act('categories/delete', { action: 'deleteCategoryAction', page: '/settings/categories', method: 'DELETE', route: '/api/categories/gone_soon', args: ['gone_soon'] });

// ---------------------------------------------------------------- fields
const F_ADD = { action: 'addFieldAction', page: '/settings/fields', method: 'POST', route: '/api/fields' };
act('fields/add', { ...F_ADD, args: [{ name: 'Custom Note', type: 'string', isVisibleInList: true, isRequired: false }], json: { name: 'Custom Note', type: 'string', isVisibleInList: true, isRequired: false } });
act('fields/add-name-too-long', { ...F_ADD, args: [{ name: 'x'.repeat(129) }], json: { name: 'x'.repeat(129) } });
act('fields/edit', { action: 'editFieldAction', page: '/settings/fields', method: 'PUT', route: '/api/fields/custom_note', args: ['custom_note', { name: 'Custom Note 2', type: 'number', isRequired: true }], json: { name: 'Custom Note 2', type: 'number', isRequired: true } });
act('fields/visibility', { action: 'updateFieldVisibilityAction', page: '/transactions', method: 'PUT', route: '/api/fields/custom_note/visibility', args: ['custom_note', false], json: { isVisible: false } });
act('fields/visibility-missing', { action: 'updateFieldVisibilityAction', page: '/transactions', method: 'PUT', route: '/api/fields/nope/visibility', args: ['nope', true], json: { isVisible: true } });
act('fields/delete', { action: 'deleteFieldAction', page: '/settings/fields', method: 'DELETE', route: '/api/fields/custom_note', args: ['custom_note'] });

// ---------------------------------------------------------------- settings and profile
form('settings/save', { action: 'saveSettingsAction', page: '/settings/llm', method: 'PUT', route: '/api/settings', fields: { default_currency: 'GBP', default_type: 'income' } });
form('settings/save-invalid-format', { action: 'saveSettingsAction', page: '/settings/llm', method: 'PUT', route: '/api/settings', fields: { llm_attachment_format: 'gif' } });
form('settings/save-self-hosted-only-ignored', { action: 'saveSettingsAction', page: '/settings/llm', method: 'PUT', route: '/api/settings', fields: { openai_api_key: 'sk-test', default_project: 'personal' } });
const PR = { action: 'saveProfileAction', page: '/settings/profile', method: 'PUT', route: '/api/profile' };
form('profile/save-text', { ...PR, fields: { name: 'Ann Lee', businessName: 'Ann Ltd', businessAddress: '1 Road', businessBankDetails: 'IBAN 123' } });
form('profile/name-too-long', { ...PR, fields: { name: 'x'.repeat(129) } });
form('profile/avatar-and-logo', { ...PR, fields: { name: 'Ann Lee' }, files: [{ field: 'avatar', filename: 'me.png', contentType: 'image/png', base64: png }, { field: 'businessLogo', filename: 'logo.png', contentType: 'image/png', base64: png }] });
form('profile/avatar-not-an-image', { ...PR, fields: { name: 'Ann Lee' }, files: [{ field: 'avatar', filename: 'me.txt', ...txt('this is not an image') }] });

// ---------------------------------------------------------------- transactions
const T_NEW = { action: 'createTransactionAction', page: '/transactions', method: 'POST', route: '/api/transactions' };
form('transactions/create', { ...T_NEW, fields: TX('Lunch') });
form('transactions/create-duplicate', { ...T_NEW, fields: TX('Lunch again') });
form('transactions/create-duplicate-default-currency', { ...T_NEW, fields: (({ currencyCode, ...rest }) => rest)(TX('Lunch no currency')) });
form('transactions/create-duplicate-forced', { ...T_NEW, fields: TX('Lunch forced', { forceSave: 'true' }) });
form('transactions/create-second', { ...T_NEW, fields: TX('Taxi', { merchant: 'Cab', total: '30', issuedAt: '2024-05-02', type: 'expense' }) });
form('transactions/create-bad-total', { ...T_NEW, fields: TX('Broken', { total: 'abc' }) });
form('transactions/create-name-too-long', { ...T_NEW, fields: TX('x'.repeat(129)) });
form('transactions/create-for-bob', { ...T_NEW, as: 'bob', fields: TX('Bob lunch') });
peek('transactions/peek-lunch', (s) => `id?side=${s}&kind=transaction&email=ann@rwa.test&name=Lunch`, 'tx_lunch', 'body.id');
peek('transactions/peek-taxi', (s) => `id?side=${s}&kind=transaction&email=ann@rwa.test&name=Taxi`, 'tx_taxi', 'body.id');
peek('transactions/peek-bob', (s) => `id?side=${s}&kind=transaction&email=bob@rwa.test&name=Bob lunch`, 'tx_bob', 'body.id');
const T_SAVE = (id) => ({ action: 'saveTransactionAction', page: `/transactions/${id}`, method: 'PUT', route: `/api/transactions/${id}` });
form('transactions/save', { ...T_SAVE('{{tx_lunch}}'), fields: { transactionId: '{{tx_lunch}}', ...TX('Lunch', { total: '15.75', note: 'edited' }) }, newFields: TX('Lunch', { total: '15.75', note: 'edited' }) });
form('transactions/save-missing', { ...T_SAVE('00000000-0000-4000-8000-000000000009'), fields: { transactionId: '00000000-0000-4000-8000-000000000009', ...TX('Ghost') }, newFields: TX('Ghost') });
form('transactions/save-other-user', { ...T_SAVE('{{tx_lunch}}'), as: 'bob', fields: { transactionId: '{{tx_lunch}}', ...TX('Hijacked') }, newFields: TX('Hijacked') });
act('transactions/delete-other-user', { action: 'deleteTransactionAction', page: '/unsorted', method: 'DELETE', route: '/api/transactions/{{tx_lunch}}', as: 'bob', args: [null, '{{tx_lunch}}'] });
act('transactions/delete-missing', { action: 'deleteTransactionAction', page: '/unsorted', method: 'DELETE', route: '/api/transactions/00000000-0000-4000-8000-000000000009', args: [null, '00000000-0000-4000-8000-000000000009'] });

// files of a transaction
const TF = (id) => ({ action: 'uploadTransactionFilesAction', page: '/unsorted', prev: false, method: 'POST', route: `/api/transactions/${id}/files` });
form('transaction-files/upload-one', { ...TF('{{tx_lunch}}'), fields: { transactionId: '{{tx_lunch}}' }, newFields: {}, files: [{ field: 'files', filename: 'receipt-a.txt', ...txt('receipt A {{uid}}\n') }] });
form('transaction-files/upload-two', { ...TF('{{tx_lunch}}'), fields: { transactionId: '{{tx_lunch}}' }, newFields: {}, files: [{ field: 'files', filename: 'receipt-b.txt', ...txt('receipt B {{uid}}\n') }, { field: 'files', filename: 'photo.png', contentType: 'image/png', base64: png }] });
form('transaction-files/upload-other-user', { ...TF('{{tx_lunch}}'), as: 'bob', fields: { transactionId: '{{tx_lunch}}' }, newFields: {}, files: [{ field: 'files', filename: 'bob.txt', ...txt('bob {{uid}}') }] });
form('transaction-files/upload-missing-transaction', { ...TF('00000000-0000-4000-8000-000000000009'), fields: { transactionId: '00000000-0000-4000-8000-000000000009' }, newFields: {}, files: [{ field: 'files', filename: 'x.txt', ...txt('x') }] });
peek('transaction-files/peek-receipt-a', (s) => `id?side=${s}&kind=file&email=ann@rwa.test&name=receipt-a.txt`, 'file_a', 'body.id');
peek('transaction-files/peek-receipt-b', (s) => `id?side=${s}&kind=file&email=ann@rwa.test&name=receipt-b.txt`, 'file_b', 'body.id');
peek('transaction-files/peek-photo', (s) => `id?side=${s}&kind=file&email=ann@rwa.test&name=photo.png`, 'file_png', 'body.id');
get('files/download-own', '/files/download/{{file_a}}', cookie('ann'));
get('files/download-other-user', '/files/download/{{file_a}}', cookie('bob'));
get('files/download-malformed-id', '/files/download/xyz', cookie('ann'));
get('files/preview-text', '/files/preview/{{file_a}}', cookie('ann'));
get('files/preview-image', '/files/preview/{{file_png}}', cookie('ann'));
get('files/preview-page-out-of-range', '/files/preview/{{file_a}}?page=3', cookie('ann'));
get('files/static-avatar', '/files/static/avatar.webp', cookie('ann'));
get('files/static-missing', '/files/static/nothing.png', cookie('ann'));
act('transaction-files/delete-other-user', { action: 'deleteTransactionFileAction', page: '/transactions/{{tx_lunch}}', method: 'DELETE', route: '/api/transactions/{{tx_lunch}}/files/{{file_b}}', as: 'bob', args: ['{{tx_lunch}}', '{{file_b}}'] });
act('transaction-files/delete', { action: 'deleteTransactionFileAction', page: '/transactions/{{tx_lunch}}', method: 'DELETE', route: '/api/transactions/{{tx_lunch}}/files/{{file_b}}', args: ['{{tx_lunch}}', '{{file_b}}'] });
act('transaction-files/delete-again', { action: 'deleteTransactionFileAction', page: '/transactions/{{tx_lunch}}', method: 'DELETE', route: '/api/transactions/{{tx_lunch}}/files/{{file_b}}', args: ['{{tx_lunch}}', '{{file_b}}'] });

// unsorted uploads
const UP = { action: 'uploadFilesAction', page: '/unsorted', prev: false, method: 'POST', route: '/api/files/upload' };
form('files/upload-single', { ...UP, files: [{ field: 'files', filename: 'invoice-1.txt', ...txt('invoice one {{uid}}\n') }] });
form('files/upload-multiple', { ...UP, files: [{ field: 'files', filename: 'invoice-2.txt', ...txt('invoice two {{uid}}\n') }, { field: 'files', filename: 'scan.png', contentType: 'image/png', base64: png }] });
form('files/upload-same-name-twice', { ...UP, files: [{ field: 'files', filename: 'invoice-1.txt', ...txt('invoice one, second copy {{uid}}\n') }] });
form('files/upload-none', { ...UP, fields: { note: 'no files here' }, newFields: { note: 'no files here' } });
form('files/upload-empty-file', { ...UP, files: [{ field: 'files', filename: 'empty.txt', ...txt('') }] });
form('files/upload-as-bob', { ...UP, as: 'bob', files: [{ field: 'files', filename: 'invoice-1.txt', ...txt('bob invoice {{uid}}\n') }] });

// bulk delete
// ann tries to delete bob's transaction (it is still there at the end, so a port that deletes it shows in the rows)
act('transactions/bulk-delete-other-user', { action: 'bulkDeleteTransactionsAction', page: '/transactions', method: 'POST', route: '/api/transactions/bulk-delete', args: [['{{tx_bob}}']], json: { ids: ['{{tx_bob}}'] } });
act('transactions/bulk-delete', { action: 'bulkDeleteTransactionsAction', page: '/transactions', method: 'POST', route: '/api/transactions/bulk-delete', args: [['{{tx_taxi}}', '00000000-0000-4000-8000-000000000009']], json: { ids: ['{{tx_taxi}}', '00000000-0000-4000-8000-000000000009'] } });
act('transactions/delete', { action: 'deleteTransactionAction', page: '/unsorted', method: 'DELETE', route: '/api/transactions/{{tx_lunch}}', args: [null, '{{tx_lunch}}'] });

// export (a GET route of the original)
get('export/csv', '/export/transactions?fields=name,merchant,total,currencyCode,issuedAt,categoryCode,projectCode,note&ordering=name', cookie('ann'));
get('export/csv-search', '/export/transactions?fields=name,total&search=Lunch', cookie('ann'));
get('export/csv-unknown-field', '/export/transactions?fields=name,nope', cookie('ann'));
get('export/csv-bob', '/export/transactions?fields=name,total', cookie('bob'));

// sign out, then the token alone is no longer a session
add({ id: 'auth/sign-out-ann', method: 'POST', path: '/api/auth/sign-out', headers: { ...ORIGIN, ...cookie('ann') }, json: {} });
act('after-sign-out/add-project', { ...P_ADD, hdr: tokenOnly('ann'), args: [{ name: 'Late', color: '#111111' }], json: { name: 'Late', color: '#111111' } });
get('after-sign-out/export', '/export/transactions?fields=name,total', tokenOnly('ann'));

// ---------------------------------------------------------------- database mapping (the same SQL on both sides: the schema is the original's)
const UUID = "'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'";
const tables = {
  users: 'select email, name, avatar, business_name, business_address, business_bank_details, business_logo, storage_used from users',
  sessions: 'select u.email, count(*) as sessions from sessions s join users u on u.id = s.user_id group by u.email',
  settings: 'select u.email as owner, s.code, s.value from settings s join users u on u.id = s.user_id',
  categories: 'select u.email as owner, c.code, c.name, c.color, c.llm_prompt from categories c join users u on u.id = c.user_id',
  projects: 'select u.email as owner, p.code, p.name, p.color, p.llm_prompt from projects p join users u on u.id = p.user_id',
  currencies: 'select u.email as owner, c.code, c.name from currencies c join users u on u.id = c.user_id',
  fields:
    'select u.email as owner, f.code, f.name, f.type, f.llm_prompt, f.is_visible_in_list, f.is_visible_in_analysis, f.is_required, f.is_extra, f.options::text as options from fields f join users u on u.id = f.user_id',
  files:
    `select u.email as owner, f.filename, f.mimetype, f.is_reviewed, f.is_splitted, regexp_replace(f.path, ${UUID}, '<uuid>', 'g') as path, f.metadata->>'size' as size from files f join users u on u.id = f.user_id`,
  transactions:
    "select u.email as owner, t.name, t.description, t.merchant, t.total, t.currency_code, t.converted_total, t.converted_currency_code, t.type, t.items::text as items, t.note, " +
    "(select string_agg(f.filename, ',' order by f.filename) from files f where t.files @> to_jsonb(f.id::text)) as file_names, t.extra::text as extra, t.category_code, t.project_code, " +
    "to_char(t.issued_at, 'YYYY-MM-DD\"T\"HH24:MI:SS') as issued_at, t.text from transactions t join users u on u.id = t.user_id",
  uploaded_files: "select 'rwa:uploads'",
};
const side = (db) => ({ connection: { kind: 'command', command: `\${PAIR_DIR}/rig/sqlq.sh ${db}` }, tables });
const cfg = {
  title: 'TaxHacker: Next.js server actions to Hono',
  outDir: 'results',
  old: {
    name: 'nextjs', baseUrl: 'http://127.0.0.1:${RWA_RIG_PORT_OLD:-18195}', reset: '${PAIR_DIR}/rig/rig.sh reset old >/dev/null',
    ready: { path: '/api/auth/ok', timeoutMs: 120000 },
  },
  new: {
    name: 'hono', baseUrl: 'http://127.0.0.1:${RWA_RIG_PORT_NEW:-18196}', reset: '${PAIR_DIR}/rig/rig.sh reset new >/dev/null',
    ready: { path: '/api/auth/ok', timeoutMs: 120000 },
  },
  corpus: [{ kind: 'requests', requests: reqs }],
  // Generated probes and the access matrix are off: the e-mail code routes allow three requests a minute per side, and
  // the requests with a per-side form (every action) are not probed anyway. The corpus has its own anonymous, garbage
  // cookie, other-user and validation cases for every action.
  probes: { enabled: false },
  matrix: { enabled: false },
  noiseRuns: 1,
  timeoutMs: 30000,
  determinism: { runId: 'r1' },
  chain: { varsFile: '${RIG_DIR}/vars.json' },
  normalise: {
    headers: ['content-type', 'location', 'x-action-redirect', 'content-disposition'],
    ...({ cookies: true }),
    body: { ids: true, timestamps: true, tokens: true, uuids: true, captured: true, flight: true },
  },
  db: {
    logical: {
      users: { key: ['email'] },
      sessions: { key: ['email'] },
      settings: { key: ['owner', 'code'] },
      categories: { key: ['owner', 'code'] },
      projects: { key: ['owner', 'code'] },
      currencies: { key: ['owner', 'code'] },
      fields: { key: ['owner', 'code'] },
      files: { key: ['owner', 'filename', 'path'] },
      transactions: { key: ['owner', 'name'] },
      uploaded_files: { key: ['path', 'sha256'] },
    },
    old: side('old_db'),
    new: side('new_db'),
  },
  waivers: [
    {
      id: 'action-content-type',
      area: 'response',
      category: 'content-type',
      match: 'text/x-component',
      reason:
        'The original answers a server action as a React Flight stream (text/x-component). The port answers the same action as a plain JSON route (application/json) with the action result as the body; the body is compared after decoding the Flight stream, so only the wire label differs.',
    },
  ],
};
const text = `${JSON.stringify(cfg, null, 2)}\n`;
if (process.argv.includes('--check')) {
  if (!fs.existsSync(OUT) || fs.readFileSync(OUT, 'utf8') !== text) {
    console.error('nextjs-actions-vs-hono.api.json is not what rig/make-config.mjs writes; run it again');
    process.exit(1);
  }
  console.log(`ok: ${reqs.length} requests`);
} else {
  fs.writeFileSync(OUT, text);
  console.log(`wrote ${path.relative(process.cwd(), OUT)}: ${reqs.length} requests`);
}
