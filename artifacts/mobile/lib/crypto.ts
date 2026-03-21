import { p256 } from "@noble/curves/nist";
import { gcm } from "@noble/ciphers/aes";
import { pbkdf2Async } from "@noble/hashes/pbkdf2";
import { sha256 } from "@noble/hashes/sha2";
import * as ExpoCrypto from "expo-crypto";

function getRandomBytes(len: number): Uint8Array {
  return ExpoCrypto.getRandomBytes(len);
}

// Polyfill globalThis.crypto.getRandomValues so @noble internals work
if (typeof (globalThis as any).crypto === "undefined") {
  (globalThis as any).crypto = {};
}
if (typeof (globalThis as any).crypto.getRandomValues !== "function") {
  (globalThis as any).crypto.getRandomValues = (array: Uint8Array) => {
    const bytes = getRandomBytes(array.length);
    array.set(bytes);
    return array;
  };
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
  for (const a of arrays) { result.set(a, offset); offset += a.length; }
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
  const salt = getRandomBytes(16);
  const key = await pbkdf2Async(sha256, password, salt, { c: 100000, dkLen: 32 });
  const nonce = getRandomBytes(12);
  const data = base64ToBytes(privateKeyBase64);
  const cipher = gcm(key, nonce);
  const encrypted = cipher.encrypt(data);
  const result = concatBytes(salt, nonce, encrypted);
  return bytesToBase64(result);
}

export async function decryptPrivateKey(
  encryptedBase64: string,
  password: string
): Promise<PrivateKey> {
  const data = base64ToBytes(encryptedBase64);
  const salt = data.slice(0, 16);
  const nonce = data.slice(16, 28);
  const encrypted = data.slice(28);
  const key = await pbkdf2Async(sha256, password, salt, { c: 100000, dkLen: 32 });
  const cipher = gcm(key, nonce);
  return cipher.decrypt(encrypted);
}

export async function importPublicKey(publicKeyBase64: string): Promise<PublicKey> {
  const spki = base64ToBytes(publicKeyBase64);
  return spkiToPublicKey(spki);
}

export async function deriveSharedKey(
  privateKey: PrivateKey,
  publicKey: PublicKey
): Promise<SharedKey> {
  const sharedPoint = p256.getSharedSecret(privateKey, publicKey, false);
  return sha256(sharedPoint.slice(1, 33));
}

export async function encryptMessage(text: string, sharedKey: SharedKey): Promise<string> {
  const nonce = getRandomBytes(12);
  const data = new TextEncoder().encode(text);
  const cipher = gcm(sharedKey, nonce);
  const encrypted = cipher.encrypt(data);
  const result = concatBytes(nonce, encrypted);
  return bytesToBase64(result);
}

export async function decryptMessage(encryptedBase64: string, sharedKey: SharedKey): Promise<string> {
  const data = base64ToBytes(encryptedBase64);
  const nonce = data.slice(0, 12);
  const encrypted = data.slice(12);
  const cipher = gcm(sharedKey, nonce);
  const decrypted = cipher.decrypt(encrypted);
  return new TextDecoder().decode(decrypted);
}
