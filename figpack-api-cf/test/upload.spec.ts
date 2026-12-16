import { describe, expect, it } from 'vitest';
import { validateFilePath } from '../src/handlers/uploadHandler';

const valid = (path: string) => validateFilePath(path).valid;

describe('validateFilePath', () => {
	it('keeps accepting existing figpack files', () => {
		for (const path of [
			'index.html',
			'manifest.json',
			'extension_manifest.json',
			'annotations.json',
			'other.html',
			'sub/page.html',
			'extension-foo.js',
			'assets/index-abc123.js',
			'assets/index-abc123.css',
			'assets/neurosift-logo-CLsuwLMO.png',
			'data.zarr/.zattrs',
			'data.zarr/.zgroup',
			'data.zarr/.zmetadata',
			'data.zarr/group/array/.zarray',
			'data.zarr/group/array/0.0.1',
			'data.zarr/_consolidated_3.dat',
		]) {
			expect(valid(path), path).toBe(true);
		}
	});

	it('accepts static web-app assets under assets/, nested folders, and at top level', () => {
		const exts = [
			'png',
			'jpg',
			'jpeg',
			'gif',
			'webp',
			'avif',
			'svg',
			'ico',
			'woff',
			'woff2',
			'ttf',
			'otf',
			'json',
			'txt',
			'csv',
			'wasm',
			'webmanifest',
			'mjs',
			'map',
			'mp3',
			'mp4',
			'webm',
			'ogg',
			'wav',
		];
		for (const ext of exts) {
			for (const path of [`assets/file-abc.${ext}`, `assets/nested/deeper/file.${ext}`, `file.${ext}`, `images/file.${ext}`]) {
				expect(valid(path), path).toBe(true);
			}
		}
		expect(valid('assets/index-abc123.js.map')).toBe(true);
		expect(valid('favicon.ico')).toBe(true);
		expect(valid('robots.txt')).toBe(true);
		expect(valid('site.webmanifest')).toBe(true);
		expect(valid('assets/Logo.PNG')).toBe(true);
	});

	it('rejects unknown file types', () => {
		for (const path of [
			'assets/script.sh',
			'assets/archive.zip',
			'binary.exe',
			'.htaccess',
			'assets/.env',
			'README',
			'assets/noext',
			'data.zarr/notes.json',
			'data.zarr/image.png',
			'data.zarr/_consolidated_x.dat',
		]) {
			expect(valid(path), path).toBe(false);
		}
	});

	it('rejects server-managed files', () => {
		expect(valid('figpack.json')).toBe(false);
	});

	it('rejects unsafe path shapes', () => {
		for (const path of [
			'',
			'/index.html',
			'/assets/a.js',
			'../index.html',
			'assets/../../escape.png',
			'assets/./a.js',
			'./index.html',
			'assets//a.js',
			'assets/',
			'assets\\a.js',
			'..\\a.html',
			'assets/a\u0000.js',
			'assets/a\n.js',
			'data.zarr/../x.html',
		]) {
			expect(valid(path), JSON.stringify(path)).toBe(false);
		}
	});
});
