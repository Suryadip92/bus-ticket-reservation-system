#!/usr/bin/env node
/**
 * Executes database/busgo_full_setup.sql against a MySQL 8 server.
 *
 * By default this uses DB_ADMIN_USER / DB_ADMIN_PASSWORD (falling back to
 * DB_USER / DB_PASSWORD) because creating a database and a user requires
 * administrator rights. The script understands the `DELIMITER` directive,
 * quoted strings, identifiers and comments, so triggers, procedures and
 * functions are sent to MySQL as complete statements.
 *
 * Usage:
 *   DB_ADMIN_USER=root DB_ADMIN_PASSWORD=secret node scripts/run-sql.js
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config({ quiet: true });

const here = path.dirname(fileURLToPath(import.meta.url));
const sqlFile = path.resolve(here, '..', 'database', 'busgo_full_setup.sql');

export function splitSqlStatements(sql) {
  const statements = [];
  let delimiter = ';';
  let buffer = '';
  let index = 0;
  let quote = null;
  let lineComment = false;
  let blockComment = false;

  const flush = () => {
    const text = buffer.trim();
    if (text) statements.push(text);
    buffer = '';
  };

  while (index < sql.length) {
    const char = sql[index];
    const next = sql[index + 1];

    if (lineComment) {
      if (char === '\n') lineComment = false;
      index += 1;
      continue;
    }

    if (blockComment) {
      if (char === '*' && next === '/') {
        blockComment = false;
        index += 2;
      } else {
        index += 1;
      }
      continue;
    }

    if (quote) {
      buffer += char;
      if (char === '\\') {
        if (next !== undefined) buffer += next;
        index += 2;
        continue;
      }
      if (char === quote) {
        if (next === quote) {
          buffer += next;
          index += 2;
          continue;
        }
        quote = null;
      }
      index += 1;
      continue;
    }

    // A DELIMITER directive is only recognised at the start of a line.
    if (index === 0 || sql[index - 1] === '\n') {
      const lineEnd = sql.indexOf('\n', index);
      const rawLine = sql.slice(index, lineEnd === -1 ? undefined : lineEnd);
      const match = rawLine.match(/^\s*DELIMITER\s+(\S+)\s*$/i);
      if (match) {
        flush();
        delimiter = match[1];
        index = lineEnd === -1 ? sql.length : lineEnd + 1;
        continue;
      }
    }

    if (char === '-' && next === '-' && (sql[index + 2] === ' ' || sql[index + 2] === '\t' || sql[index + 2] === '\r' || sql[index + 2] === '\n' || sql[index + 2] === undefined)) {
      lineComment = true;
      index += 2;
      continue;
    }
    if (char === '#') {
      lineComment = true;
      index += 1;
      continue;
    }
    if (char === '/' && next === '*') {
      blockComment = true;
      index += 2;
      continue;
    }
    if (char === "'" || char === '"' || char === '`') {
      quote = char;
      buffer += char;
      index += 1;
      continue;
    }

    if (sql.startsWith(delimiter, index)) {
      flush();
      index += delimiter.length;
      continue;
    }

    buffer += char;
    index += 1;
  }

  flush();
  return statements;
}

async function main() {
  const sql = await readFile(sqlFile, 'utf8');
  const statements = splitSqlStatements(sql);

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_ADMIN_USER || process.env.DB_USER || 'root',
    password:
      process.env.DB_ADMIN_PASSWORD ?? process.env.DB_PASSWORD ?? '',
    multipleStatements: false,
    charset: 'utf8mb4',
    allowPublicKeyRetrieval: true,
  });

  console.log(`Executing ${statements.length} statements from ${sqlFile}`);

  try {
    for (let i = 0; i < statements.length; i += 1) {
      const statement = statements[i];
      try {
        await connection.query(statement);
      } catch (error) {
        console.error(`\nStatement ${i + 1} failed:\n${statement.slice(0, 400)}\n`);
        throw error;
      }
      if ((i + 1) % 25 === 0 || i === statements.length - 1) {
        console.log(`  ${i + 1}/${statements.length} statements OK`);
      }
    }
    console.log('Database setup completed.');
  } finally {
    await connection.end();
  }
}

const invokedDirectly =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (invokedDirectly) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
