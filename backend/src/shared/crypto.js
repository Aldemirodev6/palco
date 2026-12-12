import { createHash, randomBytes } from 'node:crypto';

export const sha256 = (value) => createHash('sha256').update(value).digest('hex');

/** Token aleatório seguro, adequado para URLs e cookies. */
export const randomToken = (bytes = 48) => randomBytes(bytes).toString('base64url');
