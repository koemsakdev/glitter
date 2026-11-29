import { Injectable, Logger } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { createHash } from 'crypto';
import { promises as fs } from 'fs';
import * as path from 'path';
import { DataSource } from 'typeorm';

export const MEDIA_DIR = path.join(process.cwd(), 'uploads', 'uploads');
const IMAGE_RE = /\.(webp|jpe?g|png|avif)$/i;
/** Log tables mention files but don't "use" them. */
const SKIP_TABLES = /audit|login_attempt|security_alert|ip_block|migration/;

export interface MediaItem {
  url: string;
  name: string;
  size: number;
  /** Content hash — identical files share it (duplicate uploads). */
  hash: string;
  /** Referenced anywhere in the database (banners, settings, orders…). */
  inUse: boolean;
}

/**
 * Knows which uploaded images are used and which are byte-identical copies,
 * so the dashboard can show "In use" / "×N copies" and clean up safely.
 */
@Injectable()
export class MediaUsageService {
  private readonly logger = new Logger(MediaUsageService.name);
  /** name → hash, keyed by size+mtime so unchanged files aren't re-read. */
  private readonly hashCache = new Map<string, { key: string; hash: string }>();

  constructor(@InjectDataSource() private readonly db: DataSource) {}

  /** Every file name under /upload/uploads/ referenced by any table. */
  async referencedNames(): Promise<Set<string>> {
    const used = new Set<string>();
    const tables: { table_name: string }[] = await this.db.query(
      `SELECT table_name FROM information_schema.tables
        WHERE table_schema = 'public' AND table_type = 'BASE TABLE'`,
    );
    for (const { table_name } of tables) {
      if (SKIP_TABLES.test(table_name)) continue;
      // Table names come from the catalog (not user input); quoted anyway.
      const quoted = `"${table_name.replace(/"/g, '""')}"`;
      const rows: { j: string }[] = await this.db.query(
        `SELECT row_to_json(t)::text AS j FROM ${quoted} t
          WHERE row_to_json(t)::text LIKE '%/upload/uploads/%'`,
      );
      for (const { j } of rows) {
        for (const m of j.matchAll(/\/upload\/uploads\/([^"\\?#\s]+)/g)) {
          try {
            used.add(decodeURIComponent(m[1]));
          } catch {
            used.add(m[1]);
          }
        }
      }
    }
    return used;
  }

  /** All uploaded images, newest first, with usage + duplicate info. */
  async list(): Promise<MediaItem[]> {
    let names: string[] = [];
    try {
      names = (await fs.readdir(MEDIA_DIR)).filter((n) => IMAGE_RE.test(n));
    } catch {
      return [];
    }
    const used = await this.referencedNames();
    const items = await Promise.all(
      names.map(async (name) => {
        const full = path.join(MEDIA_DIR, name);
        const stat = await fs.stat(full).catch(() => null);
        if (!stat) return null;
        const key = `${stat.size}:${stat.mtimeMs}`;
        let cached = this.hashCache.get(name);
        if (!cached || cached.key !== key) {
          const buf = await fs.readFile(full);
          cached = { key, hash: createHash('sha1').update(buf).digest('hex') };
          this.hashCache.set(name, cached);
        }
        const item: MediaItem = {
          url: `/upload/uploads/${name}`,
          name,
          size: stat.size,
          hash: cached.hash,
          inUse: used.has(name),
        };
        return { item, mtime: stat.mtimeMs };
      }),
    );
    return items
      .filter((x): x is { item: MediaItem; mtime: number } => x !== null)
      .sort((a, b) => b.mtime - a.mtime)
      .map((x) => x.item);
  }

  /**
   * Delete the given files. Usage is re-checked here: anything in use, or
   * that isn't a plain image file name in the uploads folder, is skipped.
   */
  async remove(
    names: string[],
  ): Promise<{ deleted: string[]; skipped: string[]; freedBytes: number }> {
    const used = await this.referencedNames();
    const deleted: string[] = [];
    const skipped: string[] = [];
    let freedBytes = 0;
    for (const raw of [...new Set(names)]) {
      const name = path.basename(raw);
      if (name !== raw || !IMAGE_RE.test(name) || used.has(name)) {
        skipped.push(raw);
        continue;
      }
      const full = path.join(MEDIA_DIR, name);
      try {
        const stat = await fs.stat(full);
        await fs.unlink(full);
        this.hashCache.delete(name);
        freedBytes += stat.size;
        deleted.push(name);
      } catch {
        skipped.push(raw);
      }
    }
    if (deleted.length) {
      this.logger.log(`Deleted ${deleted.length} unused upload(s)`);
    }
    return { deleted, skipped, freedBytes };
  }
}
