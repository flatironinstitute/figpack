import { DEFAULT_BUCKET_NAME } from './config';
import { updateFigureJson } from './figureJsonManager';
import { deleteObjectKeys, listAllObjects } from './s3Copy';
import { bucketInfoFromRow } from './s3Utils';
import { Env } from './types';

// Removing a figure's files from its bucket when the figure is deleted.

// A figure's folder is exactly "figures/<channel>/<id>/". Channel and id are plain names
// (no dots or slashes), so the prefix can never reach a parent folder, the whole channel,
// or a sibling figure whose id merely starts with the same characters.
const FIGURE_DIR_PATTERN = /^figures\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+\/$/;

// Object key prefix of a figure's folder, e.g. "figures/default/<id>/". Throws unless the figure
// URL is "<bucketBaseUrl>/figures/<channel>/<id>" (optionally followed by "/index.html").
export function figureDirPrefix(figureUrl: string, bucketBaseUrl: string): string {
	const base = `${bucketBaseUrl}/`;
	if (!bucketBaseUrl || !figureUrl.startsWith(base)) {
		throw new Error(`Figure URL ${figureUrl} is not in bucket ${bucketBaseUrl}`);
	}
	let dir = figureUrl.slice(base.length);
	if (dir.endsWith('/index.html')) dir = dir.slice(0, -'index.html'.length);
	else dir = `${dir}/`;
	if (!FIGURE_DIR_PATTERN.test(dir)) {
		throw new Error(`Refusing to delete files: ${figureUrl} does not name a figure folder (figures/<channel>/<id>/)`);
	}
	return dir;
}

// Throws if any key is not strictly inside the folder (the folder key itself is not allowed either)
export function assertKeysInFolder(keys: string[], prefix: string): void {
	if (!FIGURE_DIR_PATTERN.test(prefix)) throw new Error(`Refusing to delete files: invalid figure folder ${prefix}`);
	for (const key of keys) {
		if (!key.startsWith(prefix) || key.length === prefix.length) {
			throw new Error(`Refusing to delete ${key}: it is outside the figure folder ${prefix}`);
		}
	}
}

export type FigureFilesResult = {
	// False when the bucket has no server-side credentials, so the files were left in place
	filesDeleted: boolean;
	numFilesDeleted: number;
};

export class FigureDeleteError extends Error {
	constructor(
		message: string,
		// 'mark': nothing was changed in the bucket; 'files': figpack.json is marked deleted but some files remain
		public stage: 'mark' | 'files',
	) {
		super(message);
	}
}

// Deletes everything in a figure's folder, but not its database row.
// 1. Marks figpack.json as deleted, so a figure whose files cannot all be removed is still flagged
//    for maintenance/find_deleted_figures.py.
// 2. Lists the folder (all pages), checks every key is inside it, and deletes all files with
//    figpack.json last.
// Safe to retry: a second call deletes whatever is left. On error the caller should keep the row.
export async function deleteFigureFiles(figureUrl: string, bucketName: string | undefined, env: Env): Promise<FigureFilesResult> {
	const bucketRow = await env.figpack_db
		.prepare('SELECT * FROM buckets WHERE name = ?;')
		.bind(bucketName || DEFAULT_BUCKET_NAME)
		.first();
	if (!bucketRow) throw new FigureDeleteError(`Bucket not found: ${bucketName}`, 'mark');

	// Check the folder before touching anything
	let prefix: string;
	try {
		prefix = figureDirPrefix(figureUrl, bucketRow.bucket_base_url as string);
	} catch (error) {
		throw new FigureDeleteError(error instanceof Error ? error.message : String(error), 'mark');
	}

	try {
		await updateFigureJson(figureUrl, env, { deleted: true });
	} catch (error) {
		console.error(`Failed to mark ${figureUrl} as deleted:`, error);
		throw new FigureDeleteError('Failed to mark figure as deleted', 'mark');
	}

	// Buckets with client-managed credentials: the server cannot list or delete their objects
	const bucketInfo = bucketInfoFromRow(bucketRow);
	if (!bucketInfo) return { filesDeleted: false, numFilesDeleted: 0 };

	try {
		const keys = (await listAllObjects(bucketInfo, prefix)).map((o) => o.key);
		assertKeysInFolder(keys, prefix);
		const figpackJsonKey = `${prefix}figpack.json`;
		await deleteObjectKeys(
			bucketInfo,
			keys.filter((k) => k !== figpackJsonKey),
		);
		if (keys.includes(figpackJsonKey)) await deleteObjectKeys(bucketInfo, [figpackJsonKey]);
		return { filesDeleted: true, numFilesDeleted: keys.length };
	} catch (error) {
		console.error(`Failed to delete files of ${figureUrl}:`, error);
		throw new FigureDeleteError('Failed to delete figure files', 'files');
	}
}
