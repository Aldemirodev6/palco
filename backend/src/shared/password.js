import bcrypt from 'bcrypt';

export const hashPassword = (plain, rounds = 12) => bcrypt.hash(plain, rounds);
export const verifyPassword = (plain, hash) => bcrypt.compare(plain, hash);

let dummyHash;
/** Gasta o mesmo tempo de uma verificação real (evita revelar se o email existe). */
export async function dummyVerify(plain, rounds = 12) {
  dummyHash ??= await bcrypt.hash('palco-dummy-password', rounds);
  await bcrypt.compare(plain, dummyHash);
}
