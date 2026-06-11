import fs from 'fs/promises';
import os from 'os';
import path from 'path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { loadCSV, loadDataset, loadJSON } from '@/ingestion/loaders/dataset.loader';

let tmpDir: string;

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ingest-test-'));
});

afterEach(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
});

// ── loadJSON ──────────────────────────────────────────────────────────────────

describe('loadJSON', () => {
  it('reads a JSON array file', async () => {
    const file = path.join(tmpDir, 'data.json');
    const records = [{ name: 'Jalsa', location: 'Banashankari' }];
    await fs.writeFile(file, JSON.stringify(records), 'utf-8');

    const result = await loadJSON(file);
    expect(result.format).toBe('json');
    expect(result.recordCount).toBe(1);
    expect(result.records).toHaveLength(1);
  });

  it('throws when root is not an array', async () => {
    const file = path.join(tmpDir, 'bad.json');
    await fs.writeFile(file, JSON.stringify({ name: 'Jalsa' }), 'utf-8');
    await expect(loadJSON(file)).rejects.toThrow(/array/i);
  });

  it('resolves sourceFile to an absolute path', async () => {
    const file = path.join(tmpDir, 'data.json');
    await fs.writeFile(file, '[]', 'utf-8');
    const result = await loadJSON(file);
    expect(path.isAbsolute(result.sourceFile)).toBe(true);
  });
});

// ── loadCSV ───────────────────────────────────────────────────────────────────

describe('loadCSV', () => {
  it('parses a simple CSV with header row', async () => {
    const file = path.join(tmpDir, 'data.csv');
    const csv = 'name,location,rate\nJalsa,Banashankari,4.1/5\nToit,Indiranagar,4.5/5\n';
    await fs.writeFile(file, csv, 'utf-8');

    const result = await loadCSV(file);
    expect(result.format).toBe('csv');
    expect(result.recordCount).toBe(2);
    const first = result.records[0] as Record<string, string>;
    expect(first['name']).toBe('Jalsa');
  });

  it('returns empty records for header-only CSV', async () => {
    const file = path.join(tmpDir, 'empty.csv');
    await fs.writeFile(file, 'name,location\n', 'utf-8');
    const result = await loadCSV(file);
    expect(result.recordCount).toBe(0);
  });
});

// ── loadDataset ───────────────────────────────────────────────────────────────

describe('loadDataset', () => {
  it('dispatches to loadJSON for .json files', async () => {
    const file = path.join(tmpDir, 'data.json');
    await fs.writeFile(file, '[]', 'utf-8');
    const result = await loadDataset(file);
    expect(result.format).toBe('json');
  });

  it('dispatches to loadCSV for .csv files', async () => {
    const file = path.join(tmpDir, 'data.csv');
    await fs.writeFile(file, 'name,location\nJalsa,BSK\n', 'utf-8');
    const result = await loadDataset(file);
    expect(result.format).toBe('csv');
  });

  it('throws for unsupported extension', async () => {
    const file = path.join(tmpDir, 'data.txt');
    await fs.writeFile(file, 'hello', 'utf-8');
    await expect(loadDataset(file)).rejects.toThrow(/unsupported/i);
  });

  it('uses the fixture sample-dataset.json successfully', async () => {
    const fixture = path.resolve(__dirname, '../../ingestion/fixtures/sample-dataset.json');
    const result = await loadDataset(fixture);
    expect(result.recordCount).toBeGreaterThan(0);
  });
});
