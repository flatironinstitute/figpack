import { env, fetchMock, SELF } from 'cloudflare:test';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { assertKeysInFolder, figureDirPrefix } from '../src/figureFiles';

const USER_KEY = 'user-key-0123456789';
const ADMIN_KEY = 'admin-key-0123456789';
const BASE = 'https://figures.figpack.org';
const R2 = 'https://acct.r2.cloudflarestorage.com';
const BUCKET = 'figpack-figures';

// A minimal in-memory S3/R2 bucket served through fetchMock.
// objects: keys stored in BUCKET. puts: PUT bodies keyed by "<native bucket>/<key>".
let objects: Set<string>;
let puts: Map<string, string>;
let failPuts: Set<string>; // "<bucket>/<key>" refused on PUT
let failDeletes: Set<string>; // keys DeleteObjects reports as failed
let listPageSize: number;
let rogueListKey: string | undefined; // extra key the listing returns regardless of prefix
let listCalls: number;
let deleteBatches: string[][];
let deleteRequests: { body: string; md5: unknown }[]; // DeleteObjects bodies and their Content-MD5 headers

const xmlEscape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const xmlUnescape = (s: string) =>
	s
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&quot;/g, '"')
		.replace(/&apos;/g, "'")
		.replace(/&amp;/g, '&');

async function md5Base64(body: string) {
	const d = new Uint8Array(await crypto.subtle.digest('MD5', new TextEncoder().encode(body)));
	return btoa(String.fromCharCode(...d));
}

// fetchMock reply callbacks must be synchronous
function bodyText(body: any): string {
	if (body === undefined || body === null) return '';
	if (typeof body === 'string') return body;
	if (body instanceof Uint8Array || body instanceof ArrayBuffer) return new TextDecoder().decode(body);
	return String(body);
}

function handleS3(opts: any) {
	const [rawPath, query = ''] = (opts.path as string).split('?');
	const params = new URLSearchParams(query);
	const path = decodeURIComponent(rawPath.slice(1));
	const method = opts.method as string;

	if (method === 'PUT') {
		if (failPuts.has(path)) return { statusCode: 403, data: '<Error><Message>Access Denied</Message></Error>' };
		puts.set(path, bodyText(opts.body));
		if (path.startsWith(`${BUCKET}/`)) objects.add(path.slice(BUCKET.length + 1));
		return { statusCode: 200, data: '' };
	}

	if (method === 'GET' && params.get('list-type') === '2' && path === BUCKET) {
		listCalls++;
		const prefix = params.get('prefix') || '';
		const all = [...objects].filter((k) => k.startsWith(prefix)).sort();
		if (rogueListKey) all.push(rogueListKey);
		const start = Number(params.get('continuation-token') || 0);
		const page = all.slice(start, start + listPageSize);
		const truncated = start + listPageSize < all.length;
		const contents = page.map((k) => `<Contents><Key>${xmlEscape(k)}</Key><Size>10</Size></Contents>`).join('');
		const next = truncated ? `<NextContinuationToken>${start + listPageSize}</NextContinuationToken>` : '';
		return { statusCode: 200, data: `<ListBucketResult><IsTruncated>${truncated}</IsTruncated>${contents}${next}</ListBucketResult>` };
	}

	if (method === 'POST' && params.has('delete') && path === BUCKET) {
		const body = bodyText(opts.body);
		const headers = Object.fromEntries(Object.entries(opts.headers || {}).map(([k, v]) => [k.toLowerCase(), v]));
		deleteRequests.push({ body, md5: headers['content-md5'] });
		const keys = [...body.matchAll(/<Key>([\s\S]*?)<\/Key>/g)].map((m) => xmlUnescape(m[1]));
		deleteBatches.push(keys);
		const errors: string[] = [];
		for (const key of keys) {
			if (failDeletes.has(key)) errors.push(`<Error><Key>${xmlEscape(key)}</Key><Code>InternalError</Code><Message>boom</Message></Error>`);
			else objects.delete(key);
		}
		return { statusCode: 200, data: `<DeleteResult>${errors.join('')}</DeleteResult>` };
	}

	return { statusCode: 400, data: '<Error><Message>Unexpected request</Message></Error>' };
}

const figureUrl = (id: string, channel = 'default') => `${BASE}/figures/${channel}/${id}/index.html`;
const figureDir = (id: string, channel = 'default') => `figures/${channel}/${id}/`;
const figpackJsonKey = (id: string) => `${BUCKET}/${figureDir(id)}figpack.json`;

// Puts a typical figure's files (without figpack.json, which the API writes) into the bucket
function addFigureFiles(id: string, extra: string[] = []) {
	for (const f of [
		'index.html',
		'manifest.json',
		'assets/index-abc.js',
		'assets/index-abc.css',
		'data.zarr/.zattrs',
		'data.zarr/x/0.0',
		...extra,
	]) {
		objects.add(figureDir(id) + f);
	}
}

const filesOf = (id: string) => [...objects].filter((k) => k.startsWith(figureDir(id))).sort();

async function insertFigure(id: string, fields: Record<string, any> = {}) {
	const row = {
		figure_url: figureUrl(id),
		bucket: BUCKET,
		status: 'completed',
		owner_email: 'user@example.com',
		upload_started: 1,
		upload_updated: 1,
		expiration: 1,
		figpack_version: '0.4.0',
		...fields,
	};
	const cols = Object.keys(row);
	await env.figpack_db
		.prepare(`INSERT INTO figures (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')});`)
		.bind(...Object.values(row))
		.run();
}

function deleteRequest(body: any, apiKey: string | null = USER_KEY) {
	const headers: Record<string, string> = { 'Content-Type': 'application/json' };
	if (apiKey) headers['x-api-key'] = apiKey;
	return SELF.fetch('https://example.com/figures/delete-bulk', { method: 'POST', headers, body: JSON.stringify(body) });
}

function deleteOneRequest(url: string, apiKey: string = USER_KEY) {
	return SELF.fetch('https://example.com/figures/delete', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey },
		body: JSON.stringify({ figureUrl: url }),
	});
}

async function remainingFigures() {
	const { results } = await env.figpack_db.prepare('SELECT figure_url FROM figures ORDER BY figure_url').all();
	return results.map((r) => r.figure_url);
}

beforeAll(() => {
	fetchMock.activate();
	fetchMock.disableNetConnect();
});

beforeEach(async () => {
	objects = new Set();
	puts = new Map();
	failPuts = new Set();
	failDeletes = new Set();
	listPageSize = 1000;
	rogueListKey = undefined;
	listCalls = 0;
	deleteBatches = [];
	deleteRequests = [];
	fetchMock
		.get(R2)
		.intercept({ path: () => true, method: () => true })
		.reply(handleS3 as any)
		.persist();
	await env.figpack_db
		.prepare('INSERT INTO users (email, name, research_description, api_key, is_admin) VALUES (?, ?, ?, ?, ?), (?, ?, ?, ?, ?);')
		.bind(...['user@example.com', 'User', 'Research', USER_KEY, 0], ...['admin@example.com', 'Admin', 'Research', ADMIN_KEY, 1])
		.run();
	await env.figpack_db
		.prepare(
			`INSERT INTO buckets (name, provider, description, bucket_base_url, aws_access_key_id, aws_secret_access_key, s3_endpoint,
			                     is_public, region, native_bucket_name, owner_email, authorized_users)
			 VALUES ('figpack-figures', 'cloudflare', 'Default', ?1, 'AKID-DEFAULT', 'S', ?2, 1, 'auto', NULL, NULL, '[]'),
			        ('client-managed', 'aws', 'No server credentials', 'https://client.example.com', NULL, NULL, NULL, 0, 'us-east-1', NULL, NULL, '[]');`,
		)
		.bind(BASE, R2)
		.run();
});

describe('figure folder safety checks', () => {
	it('derives the exact figure folder from the figure URL', () => {
		expect(figureDirPrefix(`${BASE}/figures/default/abc123/index.html`, BASE)).toBe('figures/default/abc123/');
		expect(figureDirPrefix(`${BASE}/figures/ephemeral/abc-1/index.html`, BASE)).toBe('figures/ephemeral/abc-1/');
		expect(figureDirPrefix(`${BASE}/figures/default/abc123`, BASE)).toBe('figures/default/abc123/');
	});

	it('refuses URLs that do not name exactly one figure folder in the bucket', () => {
		for (const url of [
			`${BASE}/index.html`,
			`${BASE}/figures/index.html`,
			`${BASE}/figures/default/index.html`,
			`${BASE}/figures/default/`,
			`${BASE}/figures/default/a/b/index.html`,
			`${BASE}/figures/default/../index.html`,
			`${BASE}/figures/default/./index.html`,
			`${BASE}/figures/../default/abc/index.html`,
			`${BASE}/figures/default//index.html`,
			`${BASE}/other/default/abc/index.html`,
			`${BASE}/figures/default/a.b/index.html`,
			`${BASE}/figures/default/abc/data.html`,
			`https://elsewhere.org/figures/default/abc/index.html`,
			`${BASE}figures/default/abc/index.html`,
		]) {
			expect(() => figureDirPrefix(url, BASE), url).toThrow();
		}
		expect(() => figureDirPrefix(`${BASE}/figures/default/abc/index.html`, '')).toThrow();
	});

	it('refuses keys outside the folder', () => {
		const prefix = 'figures/default/abc/';
		expect(() => assertKeysInFolder([`${prefix}index.html`, `${prefix}data.zarr/0.0`], prefix)).not.toThrow();
		expect(() => assertKeysInFolder([`${prefix}index.html`, 'figures/default/abcd/index.html'], prefix)).toThrow();
		expect(() => assertKeysInFolder(['figures/default/abc'], prefix)).toThrow();
		expect(() => assertKeysInFolder([prefix], prefix)).toThrow();
		expect(() => assertKeysInFolder(['figures/default/x/index.html'], 'figures/default/')).toThrow();
		expect(() => assertKeysInFolder(['x'], '')).toThrow();
	});
});

describe('POST /figures/delete', () => {
	it("removes all of the figure's files, figpack.json last, and leaves other figures alone", async () => {
		await insertFigure('abc');
		await insertFigure('abcd');
		await insertFigure('copyofabc', { copied_from_url: figureUrl('abc'), original_url: figureUrl('abc') });
		addFigureFiles('abc');
		addFigureFiles('abcd');
		addFigureFiles('copyofabc');
		objects.add('figures/default/abc.txt');
		objects.add('figures/ephemeral/abc/index.html');

		const resp = await deleteOneRequest(figureUrl('abc'));
		const data = (await resp.json()) as any;
		expect(resp.status).toBe(200);
		expect(data).toMatchObject({ success: true, numFilesDeleted: 7, filesDeleted: true });
		expect(filesOf('abc')).toEqual([]);
		expect(filesOf('abcd')).toHaveLength(6);
		expect(filesOf('copyofabc')).toHaveLength(6);
		expect(objects.has('figures/default/abc.txt')).toBe(true);
		expect(objects.has('figures/ephemeral/abc/index.html')).toBe(true);
		expect(deleteBatches.at(-1)).toEqual([`${figureDir('abc')}figpack.json`]);
		expect(deleteBatches.flat().every((k) => k.startsWith(figureDir('abc')))).toBe(true);
		for (const r of deleteRequests) expect(r.md5).toBe(await md5Base64(r.body));
		expect(await remainingFigures()).toEqual([figureUrl('abcd'), figureUrl('copyofabc')]);

		// Deleting the original did not affect the copy, and deleting the copy does not touch the others
		const data2 = (await (await deleteOneRequest(figureUrl('copyofabc'))).json()) as any;
		expect(data2.numFilesDeleted).toBe(7);
		expect(filesOf('abcd')).toHaveLength(6);
	});

	it('follows listing pages and deletes in batches of at most 1000 keys', async () => {
		await insertFigure('big');
		addFigureFiles(
			'big',
			Array.from({ length: 2494 }, (_, i) => `data.zarr/y/${i}`),
		);
		const data = (await (await deleteOneRequest(figureUrl('big'))).json()) as any;
		expect(data.numFilesDeleted).toBe(2501); // 2500 files plus figpack.json
		expect(listCalls).toBe(3);
		expect(deleteBatches.map((b) => b.length)).toEqual([1000, 1000, 500, 1]);
		expect(filesOf('big')).toEqual([]);
		expect(await remainingFigures()).toEqual([]);
	});

	it('follows small listing pages too', async () => {
		listPageSize = 2;
		await insertFigure('abc');
		addFigureFiles('abc');
		const data = (await (await deleteOneRequest(figureUrl('abc'))).json()) as any;
		expect(data.numFilesDeleted).toBe(7);
		expect(listCalls).toBe(4);
		expect(filesOf('abc')).toEqual([]);
	});

	it('deletes nothing if the listing returns a key outside the figure folder', async () => {
		await insertFigure('abc');
		await insertFigure('other');
		addFigureFiles('abc');
		addFigureFiles('other');
		rogueListKey = 'figures/default/other/index.html';
		const resp = await deleteOneRequest(figureUrl('abc'));
		expect(resp.status).toBe(500);
		expect(deleteBatches).toEqual([]);
		expect(filesOf('other')).toHaveLength(6);
		expect(filesOf('abc')).toHaveLength(7);
		expect(await remainingFigures()).toEqual([figureUrl('abc'), figureUrl('other')]);
	});

	it('keeps the row (and the deleted flag) when some files cannot be deleted, and can be retried', async () => {
		await insertFigure('abc');
		addFigureFiles('abc');
		failDeletes.add(`${figureDir('abc')}data.zarr/x/0.0`);
		const resp = await deleteOneRequest(figureUrl('abc'));
		expect(resp.status).toBe(500);
		expect(((await resp.json()) as any).success).toBe(false);
		expect(await remainingFigures()).toEqual([figureUrl('abc')]);
		// figpack.json was marked deleted and not removed, so the maintenance script can still find it
		expect(objects.has(`${figureDir('abc')}figpack.json`)).toBe(true);
		expect(JSON.parse(puts.get(figpackJsonKey('abc'))!).deleted).toBe(true);

		failDeletes.clear();
		const data = (await (await deleteOneRequest(figureUrl('abc'))).json()) as any;
		expect(data).toMatchObject({ success: true, numFilesDeleted: 2 });
		expect(filesOf('abc')).toEqual([]);
		expect(await remainingFigures()).toEqual([]);
	});

	it('deletes only the row for buckets without server credentials, and says the files were kept', async () => {
		await env.figpack_db
			.prepare(
				`INSERT INTO figures (figure_url, bucket, status, owner_email, upload_started, upload_updated, expiration, figpack_version)
				 VALUES ('https://client.example.com/figures/default/abc/index.html', 'client-managed', 'completed', 'user@example.com', 1, 1, 1, '0.4.0')`,
			)
			.run();
		const data = (await (await deleteOneRequest('https://client.example.com/figures/default/abc/index.html')).json()) as any;
		expect(data).toMatchObject({ success: true, filesDeleted: false, numFilesDeleted: 0 });
		expect(listCalls).toBe(0);
		expect(await remainingFigures()).toEqual([]);
	});
});

describe('POST /figures/delete-bulk', () => {
	it('requires a valid API key and a non-empty list of at most 100 figure URLs', async () => {
		expect((await deleteRequest({ figureUrls: [figureUrl('a')] }, null)).status).toBe(400);
		expect((await deleteRequest({ figureUrls: [figureUrl('a')] }, 'wrong-key')).status).toBe(401);
		expect((await deleteRequest({})).status).toBe(400);
		expect((await deleteRequest({ figureUrls: [] })).status).toBe(400);
		expect((await deleteRequest({ figureUrls: [figureUrl('a'), 3] })).status).toBe(400);
		const tooMany = Array.from({ length: 101 }, (_, i) => figureUrl(`f${i}`));
		expect((await deleteRequest({ figureUrls: tooMany })).status).toBe(400);
	});

	it("deletes the user's own figures and their files, and reports the ones it skipped", async () => {
		await insertFigure('mine1');
		await insertFigure('mine2', { expiration: 0 });
		await insertFigure('theirs', { owner_email: 'other@example.com' });
		await insertFigure('pinned', { pinned: 1 });
		for (const id of ['mine1', 'mine2', 'theirs', 'pinned']) addFigureFiles(id);
		const resp = await deleteRequest({
			figureUrls: [
				figureUrl('mine1'),
				figureUrl('mine2'),
				figureUrl('mine1'),
				figureUrl('theirs'),
				figureUrl('pinned'),
				figureUrl('missing'),
			],
		});
		const data = (await resp.json()) as any;
		expect(resp.status).toBe(200);
		expect(data.deletedCount).toBe(2);
		expect(data.numFilesDeleted).toBe(14);
		expect(data.filesNotRemoved).toEqual([]);
		expect(Object.fromEntries(data.failed.map((f: any) => [f.figureUrl, f.message]))).toEqual({
			[figureUrl('theirs')]: 'You are not the owner of this figure',
			[figureUrl('pinned')]: 'Pinned figures must be unpinned before deleting',
			[figureUrl('missing')]: 'Figure not found',
		});
		expect(await remainingFigures()).toEqual([figureUrl('pinned'), figureUrl('theirs')]);
		expect(filesOf('mine1')).toEqual([]);
		expect(filesOf('mine2')).toEqual([]);
		expect(filesOf('theirs')).toHaveLength(6);
		expect(filesOf('pinned')).toHaveLength(6);
		expect(JSON.parse(puts.get(figpackJsonKey('mine1'))!).deleted).toBe(true);
		expect(puts.has(figpackJsonKey('theirs'))).toBe(false);
	});

	it("lets admins delete other users' figures", async () => {
		await insertFigure('theirs', { owner_email: 'other@example.com' });
		addFigureFiles('theirs');
		const data = (await (await deleteRequest({ figureUrls: [figureUrl('theirs')] }, ADMIN_KEY)).json()) as any;
		expect(data.deletedCount).toBe(1);
		expect(filesOf('theirs')).toEqual([]);
		expect(await remainingFigures()).toEqual([]);
	});

	it('keeps the database row of a figure whose figpack.json could not be written', async () => {
		await insertFigure('ok');
		await insertFigure('bad');
		addFigureFiles('bad');
		failPuts.add(figpackJsonKey('bad'));
		const data = (await (await deleteRequest({ figureUrls: [figureUrl('ok'), figureUrl('bad')] })).json()) as any;
		expect(data.deletedCount).toBe(1);
		expect(data.failed).toEqual([{ figureUrl: figureUrl('bad'), message: 'Failed to mark figure as deleted' }]);
		expect(await remainingFigures()).toEqual([figureUrl('bad')]);
		expect(filesOf('bad')).toHaveLength(6);
	});

	it('keeps the database row of a figure whose files could not all be deleted', async () => {
		await insertFigure('ok');
		await insertFigure('bad');
		addFigureFiles('ok');
		addFigureFiles('bad');
		failDeletes.add(`${figureDir('bad')}index.html`);
		const data = (await (await deleteRequest({ figureUrls: [figureUrl('ok'), figureUrl('bad')] })).json()) as any;
		expect(data.deletedCount).toBe(1);
		expect(data.failed).toEqual([{ figureUrl: figureUrl('bad'), message: 'Failed to delete figure files' }]);
		expect(await remainingFigures()).toEqual([figureUrl('bad')]);
		expect(filesOf('ok')).toEqual([]);
	});
});
