import bcrypt from 'bcrypt';
import ExcelJS from 'exceljs';
import { z } from 'zod';
import { env } from '../config/env.js';
import { Role } from '../models/Role.js';
import { User } from '../models/User.js';
import { AppError, generateRandomToken } from '../utils/helpers.js';
import { generateUniqueUserId } from './userService.js';
import { recordAuditEvent } from './auditService.js';

const rowSchema = z.object({
  firstName: z.string().trim().min(1, 'First name required').max(60),
  lastName: z.string().trim().min(1, 'Last name required').max(60),
  email: z.string().trim().email('Invalid email'),
  username: z
    .string()
    .trim()
    .min(3, 'Username >= 3 chars')
    .max(32)
    .regex(/^[a-zA-Z0-9._-]+$/, 'Invalid username format'),
  department: z.string().trim().max(80).optional().default(''),
  roleName: z.string().trim().optional().default('User'),
});

export async function generateImportTemplate(format: 'csv' | 'xlsx') {
  const headers = ['firstName', 'lastName', 'email', 'username', 'department', 'roleName'];
  const sample = ['Jane', 'Doe', 'jane.doe@example.com', 'jane.doe', 'Engineering', 'User'];

  if (format === 'csv') {
    const csv = `${headers.join(',')}\r\n${sample.join(',')}\r\n`;
    return {
      buffer: Buffer.from(csv, 'utf8'),
      contentType: 'text/csv; charset=utf-8',
      filename: 'usernex-import-template.csv',
    };
  }

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Import Template');
  ws.addRow(headers);
  ws.addRow(sample);
  const ab = await wb.xlsx.writeBuffer();
  return {
    buffer: Buffer.from(ab),
    contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    filename: 'usernex-import-template.xlsx',
  };
}

function parseCsvBuffer(buffer: Buffer): string[][] {
  const text = buffer.toString('utf8').replace(/^\uFEFF/, '');
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  return lines.map((line) => {
    const cells: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        cells.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    cells.push(current.trim());
    return cells;
  });
}

async function parseUploadedSpreadsheet(file: Express.Multer.File): Promise<Record<string, string>[]> {
  const ext = file.originalname.split('.').pop()?.toLowerCase();
  let matrix: string[][] = [];

  if (ext === 'csv') {
    matrix = parseCsvBuffer(file.buffer);
  } else if (ext === 'xlsx') {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(file.buffer as unknown as ArrayBuffer);
    const ws = wb.worksheets[0];
    if (!ws) throw new AppError('Workbook contains no worksheets', 400);
    ws.eachRow((row) => {
      const values = (row.values as unknown[]).slice(1).map((v) => (v == null ? '' : String(v).trim()));
      if (values.some((v) => v.length > 0)) matrix.push(values);
    });
  } else {
    throw new AppError('Unsupported file format. Upload .csv or .xlsx.', 400);
  }

  if (matrix.length < 2) {
    throw new AppError('Spreadsheet must contain a header row and at least one data row', 400);
  }

  const headers = matrix[0].map((h) => h.trim());
  return matrix.slice(1).map((row) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => {
      obj[h] = row[i] || '';
    });
    return obj;
  });
}

export async function validateImportFile(file: Express.Multer.File) {
  const rawRows = await parseUploadedSpreadsheet(file);
  const roles = await Role.find().select('name');
  const roleNames = new Set(roles.map((r) => r.name.toLowerCase()));

  const existingUsers = await User.find().select('email username');
  const existingEmails = new Set(existingUsers.map((u) => u.email.toLowerCase()));
  const existingUsernames = new Set(existingUsers.map((u) => u.username.toLowerCase()));

  const seenEmails = new Set<string>();
  const seenUsernames = new Set<string>();

  let validCount = 0;
  let invalidCount = 0;
  let duplicateCount = 0;

  const validatedRows = rawRows.map((raw, idx) => {
    const rowNumber = idx + 2;
    const errors: string[] = [];
    const parsed = rowSchema.safeParse(raw);

    if (!parsed.success) {
      parsed.error.issues.forEach((iss) => errors.push(iss.message));
    }

    const email = (raw.email || '').trim().toLowerCase();
    const username = (raw.username || '').trim().toLowerCase();
    const roleName = (raw.roleName || 'User').trim();

    if (roleName && !roleNames.has(roleName.toLowerCase())) {
      errors.push(`Unknown role "${roleName}"`);
    }
    if (roleName.toLowerCase() === 'super admin') {
      errors.push('Cannot bulk-import Super Admin role');
    }

    let isDuplicate = false;
    if (email && (existingEmails.has(email) || seenEmails.has(email))) {
      errors.push('Duplicate email address');
      isDuplicate = true;
    }
    if (username && (existingUsernames.has(username) || seenUsernames.has(username))) {
      errors.push('Duplicate username');
      isDuplicate = true;
    }

    if (email) seenEmails.add(email);
    if (username) seenUsernames.add(username);

    let status: 'valid' | 'invalid' | 'duplicate' = 'valid';
    if (isDuplicate) {
      status = 'duplicate';
      duplicateCount += 1;
    } else if (errors.length > 0) {
      status = 'invalid';
      invalidCount += 1;
    } else {
      validCount += 1;
    }

    return {
      rowNumber,
      firstName: raw.firstName || '',
      lastName: raw.lastName || '',
      email: raw.email || '',
      username: raw.username || '',
      department: raw.department || '',
      roleName: roleName || 'User',
      status,
      errors,
    };
  });

  return {
    totalRows: validatedRows.length,
    validCount,
    invalidCount,
    duplicateCount,
    rows: validatedRows,
  };
}

export async function commitImportRows(
  rows: {
    firstName: string;
    lastName: string;
    email: string;
    username: string;
    department?: string;
    roleName?: string;
  }[],
  actorId: string,
) {
  const roles = await Role.find();
  const roleByName = new Map(roles.map((r) => [r.name.toLowerCase(), r]));
  const defaultRole = roleByName.get('user');

  let createdCount = 0;
  let skippedCount = 0;
  const errors: string[] = [];

  for (const row of rows) {
    const email = row.email.trim().toLowerCase();
    const username = row.username.trim().toLowerCase();

    const exists = await User.exists({ $or: [{ email }, { username }] });
    if (exists) {
      skippedCount += 1;
      errors.push(`Skipped duplicate: ${email}`);
      continue;
    }

    const requestedRole = roleByName.get((row.roleName || 'user').toLowerCase()) || defaultRole;
    if (!requestedRole || requestedRole.name === 'Super Admin') {
      skippedCount += 1;
      errors.push(`Invalid or restricted role for ${email}`);
      continue;
    }

    const placeholderHash = await bcrypt.hash(generateRandomToken(24), env.BCRYPT_ROUNDS);
    const userId = await generateUniqueUserId();

    await User.create({
      userId,
      firstName: row.firstName.trim(),
      lastName: row.lastName.trim(),
      email,
      username,
      passwordHash: placeholderHash,
      roleId: requestedRole._id,
      department: row.department || '',
      status: 'Pending',
    });

    createdCount += 1;
  }

  await recordAuditEvent({
    actorId,
    action: 'USERS_IMPORTED',
    targetType: 'User',
    outcome: 'success',
    safeMetadata: { createdCount, skippedCount },
  });

  return { createdCount, skippedCount, errors };
}
