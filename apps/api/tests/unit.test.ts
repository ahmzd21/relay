import { describe, it, expect, beforeAll } from 'vitest';
import * as OTPAuth from 'otpauth';
import { normalizeEmail, isDisposableEmail, hasValidMxRecord } from '../src/lib/email-validation';
import {
  generateTwoFactorSecret,
  generateQRCodeDataUrl,
  verifyTwoFactorCode,
  generateBackupCodes,
  hashBackupCode,
  verifyBackupCode,
} from '../src/lib/totp';
import { extractPublicId } from '../src/lib/cloudinary';

beforeAll(() => {
  process.env.NODE_ENV = 'test';
  process.env.EMAIL_PROVIDER = 'mailpit';
});

describe('Email validation and normalization', () => {
  it('lowercases and trims an email address', () => {
    expect(normalizeEmail('  User.Name@Gmail.COM  ')).toBe('user.name@gmail.com');
  });

  it('collapses internal whitespace', () => {
    expect(normalizeEmail('a b @ example . com')).toBe('ab@example.com');
  });

  it('rejects known disposable domains', () => {
    expect(isDisposableEmail('user@mailinator.com')).toBe(true);
    expect(isDisposableEmail('user@10minutemail.com')).toBe(true);
  });

  it('accepts ordinary domains and handles malformed input', () => {
    expect(isDisposableEmail('user@gmail.com')).toBe(false);
    expect(isDisposableEmail('not-an-email')).toBe(false);
  });

  it('bypasses MX lookup in non-production / Mailpit mode', async () => {
    await expect(hasValidMxRecord('user@example.com')).resolves.toBe(true);
    await expect(hasValidMxRecord('no-domain')).resolves.toBe(false);
  });
});

describe('TOTP and backup codes', () => {
  it('generates a base32 secret and otpauth URI', () => {
    const { secret, otpauthUri } = generateTwoFactorSecret('user@example.com');
    expect(secret).toMatch(/^[A-Z2-7]{32}$/);
    expect(otpauthUri).toContain('otpauth://totp/');
    expect(otpauthUri).toContain('Relay');
  });

  it('verifies a valid current code and rejects wrong or malformed codes', () => {
    const { secret } = generateTwoFactorSecret('user@example.com');
    const code = new OTPAuth.TOTP({
      issuer: 'Relay', algorithm: 'SHA1', digits: 6, period: 30,
      secret: OTPAuth.Secret.fromBase32(secret),
    }).generate();
    expect(verifyTwoFactorCode(secret, code)).toBe(true);
    expect(verifyTwoFactorCode(secret, '000000')).toBe(false);
    expect(verifyTwoFactorCode(secret, 'abc')).toBe(false);
  });

  it('generates eight well-formed backup codes', () => {
    const codes = generateBackupCodes();
    expect(codes).toHaveLength(8);
    codes.forEach((c) => expect(c).toMatch(/^[A-F0-9]{4}-[A-F0-9]{4}$/));
  });

  it('hashes codes deterministically and consumes them once', () => {
    const code = generateBackupCodes()[0];
    const hash = hashBackupCode(code);
    expect(hash).toBe(hashBackupCode(code.toLowerCase().replace('-', '')));
    const result = verifyBackupCode([hash, 'otherhash'], code);
    expect(result.valid).toBe(true);
    expect(result.remaining).toHaveLength(1);
    expect(verifyBackupCode(result.remaining, code).valid).toBe(false);
  });

  it('renders a PNG QR data URL', async () => {
    const url = await generateQRCodeDataUrl('otpauth://totp/Relay:user@example.com?secret=ABC');
    expect(url.startsWith('data:image/png;base64,')).toBe(true);
  });
});

describe('Cloudinary public-id extraction', () => {
  it('extracts folder and filename from an upload URL', () => {
    expect(extractPublicId('https://res.cloudinary.com/demo/image/upload/v123/avatars/abc123.webp'))
      .toBe('avatars/abc123');
  });

  it('extracts a bare public id', () => {
    expect(extractPublicId('https://res.cloudinary.com/demo/image/upload/sample.png')).toBe('sample');
  });

  it('returns null for non-upload URLs and empty input', () => {
    expect(extractPublicId('https://example.com/photo.png')).toBeNull();
    expect(extractPublicId('')).toBeNull();
  });
});
