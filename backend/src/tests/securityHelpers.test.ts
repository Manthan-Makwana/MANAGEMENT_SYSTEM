import { describe, expect, it } from 'vitest';
import { sanitizeNoSqlInput } from '../middleware/validate.js';
import {
  escapeRegex,
  parseDurationMs,
  parseUserAgent,
  sanitizeSpreadsheetCell,
  sha256,
} from '../utils/helpers.js';

describe('Security & Utility Helpers', () => {
  it('strips MongoDB operator keys ($) and dotted keys to prevent NoSQL injection', () => {
    const dirty = {
      email: 'admin@example.com',
      $gt: '',
      nested: {
        $ne: null,
        'profile.role': 'Super Admin',
        safeKey: 'value',
      },
      arr: [{ $where: '1==1', ok: 123 }],
    };

    const clean = sanitizeNoSqlInput(dirty) as Record<string, unknown>;
    expect(clean).toEqual({
      email: 'admin@example.com',
      nested: {
        safeKey: 'value',
      },
      arr: [{ ok: 123 }],
    });
  });

  it('neutralizes spreadsheet formula injection prefixes', () => {
    expect(sanitizeSpreadsheetCell('=CMD("calc")')).toBe('\'=CMD("calc")');
    expect(sanitizeSpreadsheetCell('+1+1')).toBe("'+1+1");
    expect(sanitizeSpreadsheetCell('-2+3')).toBe("'-2+3");
    expect(sanitizeSpreadsheetCell('@SUM(A1:A2)')).toBe("'@SUM(A1:A2)");
    expect(sanitizeSpreadsheetCell('normal@email.com')).toBe('normal@email.com');
  });

  it('escapes regex metacharacters safely', () => {
    expect(escapeRegex('a.b+c?*(test)')).toBe('a\\.b\\+c\\?\\*\\(test\\)');
  });

  it('parses token duration expressions accurately', () => {
    expect(parseDurationMs('15m', 1000)).toBe(900_000);
    expect(parseDurationMs('7d', 1000)).toBe(604_800_000);
    expect(parseDurationMs('invalid', 5000)).toBe(5000);
  });

  it('hashes tokens deterministically with SHA-256', () => {
    const h1 = sha256('sample-token');
    const h2 = sha256('sample-token');
    expect(h1).toBe(h2);
    expect(h1).toHaveLength(64);
  });

  it('extracts browser and OS from user agent strings', () => {
    const parsed = parseUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36',
    );
    expect(parsed.browser).toBe('Google Chrome');
    expect(parsed.os).toBe('Windows');
  });
});
