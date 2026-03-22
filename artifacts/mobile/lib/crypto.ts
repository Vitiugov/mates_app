import { p256 } from "@noble/curves/nist";
import { gcm } from "@noble/ciphers/aes";
import { pbkdf2Async } from "@noble/hashes/pbkdf2";
import { sha256 } from "@noble/hashes/sha2";

function getRandomBytes(len: number): Uint8Array {
  const array = new Uint8Array(len);
  globalThis.crypto.getRandomValues(array);
  return array;
}

function generatePrivateKeyBytes(): Uint8Array {
  let key: Uint8Array;
  do {
    key = getRandomBytes(32);
  } while (!p256.utils.isValidPrivateKey(key));
  return key;
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function concatBytes(...arrays: Uint8Array[]): Uint8Array {
  const total = arrays.reduce((s, a) => s + a.length, 0);
  const result = new Uint8Array(total);
  let offset = 0;
  for (const a of arrays) {
    result.set(a, offset);
    offset += a.length;
  }
  return result;
}

const SPKI_HEADER = new Uint8Array([
  0x30, 0x59, 0x30, 0x13, 0x06, 0x07, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x02,
  0x01, 0x06, 0x08, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x03, 0x01, 0x07, 0x03,
  0x42, 0x00,
]);

function publicKeyToSpki(rawKey: Uint8Array): Uint8Array {
  return concatBytes(SPKI_HEADER, rawKey);
}

function spkiToPublicKey(spki: Uint8Array): Uint8Array {
  return spki.slice(SPKI_HEADER.length);
}

export type PrivateKey = Uint8Array;
export type PublicKey = Uint8Array;
export type SharedKey = Uint8Array;

export async function generateKeyPair(): Promise<{
  publicKeyBase64: string;
  privateKeyBase64: string;
}> {
  const privateKeyBytes = generatePrivateKeyBytes();
  const publicKeyBytes = p256.getPublicKey(privateKeyBytes, false);
  const publicKeySpki = publicKeyToSpki(publicKeyBytes);
  return {
    publicKeyBase64: bytesToBase64(publicKeySpki),
    privateKeyBase64: bytesToBase64(privateKeyBytes),
  };
}

export async function encryptPrivateKey(
  privateKeyBase64: string,
  password: string
): Promise<string> {
  const enc = new TextEncoder();
  const salt = getRandomBytes(16);
  const iv = getRandomBytes(12);
  const derivedKey = await pbkdf2Async(sha256, enc.encode(password), salt, {
    c: 100000,
    dkLen: 32,
  });
  const privateKeyBytes = base64ToBytes(privateKeyBase64);
  const cipher = gcm(derivedKey, iv);
  const ciphertext = cipher.encrypt(privateKeyBytes);
  return bytesToBase64(concatBytes(salt, iv, ciphertext));
}

export async function decryptPrivateKey(
  encryptedBase64: string,
  password: string
): Promise<PrivateKey> {
  const enc = new TextEncoder();
  const combined = base64ToBytes(encryptedBase64);
  const salt = combined.slice(0, 16);
  const iv = combined.slice(16, 28);
  const ciphertext = combined.slice(28);
  const derivedKey = await pbkdf2Async(sha256, enc.encode(password), salt, {
    c: 100000,
    dkLen: 32,
  });
  const cipher = gcm(derivedKey, iv);
  return cipher.decrypt(ciphertext);
}

export async function importPublicKey(publicKeyBase64: string): Promise<PublicKey> {
  const spki = base64ToBytes(publicKeyBase64);
  return spkiToPublicKey(spki);
}

export async function deriveSharedKey(
  myPrivateKey: PrivateKey,
  theirPublicKey: PublicKey
): Promise<SharedKey> {
  // Match original: return raw X coordinate (no extra hashing)
  const sharedPoint = p256.getSharedSecret(myPrivateKey, theirPublicKey);
  return sharedPoint.slice(1, 33);
}

export async function encryptMessage(
  plaintext: string,
  sharedKey: SharedKey
): Promise<string> {
  const enc = new TextEncoder();
  const iv = getRandomBytes(12);
  const cipher = gcm(sharedKey, iv);
  const ciphertext = cipher.encrypt(enc.encode(plaintext));
  return bytesToBase64(concatBytes(iv, ciphertext));
}

export async function decryptMessage(
  encryptedBase64: string,
  sharedKey: SharedKey
): Promise<string> {
  const dec = new TextDecoder();
  const combined = base64ToBytes(encryptedBase64);
  const iv = combined.slice(0, 12);
  const ciphertext = combined.slice(12);
  const cipher = gcm(sharedKey, iv);
  const decrypted = cipher.decrypt(ciphertext);
  return dec.decode(decrypted);
}
