import { asDate, empty, iso, maxDates, maxPeople } from './model.js';
const encode = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
const decode = text => Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
const str = obj => new TextEncoder().encode(JSON.stringify(obj));
const parse = value => JSON.parse(new TextDecoder().decode(value));
const idPattern = /^[a-zA-Z0-9_-]{16}$/;
const box = {
  name: 'ECDH',
  namedCurve: 'P-256'
};
export const randomId = () => encode(crypto.getRandomValues(new Uint8Array(12)).buffer);
export const urlFor = hash => location.href.split('#')[0] + '#' + hash;
export const encodeMeeting = m => encode(str(m).buffer);
export const invite = m => urlFor('join/' + m.id);
export function readInvite(code) {
  if (code.length > 4096) throw new Error('초대 주소가 너무 길어요.');
  const m = parse(decode(code));
  const cleanName = s => typeof s === 'string' && s.trim() && s.length <= 16;
  if (!m || typeof m.id !== 'string' || !idPattern.test(m.id) || typeof m.publicKey !== 'string' || !/^[\w-]{87}$/.test(m.publicKey) || typeof m.title !== 'string' || !m.title.trim() || m.title.length > 50 || !Array.isArray(m.dates) || !m.dates.length || m.dates.length > maxDates || !m.dates.every((d, i) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && iso(asDate(d)) === d && (!i || d > m.dates[i - 1])) || !Array.isArray(m.names) || !m.names.every(cleanName) || m.names.length > maxPeople || new Set(m.names).size !== m.names.length || ![m.start, m.end, m.duration].every(Number.isInteger) || m.start < 0 || m.end > 96 || m.duration < 1 || m.duration > m.end - m.start) throw new Error('유효한 초대 링크인지 확인해 주세요.');
  return m;
}
export async function newRoom(poll) {
  const pair = await crypto.subtle.generateKey(box, true, ['deriveKey']);
  return {
    meeting: {
      ...poll,
      id: randomId(),
      publicKey: encode(await crypto.subtle.exportKey('raw', pair.publicKey))
    },
    key: await crypto.subtle.exportKey('jwk', pair.privateKey),
    votes: []
  };
}
async function sharedKey(secret, pub) {
  const remote = await crypto.subtle.importKey('raw', decode(pub), box, false, []);
  return crypto.subtle.deriveKey({
    name: 'ECDH',
    public: remote
  }, secret, {
    name: 'AES-GCM',
    length: 256
  }, false, ['encrypt', 'decrypt']);
}

// Only submitted quarter-hours go into a reply. No weekly timetable or original image.
export async function seal(m, vote) {
  const sender = await crypto.subtle.generateKey(box, true, ['deriveKey']);
  const key = await sharedKey(sender.privateKey, m.publicKey);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const packed = new Uint8Array(Math.ceil(vote.slots.length / 4));
  for (let i = 0; i < vote.slots.length; i++) packed[i >> 2] |= Number(vote.slots[i]) << i % 4 * 2;
  const payload = str({
    ...vote,
    slots: encode(packed.buffer)
  });
  const encrypted = await crypto.subtle.encrypt({
    name: 'AES-GCM',
    iv,
    additionalData: str(m)
  }, key, payload);
  const pub = await crypto.subtle.exportKey('raw', sender.publicKey);
  return ['reply', m.id, encode(pub), encode(iv.buffer), encode(encrypted)].join('/');
}
export async function openReply(room, hash) {
  const [kind, id, pub, nonce, encrypted] = hash.split('/');
  if (!room.key || kind !== 'reply' || room.meeting.id !== id || hash.length > 2500) {
    throw new Error('모임을 만든 브라우저에서 결과를 확인해 주세요.');
  }
  const key = await sharedKey(await crypto.subtle.importKey('jwk', room.key, box, false, ['deriveKey']), pub);
  const bytes = await crypto.subtle.decrypt({
    name: 'AES-GCM',
    iv: decode(nonce),
    additionalData: str(room.meeting)
  }, key, decode(encrypted));
  const vote = parse(new Uint8Array(bytes));
  const packed = decode(vote.slots);
  const length = empty(room.meeting).length;
  if (!idPattern.test(vote.id) || typeof vote.id !== 'string' || typeof vote.name !== 'string' || !vote.name.trim() || vote.name.length > 16 || packed.length !== Math.ceil(length / 4) || room.meeting.names.length && !room.meeting.names.includes(vote.name) || !Number.isSafeInteger(vote.version) || vote.version < 1) throw new Error('응답 형식이 올바르지 않아요.');
  const slots = Array.from({
    length
  }, (_, i) => packed[i >> 2] >> i % 4 * 2 & 3).join('');
  if (slots.includes('3')) throw new Error('잘못된 시간 값이 있어요.');
  return {
    id: vote.id,
    name: vote.name,
    slots,
    version: vote.version
  };
}
const prefix = 'timecap.cloud.';
export function getRoom(id) {
  var _localStorage$getItem;
  if (!idPattern.test(id)) return null;
  return JSON.parse((_localStorage$getItem = localStorage.getItem(prefix + id)) !== null && _localStorage$getItem !== void 0 ? _localStorage$getItem : 'null');
}
export function save(room) {
  localStorage.setItem(prefix + room.meeting.id, JSON.stringify(room));
}
export function erase(id) {
  localStorage.removeItem(prefix + id);
}
export function rooms() {
  return Object.keys(localStorage).filter(key => key.startsWith(prefix)).map(k => getRoom(k.slice(prefix.length))).filter(Boolean).sort((a, b) => b.meeting.dates[0].localeCompare(a.meeting.dates[0]));
}
