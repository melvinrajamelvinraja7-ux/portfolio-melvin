import 'dotenv/config';
import { createHmac, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import nodemailer from 'nodemailer';
import { connectDatabase, disconnectDatabase, getDatabaseStatus } from './db.js';
import { AdminAuth } from './models/AdminAuth.js';
import { ContactMessage } from './models/ContactMessage.js';
import { PortfolioContent } from './models/PortfolioContent.js';

const scryptAsync = promisify(scrypt);
const app = express();
const port = Number(process.env.PORT || process.env.API_PORT) || 3001;
const host = process.env.API_HOST || (process.env.PORT ? '0.0.0.0' : '127.0.0.1');
const emailPattern = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/u;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;
const usernamePattern = /^[A-Za-z0-9._@-]{3,50}$/u;
const controlCharPattern = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/gu;
const safeImageDataUrlPattern = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/u;
const PORTFOLIO_SECTIONS = ['profile', 'about', 'skills', 'projects', 'settings'];

const serverDirectory = dirname(fileURLToPath(import.meta.url));
const distDirectory = join(serverDirectory, '..', 'dist');
const legacyMessagesFile = process.env.CONTACT_MESSAGES_FILE
  ? join(process.cwd(), process.env.CONTACT_MESSAGES_FILE)
  : join(serverDirectory, 'data', 'contact-messages.json');
const legacyAuthFile = process.env.ADMIN_AUTH_FILE
  ? join(process.cwd(), process.env.ADMIN_AUTH_FILE)
  : join(serverDirectory, 'data', 'admin-auth.json');

const envSessionSecret = process.env.ADMIN_SESSION_SECRET?.trim() || '';
const envAdminUsername = process.env.ADMIN_USERNAME?.trim() || '';
const envAdminPassword = process.env.ADMIN_PASSWORD || '';
const sessionDurationSeconds = 12 * 60 * 60;
const SCRYPT_KEY_LENGTH = 64;
const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1 };

// Map<tokenSignature, expiryUnixSeconds> so expired entries are pruned and memory stays bounded.
const revokedTokenSignatures = new Map();

function pruneRevokedTokens() {
  const now = Math.floor(Date.now() / 1000);
  for (const [signature, exp] of revokedTokenSignatures.entries()) {
    if (exp <= now) revokedTokenSignatures.delete(signature);
  }
}

async function hashPassword(password, saltHex = randomBytes(16).toString('hex')) {
  const derived = await scryptAsync(password, Buffer.from(saltHex, 'hex'), SCRYPT_KEY_LENGTH, SCRYPT_OPTIONS);
  return { salt: saltHex, hash: Buffer.from(derived).toString('hex') };
}

async function verifyPassword(password, saltHex, expectedHashHex) {
  if (typeof password !== 'string' || !saltHex || !expectedHashHex) return false;
  try {
    const derived = await scryptAsync(password, Buffer.from(saltHex, 'hex'), SCRYPT_KEY_LENGTH, SCRYPT_OPTIONS);
    const expected = Buffer.from(expectedHashHex, 'hex');
    const actual = Buffer.from(derived);
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

function safeEqualText(a, b) {
  const left = Buffer.from(String(a), 'utf8');
  const right = Buffer.from(String(b), 'utf8');
  if (left.length !== right.length) {
    const dummy = Buffer.alloc(right.length);
    timingSafeEqual(dummy, right);
    return false;
  }
  return timingSafeEqual(left, right);
}

const escapeHtml = (value) => value.replace(/[&<>"']/gu, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[character]));
const asString = (value) => typeof value === 'string' ? value.replace(controlCharPattern, '').trim() : '';

function isSafeOptionalUrl(value) {
  if (!value) return true;
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isSafeOptionalImage(value) {
  if (!value) return true;
  if (typeof value !== 'string') return false;
  if (value.length > 2_000_000) return false;
  if (safeImageDataUrlPattern.test(value)) return true;
  if (value.startsWith('/') && !value.startsWith('//')) return true;
  return isSafeOptionalUrl(value);
}

function getEffectiveSecret(auth) {
  return envSessionSecret.length >= 32 ? envSessionSecret : auth.sessionSecret;
}

async function seedLegacyDataIfNeeded() {
  // 1. Seed AdminAuth from legacy local file if present, otherwise from .env.
  const existingAuth = await AdminAuth.findOne({ key: 'primary' }).lean();
  if (!existingAuth) {
    let seeded = null;
    try {
      const raw = await readFile(legacyAuthFile, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed?.username && parsed?.passwordSalt && parsed?.passwordHash && parsed?.sessionSecret) {
        seeded = {
          key: 'primary',
          username: String(parsed.username),
          passwordSalt: String(parsed.passwordSalt),
          passwordHash: String(parsed.passwordHash),
          sessionSecret: String(parsed.sessionSecret),
          tokenVersion: Number.isInteger(parsed.tokenVersion) ? parsed.tokenVersion : 1,
          updatedAt: parsed.updatedAt ? new Date(parsed.updatedAt) : new Date(),
        };
      }
    } catch (error) {
      if (error.code !== 'ENOENT') console.warn('Could not read legacy admin-auth.json:', error.message);
    }

    if (!seeded && envAdminUsername && envAdminPassword) {
      const { salt, hash } = await hashPassword(envAdminPassword);
      seeded = {
        key: 'primary',
        username: envAdminUsername,
        passwordSalt: salt,
        passwordHash: hash,
        sessionSecret: envSessionSecret || randomBytes(32).toString('hex'),
        tokenVersion: 1,
        updatedAt: new Date(),
      };
    }

    if (seeded) {
      await AdminAuth.create(seeded);
      console.log('Seeded AdminAuth document in MongoDB Atlas');
    }
  }

  // 2. Import legacy contact-messages.json once if the collection is empty.
  const messageCount = await ContactMessage.countDocuments();
  if (messageCount === 0) {
    try {
      const raw = await readFile(legacyMessagesFile, 'utf8');
      const messages = JSON.parse(raw);
      if (Array.isArray(messages) && messages.length > 0) {
        const docs = messages
          .filter((item) => item && typeof item.id === 'string' && item.email && item.message)
          .map((item) => ({
            id: uuidPattern.test(item.id) ? item.id : randomUUID(),
            name: asString(item.name).slice(0, 100) || 'Unknown',
            email: asString(item.email).slice(0, 254),
            subject: asString(item.subject).slice(0, 200) || 'Message',
            message: typeof item.message === 'string' ? item.message.replace(controlCharPattern, '').slice(0, 10000) : '',
            read: Boolean(item.read),
            readAt: item.readAt ? new Date(item.readAt) : null,
            createdAt: item.createdAt ? new Date(item.createdAt) : new Date(),
          }));
        if (docs.length > 0) {
          await ContactMessage.insertMany(docs, { ordered: false });
          console.log(`Imported ${docs.length} existing contact message(s) into MongoDB Atlas`);
        }
      }
    } catch (error) {
      if (error.code !== 'ENOENT') console.warn('Could not import legacy contact-messages.json:', error.message);
    }
  }
}

async function loadAuthState() {
  return AdminAuth.findOne({ key: 'primary' }).lean();
}

function createAdminToken(auth) {
  const payload = Buffer.from(JSON.stringify({
    sub: auth.username,
    ver: auth.tokenVersion,
    exp: Math.floor(Date.now() / 1000) + sessionDurationSeconds,
    jti: randomBytes(8).toString('hex'),
  })).toString('base64url');
  const signature = createHmac('sha256', getEffectiveSecret(auth)).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

function verifyAdminToken(token, auth) {
  if (typeof token !== 'string' || !auth) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, signature] = parts;
  pruneRevokedTokens();
  if (revokedTokenSignatures.has(signature)) return null;
  const expected = createHmac('sha256', getEffectiveSecret(auth)).update(payload).digest();
  let provided;
  try { provided = Buffer.from(signature, 'base64url'); } catch { return null; }
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) return null;
  try {
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    const valid = claims.sub === auth.username
      && claims.ver === auth.tokenVersion
      && Number.isFinite(claims.exp)
      && claims.exp > Math.floor(Date.now() / 1000);
    return valid ? { claims, signature } : null;
  } catch { return null; }
}

async function requireAdmin(request, response, next) {
  try {
    const auth = await loadAuthState();
    if (!auth) return response.status(503).json({ error: 'Admin authentication is not configured on the server.' });
    const authorization = request.get('authorization') || '';
    const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
    const verified = verifyAdminToken(token, auth);
    if (!verified) return response.status(401).json({ error: 'Your admin session is invalid or expired. Sign in again.' });
    request.adminToken = token;
    request.adminClaims = verified.claims;
    request.adminTokenSignature = verified.signature;
    request.adminAuth = auth;
    next();
  } catch (error) {
    next(error);
  }
}

function sanitizePortfolioSection(section, value) {
  if (section === 'profile') {
    if (!value || typeof value !== 'object') return { error: 'Invalid profile data.' };
    const name = asString(value.name).slice(0, 120);
    const title = asString(value.title).slice(0, 200);
    const email = asString(value.email).slice(0, 254);
    const introduction = typeof value.introduction === 'string' ? value.introduction.replace(controlCharPattern, '').slice(0, 2000) : '';
    if (!name || !title || !email || !emailPattern.test(email)) {
      return { error: 'Valid name, title, and email are required.' };
    }
    const socials = {
      github: asString(value.socials?.github).slice(0, 500),
      linkedin: asString(value.socials?.linkedin).slice(0, 500),
      instagram: asString(value.socials?.instagram).slice(0, 500),
    };
    if (!['github', 'linkedin', 'instagram'].every((key) => isSafeOptionalUrl(socials[key]))) {
      return { error: 'Social links must use http:// or https:// URLs.' };
    }
    const image = typeof value.image === 'string' ? value.image.trim() : '';
    if (!isSafeOptionalImage(image)) {
      return { error: 'Profile image must be a valid JPG, PNG, WebP, or safe URL (under 2 MB).' };
    }
    const statements = Array.isArray(value.statements)
      ? value.statements.map((item) => asString(item).slice(0, 300)).filter(Boolean).slice(0, 20)
      : [];
    return { data: { name, title, introduction, email, image, socials, statements } };
  }

  if (section === 'about') {
    if (!value || typeof value !== 'object') return { error: 'Invalid about data.' };
    const contentBlocks = Array.isArray(value.contentBlocks)
      ? value.contentBlocks
        .map((block) => ({
          title: asString(block?.title).slice(0, 150),
          text: typeof block?.text === 'string' ? block.text.replace(controlCharPattern, '').trim().slice(0, 3000) : '',
        }))
        .filter((block) => block.title || block.text)
        .slice(0, 20)
      : [];
    return {
      data: {
        description: typeof value.description === 'string' ? value.description.replace(controlCharPattern, '').slice(0, 4000) : '',
        background: typeof value.background === 'string' ? value.background.replace(controlCharPattern, '').slice(0, 4000) : '',
        education: typeof value.education === 'string' ? value.education.replace(controlCharPattern, '').slice(0, 500) : '',
        interests: Array.isArray(value.interests)
          ? value.interests.map((item) => asString(item).slice(0, 80)).filter(Boolean).slice(0, 30)
          : [],
        contentBlocks,
      },
    };
  }

  if (section === 'skills') {
    if (!Array.isArray(value)) return { error: 'Invalid skills list.' };
    const skills = value.slice(0, 100).map((skill, index) => ({
      id: asString(skill?.id).slice(0, 80) || randomUUID(),
      name: asString(skill?.name).slice(0, 80),
      category: asString(skill?.category).slice(0, 60) || 'General',
      order: Number.isFinite(Number(skill?.order)) ? Number(skill.order) : index + 1,
    })).filter((skill) => skill.name);
    return { data: skills };
  }

  if (section === 'projects') {
    if (!Array.isArray(value)) return { error: 'Invalid projects list.' };
    const projects = [];
    for (const project of value.slice(0, 100)) {
      const title = asString(project?.title).slice(0, 120);
      const description = typeof project?.description === 'string'
        ? project.description.replace(controlCharPattern, '').trim().slice(0, 2000)
        : '';
      if (!title || !description) return { error: 'Every project requires a title and description.' };
      const github = asString(project?.github).slice(0, 500);
      const demo = asString(project?.demo).slice(0, 500);
      if (!isSafeOptionalUrl(github) || !isSafeOptionalUrl(demo)) {
        return { error: 'Project links must use http:// or https:// URLs.' };
      }
      const image = typeof project?.image === 'string' ? project.image.trim() : '';
      if (!isSafeOptionalImage(image)) {
        return { error: 'Project image must be a valid JPG, PNG, WebP, or safe URL (under 2 MB).' };
      }
      projects.push({
        id: asString(project?.id).slice(0, 80) || randomUUID(),
        title,
        description,
        category: asString(project?.category).slice(0, 60) || 'Web',
        technologies: Array.isArray(project?.technologies)
          ? project.technologies.map((tech) => asString(tech).slice(0, 40)).filter(Boolean).slice(0, 20)
          : [],
        image,
        github,
        demo,
        featured: Boolean(project?.featured),
        published: Boolean(project?.published),
      });
    }
    return { data: projects };
  }

  if (section === 'settings') {
    const theme = value?.theme === 'light' ? 'light' : 'dark';
    return { data: { theme } };
  }

  return { error: 'Unsupported portfolio section.' };
}

async function sendOptionalEmail(message) {
  const recipient = process.env.CONTACT_TO_EMAIL?.trim();
  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPassword = process.env.SMTP_PASS;
  if (!recipient || !emailPattern.test(recipient) || !smtpHost || !smtpUser || !smtpPassword) return 'not-configured';

  const smtpPort = Number(process.env.SMTP_PORT) || 587;
  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: process.env.SMTP_SECURE === 'true' || smtpPort === 465,
    requireTLS: smtpPort === 587,
    auth: { user: smtpUser, pass: smtpPassword },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
  await transporter.sendMail({
    from: smtpUser,
    to: recipient,
    replyTo: message.email,
    subject: `Portfolio contact: ${message.subject}`,
    text: `From: ${message.name} <${message.email}>\nSubject: ${message.subject}\n\n${message.message}`,
    html: `<p><strong>${escapeHtml(message.name)}</strong> &lt;${escapeHtml(message.email)}&gt;</p><p><strong>${escapeHtml(message.subject)}</strong></p><p>${escapeHtml(message.message).replace(/\r?\n/gu, '<br>')}</p>`,
  });
  return 'sent';
}

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use((_request, response, next) => {
  response.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  });
  next();
});
app.use('/api', (_request, response, next) => {
  response.set({
    'Cache-Control': 'no-store',
    'Pragma': 'no-cache',
    'Referrer-Policy': 'no-referrer',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
  });
  next();
});

const smallJson = express.json({ limit: '20kb', type: 'application/json' });
const portfolioJson = express.json({ limit: '5mb', type: 'application/json' });

const publicContactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many messages have been sent. Please try again later.' },
});
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many sign-in attempts. Please try again later.' },
});
const credentialsLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 6,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many credential update attempts. Please try again later.' },
});

app.get('/api/health', (_request, response) => response.json({
  ok: true,
  db: getDatabaseStatus(),
}));

// Public portfolio read endpoint (all visitors see live MongoDB Atlas edits).
app.get('/api/portfolio', async (_request, response, next) => {
  try {
    const doc = await PortfolioContent.findOne({ key: 'main' }).lean();
    if (!doc) return response.json({ exists: false, data: null });
    return response.json({
      exists: true,
      data: {
        profile: doc.profile ?? null,
        about: doc.about ?? null,
        skills: doc.skills ?? null,
        projects: doc.projects ?? null,
        settings: doc.settings ?? null,
      },
      updatedAt: doc.updatedAt,
    });
  } catch (error) {
    return next(error);
  }
});

// Protected admin portfolio save endpoint (larger 5mb limit scoped ONLY to authenticated admin writes).
app.put('/api/admin/portfolio/:section', requireAdmin, portfolioJson, async (request, response, next) => {
  const { section } = request.params;
  if (!PORTFOLIO_SECTIONS.includes(section)) {
    return response.status(400).json({ error: 'Unsupported portfolio section.' });
  }
  const validated = sanitizePortfolioSection(section, request.body?.value);
  if (validated.error) {
    return response.status(400).json({ error: validated.error });
  }
  try {
    const updated = await PortfolioContent.findOneAndUpdate(
      { key: 'main' },
      { $set: { [section]: validated.data, updatedAt: new Date() } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    ).lean();
    return response.json({
      ok: true,
      section,
      value: updated[section],
      updatedAt: updated.updatedAt,
    });
  } catch (error) {
    return next(error);
  }
});

app.post('/api/admin/login', loginLimiter, smallJson, async (request, response, next) => {
  try {
    const auth = await loadAuthState();
    if (!auth) return response.status(503).json({ error: 'Admin authentication is not configured on the server.' });
    const username = asString(request.body?.username);
    const password = typeof request.body?.password === 'string' ? request.body.password : '';
    const validUsername = safeEqualText(username, auth.username);
    const validPassword = await verifyPassword(password, auth.passwordSalt, auth.passwordHash);
    if (!validUsername || !validPassword) {
      return response.status(401).json({ error: 'Incorrect username or password.' });
    }
    return response.json({
      token: createAdminToken(auth),
      username: auth.username,
      expiresIn: sessionDurationSeconds,
    });
  } catch (error) {
    return next(error);
  }
});

app.get('/api/admin/session', requireAdmin, (request, response) => response.json({
  authenticated: true,
  username: request.adminAuth.username,
  updatedAt: request.adminAuth.updatedAt,
}));

app.post('/api/admin/logout', requireAdmin, (request, response) => {
  pruneRevokedTokens();
  revokedTokenSignatures.set(request.adminTokenSignature, request.adminClaims.exp);
  return response.json({ ok: true });
});

app.put('/api/admin/credentials', credentialsLimiter, requireAdmin, smallJson, async (request, response, next) => {
  try {
    const currentPassword = typeof request.body?.currentPassword === 'string' ? request.body.currentPassword : '';
    const requestedUsername = request.body?.newUsername;
    const requestedPassword = request.body?.newPassword;

    if (!currentPassword) {
      return response.status(400).json({ error: 'Enter your current password to save changes.' });
    }

    const auth = request.adminAuth;
    const passwordOk = await verifyPassword(currentPassword, auth.passwordSalt, auth.passwordHash);
    if (!passwordOk) {
      return response.status(401).json({ error: 'Current password is incorrect.' });
    }

    const nextUsername = requestedUsername !== undefined && String(requestedUsername).trim() !== ''
      ? asString(requestedUsername)
      : auth.username;
    if (!usernamePattern.test(nextUsername)) {
      return response.status(400).json({
        error: 'Username must be 3–50 characters using letters, numbers, dots, underscores, hyphens, or @.',
      });
    }

    const changingPassword = typeof requestedPassword === 'string' && requestedPassword.length > 0;
    const changingUsername = nextUsername !== auth.username;

    if (!changingUsername && !changingPassword) {
      return response.status(400).json({ error: 'Enter a new username or a new password to update.' });
    }

    if (changingPassword) {
      if (requestedPassword.length < 8 || requestedPassword.length > 128) {
        return response.status(400).json({ error: 'New password must be between 8 and 128 characters.' });
      }
      if (!/[A-Za-z]/u.test(requestedPassword) || !/[0-9]/u.test(requestedPassword)) {
        return response.status(400).json({ error: 'New password must include at least one letter and one number.' });
      }
      if (requestedPassword === currentPassword) {
        return response.status(400).json({ error: 'New password must be different from your current password.' });
      }
    }

    const passwordData = changingPassword
      ? await hashPassword(requestedPassword)
      : { salt: auth.passwordSalt, hash: auth.passwordHash };

    const updatedAuth = await AdminAuth.findOneAndUpdate(
      { key: 'primary' },
      {
        $set: {
          username: nextUsername,
          passwordSalt: passwordData.salt,
          passwordHash: passwordData.hash,
          updatedAt: new Date(),
        },
        $inc: { tokenVersion: 1 },
      },
      { new: true },
    ).lean();

    return response.json({
      ok: true,
      username: updatedAuth.username,
      token: createAdminToken(updatedAuth),
      expiresIn: sessionDurationSeconds,
      updatedAt: updatedAuth.updatedAt,
      message: 'Admin credentials updated. Other active sessions have been signed out.',
    });
  } catch (error) {
    return next(error);
  }
});

app.post('/api/contact', publicContactLimiter, smallJson, async (request, response) => {
  const name = asString(request.body?.name);
  const email = asString(request.body?.email);
  const subject = asString(request.body?.subject);
  const message = typeof request.body?.message === 'string'
    ? request.body.message.replace(controlCharPattern, '').trim()
    : '';

  if (!name || name.length > 100) return response.status(400).json({ error: 'Name is required and must be 100 characters or fewer.' });
  if (!email || email.length > 254 || !emailPattern.test(email)) {
    return response.status(400).json({ error: 'Enter a valid email address.' });
  }
  if (!subject || subject.length > 200) return response.status(400).json({ error: 'Subject is required and must be 200 characters or fewer.' });
  if (!message || message.length < 3 || message.length > 10000) {
    return response.status(400).json({ error: 'Message must be between 3 and 10,000 characters.' });
  }

  try {
    const storedMessage = await ContactMessage.create({
      id: randomUUID(),
      name,
      email,
      subject,
      message,
      createdAt: new Date(),
      read: false,
      readAt: null,
    });

    let emailNotification = 'not-configured';
    try { emailNotification = await sendOptionalEmail(storedMessage); }
    catch { emailNotification = 'failed'; }
    return response.status(201).json({ ok: true, message: 'Your message has been received.', emailNotification });
  } catch (error) {
    console.error('Unable to persist portfolio contact message:', error.message);
    return response.status(500).json({ error: 'Your message could not be saved. Please try again later.' });
  }
});

app.get('/api/admin/contact', requireAdmin, async (_request, response, next) => {
  try {
    const messages = await ContactMessage.find({}, { _id: 0 }).sort({ createdAt: -1 }).lean();
    return response.json({ messages });
  } catch (error) { return next(error); }
});

app.get('/api/admin/contact/:id', requireAdmin, async (request, response, next) => {
  if (!uuidPattern.test(request.params.id)) {
    return response.status(400).json({ error: 'Invalid message ID.' });
  }
  try {
    const message = await ContactMessage.findOne({ id: request.params.id }, { _id: 0 }).lean();
    if (!message) return response.status(404).json({ error: 'Contact message not found.' });
    return response.json({ message });
  } catch (error) { return next(error); }
});

app.patch('/api/admin/contact/:id/read', requireAdmin, async (request, response, next) => {
  if (!uuidPattern.test(request.params.id)) {
    return response.status(400).json({ error: 'Invalid message ID.' });
  }
  try {
    const existing = await ContactMessage.findOne({ id: request.params.id }).lean();
    if (!existing) return response.status(404).json({ error: 'Contact message not found.' });
    const message = await ContactMessage.findOneAndUpdate(
      { id: request.params.id },
      { $set: { read: true, readAt: existing.readAt || new Date() } },
      { new: true, projection: { _id: 0 } },
    ).lean();
    return response.json({ message });
  } catch (error) { return next(error); }
});

app.delete('/api/admin/contact/:id', requireAdmin, async (request, response, next) => {
  if (!uuidPattern.test(request.params.id)) {
    return response.status(400).json({ error: 'Invalid message ID.' });
  }
  try {
    const deleted = await ContactMessage.findOneAndDelete({ id: request.params.id }).lean();
    if (!deleted) return response.status(404).json({ error: 'Contact message not found.' });
    return response.json({ ok: true });
  } catch (error) { return next(error); }
});

app.use((error, _request, response, _next) => {
  if (error?.type === 'entity.parse.failed' || error?.type === 'entity.too.large') {
    return response.status(error?.type === 'entity.too.large' ? 413 : 400).json({ error: 'Invalid or oversized request.' });
  }
  console.error('API error:', error?.message || error);
  return response.status(500).json({ error: 'An unexpected server error occurred.' });
});

app.use('/api', (_request, response) => response.status(404).json({ error: 'API endpoint not found.' }));

if (existsSync(distDirectory)) {
  app.use(express.static(distDirectory, { maxAge: '1h', index: false }));
  app.get(/^\/(?!api(?:\/|$)).*/u, (_request, response) => {
    response.set('Cache-Control', 'no-cache');
    response.sendFile(join(distDirectory, 'index.html'));
  });
} else {
  app.use((_request, response) => response.status(404).json({ error: 'Endpoint not found.' }));
}

async function startServer() {
  await connectDatabase();
  await seedLegacyDataIfNeeded();

  const server = app.listen(port, host, () => {
    console.log(`Portfolio API listening on http://${host}:${port}`);
  });
  server.on('error', (error) => {
    console.error(`Portfolio API could not bind to ${host}:${port}: ${error.message}`);
    process.exitCode = 1;
  });

  const shutdown = async () => {
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch((error) => {
  console.error('Failed to start Portfolio API:', error.message);
  process.exit(1);
});
