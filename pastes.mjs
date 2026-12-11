import { getStore } from '@netlify/blobs';
import { randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';

const store = getStore('nexpaste-pastes');
const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, X-Edit-Token',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
  'Cache-Control': 'no-store'
};
const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8' }
});
const cleanId = (id) => /^[a-zA-Z0-9_-]{6,40}$/.test(id || '');

export default async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  const url = new URL(req.url);
  const parts = url.pathname.split('/').filter(Boolean);
  const isRaw = parts.includes('raw');
  const id = parts.at(-1);

  if (req.method === 'GET' && cleanId(id)) {
    const paste = await store.get(id, { type: 'json' });
    if (!paste) return isRaw ? new Response('Paste not found', { status: 404, headers: { ...headers, 'Content-Type': 'text/plain; charset=utf-8' } }) : json({ error: 'Paste introuvable.' }, 404);
    if (isRaw || url.searchParams.get('format') === 'raw') {
      return new Response(paste.content, { status: 200, headers: { ...headers, 'Content-Type': 'text/plain; charset=utf-8', 'Content-Disposition': 'inline' } });
    }
    return json({ id: paste.id, title: paste.title, language: paste.language, content: paste.content, createdAt: paste.createdAt, updatedAt: paste.updatedAt, versions: paste.versions?.length || 1 });
  }

  if (req.method === 'POST' && (parts.at(-1) === 'pastes' || parts.at(-1) === 'create')) {
    let body;
    try { body = await req.json(); } catch { return json({ error: 'JSON invalide.' }, 400); }
    const content = String(body.content ?? '');
    if (!content.trim()) return json({ error: 'Le contenu est vide.' }, 400);
    if (content.length > 500000) return json({ error: 'Maximum : 500 Ko.' }, 413);
    const id = randomBytes(6).toString('hex');
    const editToken = randomBytes(24).toString('hex');
    const now = new Date().toISOString();
    const paste = { id, title: String(body.title || 'Sans titre').slice(0, 100), language: String(body.language || 'text').slice(0, 30), content, createdAt: now, updatedAt: now, tokenHash: editToken, versions: [{ content, at: now }] };
    await store.setJSON(id, paste);
    return json({ id, editToken, url: `/paste/${id}`, rawUrl: `/raw/${id}`, apiUrl: `/api/pastes/${id}` }, 201);
  }

  if (req.method === 'PUT' && cleanId(id)) {
    let body;
    try { body = await req.json(); } catch { return json({ error: 'JSON invalide.' }, 400); }
    const paste = await store.get(id, { type: 'json' });
    if (!paste) return json({ error: 'Paste introuvable.' }, 404);
    const token = req.headers.get('x-edit-token') || '';
    const a = Buffer.from(token);
    const b = Buffer.from(paste.tokenHash || '');
    if (a.length !== b.length || !timingSafeEqual(a, b)) return json({ error: 'Clé de modification incorrecte.' }, 403);
    const content = String(body.content ?? '');
    if (!content.trim()) return json({ error: 'Le contenu est vide.' }, 400);
    if (content.length > 500000) return json({ error: 'Maximum : 500 Ko.' }, 413);
    const now = new Date().toISOString();
    paste.title = String(body.title || paste.title).slice(0, 100);
    paste.language = String(body.language || paste.language).slice(0, 30);
    paste.content = content;
    paste.updatedAt = now;
    paste.versions = [...(paste.versions || []), { content, at: now }].slice(-20);
    await store.setJSON(id, paste);
    return json({ ok: true, id, url: `/paste/${id}`, rawUrl: `/raw/${id}`, versions: paste.versions.length });
  }
  return json({ error: 'Route inconnue.' }, 404);
};
