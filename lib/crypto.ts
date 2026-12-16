import crypto from 'crypto';

const PREFIX = 'enc:v1:';

function getEncryptionKey(): Buffer {
  const rawSecret =
    process.env.ENCRYPTION_KEY ||
    process.env.GOOGLE_TOKEN_ENCRYPTION_KEY ||
    process.env.JWT_SECRET ||
    'crm-studio-fallback-secret-development-key';

  if (process.env.NODE_ENV === 'production' && !process.env.ENCRYPTION_KEY && !process.env.JWT_SECRET) {
    console.error(
      'CRITICAL SECURITY WARNING: ENCRYPTION_KEY and JWT_SECRET are not set in production!'
    );
  }

  return crypto.createHash('sha256').update(rawSecret).digest();
}

export function encryptSecret(plaintext: string): string {
  if (!plaintext) return '';
  if (plaintext.startsWith(PREFIX)) return plaintext;

  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return `${PREFIX}${iv.toString('base64url')}:${authTag.toString('base64url')}:${encrypted.toString('base64url')}`;
}

export function decryptSecret(storedValue?: string | null): string {
  if (!storedValue) return '';
  if (!storedValue.startsWith(PREFIX)) {
    // Legacy unencrypted fallback
    return storedValue;
  }

  try {
    const rest = storedValue.slice(PREFIX.length);
    const parts = rest.split(':');
    if (parts.length !== 3) return '';

    const [ivB64, tagB64, cipherB64] = parts;
    const key = getEncryptionKey();
    const iv = Buffer.from(ivB64, 'base64url');
    const authTag = Buffer.from(tagB64, 'base64url');
    const ciphertext = Buffer.from(cipherB64, 'base64url');

    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return decrypted.toString('utf8');
  } catch {
    return '';
  }
}

export function generatePkcePair(): {
  verifier: string;
  challenge: string;
  nonce: string;
} {
  const verifier = crypto.randomBytes(32).toString('base64url');
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
  const nonce = crypto.randomBytes(16).toString('base64url');
  return { verifier, challenge, nonce };
}
