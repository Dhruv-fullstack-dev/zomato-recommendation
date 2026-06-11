/**
 * DatasetLoader — reads raw records from CSV or JSON files.
 *
 * Exported functions:
 *   loadCSV(filePath)    — parses a CSV with csv-parse; yields raw objects
 *   loadJSON(filePath)   — parses a JSON array of objects
 *   loadDataset(filePath)— dispatch based on file extension
 */

import fs from 'fs/promises';
import path from 'path';

import { parse as csvParse } from 'csv-parse';

export interface LoadResult {
  records: unknown[];
  sourceFile: string;
  format: 'csv' | 'json';
  recordCount: number;
}

/**
 * Reads and parses a CSV file.
 * Returns an array of plain objects (one per row) with string values.
 * The header row is used as key names.
 */
export async function loadCSV(filePath: string): Promise<LoadResult> {
  const content = await fs.readFile(filePath, 'utf-8');

  const records = await new Promise<unknown[]>((resolve, reject) => {
    csvParse(
      content,
      {
        columns: true, // first row as keys
        skip_empty_lines: true,
        trim: false, // cleaners handle trimming
        relax_quotes: true, // lenient on malformed quoting
        relax_column_count: true, // allow ragged rows
        bom: true, // strip UTF-8 BOM if present
      },
      (err, output: unknown[]) => {
        if (err) reject(err);
        else resolve(output);
      },
    );
  });

  return {
    records,
    sourceFile: path.resolve(filePath),
    format: 'csv',
    recordCount: records.length,
  };
}

/**
 * Reads and parses a JSON file that must contain an array at the top level.
 */
export async function loadJSON(filePath: string): Promise<LoadResult> {
  const content = await fs.readFile(filePath, 'utf-8');
  const parsed: unknown = JSON.parse(content);

  if (!Array.isArray(parsed)) {
    throw new Error(`JSON file must contain an array at the root level. Got: ${typeof parsed}`);
  }

  return {
    records: parsed,
    sourceFile: path.resolve(filePath),
    format: 'json',
    recordCount: parsed.length,
  };
}

/**
 * Dispatches to loadCSV or loadJSON based on file extension.
 * Throws for unsupported extensions.
 */
export async function loadDataset(filePath: string): Promise<LoadResult> {
  const ext = path.extname(filePath).toLowerCase();

  switch (ext) {
    case '.csv':
      return loadCSV(filePath);
    case '.json':
      return loadJSON(filePath);
    default:
      throw new Error(`Unsupported file extension "${ext}". Expected .csv or .json.`);
  }
}
