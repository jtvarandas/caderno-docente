import { getStore } from '@netlify/blobs';

const STORE_NAME = 'caderno-docente-vault';
const VAULT_KEY = 'primary-vault';

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}

export default async (req) => {
  const authHeader = req.headers.get('x-vault-auth') || '';
  const envHash = globalThis.Netlify?.env?.get('VAULT_AUTH_HASH') || process.env.VAULT_AUTH_HASH || '';

  const store = getStore({ name: STORE_NAME, consistency: 'strong' });
  const existing = await store.get(VAULT_KEY, { type: 'json' });

  // Status check (public metadata only, zero sensitive data)
  if (req.method === 'HEAD') {
    return new Response(null, {
      status: 200,
      headers: {
        'X-Vault-Exists': existing ? '1' : '0',
        'X-Vault-Revision': existing ? String(existing.revision || 0) : '0'
      }
    });
  }

  if (req.method === 'GET') {
    const url = new URL(req.url);
    if (url.searchParams.get('status') === '1') {
      return json({
        available: true,
        initialized: Boolean(existing),
        revision: existing?.revision || 0,
        updatedAt: existing?.updatedAt || null
      });
    }

    if (!existing) {
      return json({ initialized: false, revision: 0, envelope: null });
    }

    const expectedHash = envHash || existing.authHash;
    if (!authHeader || authHeader !== expectedHash) {
      return json({ error: 'unauthorized', message: 'Palavra-passe inválida.' }, 401);
    }

    return json({
      initialized: true,
      revision: existing.revision || 1,
      updatedAt: existing.updatedAt,
      envelope: existing.envelope
    });
  }

  if (req.method === 'PUT' || req.method === 'POST') {
    let body;
    try {
      body = await req.json();
    } catch {
      return json({ error: 'bad_request' }, 400);
    }

    if (!body || !body.envelope || !body.authHash) {
      return json({ error: 'missing_fields' }, 400);
    }

    // Verify existing auth unless changing password with valid currentAuthHash
    if (existing) {
      const expectedHash = envHash || existing.authHash;
      const provided = authHeader || body.currentAuthHash || body.authHash;
      if (!provided || provided !== expectedHash) {
        return json({ error: 'unauthorized', message: 'Palavra-passe inválida.' }, 401);
      }
      if (typeof body.baseRevision === 'number' && !body.force && existing.revision > body.baseRevision) {
        return json({
          error: 'conflict',
          serverRevision: existing.revision,
          updatedAt: existing.updatedAt,
          envelope: existing.envelope
        }, 409);
      }
    } else if (envHash && authHeader !== envHash) {
      return json({ error: 'unauthorized', message: 'Palavra-passe não corresponde à configurada no servidor.' }, 401);
    }

    const nextRevision = (existing?.revision || 0) + 1;
    const record = {
      authHash: envHash || body.authHash,
      revision: nextRevision,
      updatedAt: new Date().toISOString(),
      envelope: body.envelope
    };

    await store.setJSON(VAULT_KEY, record);

    return json({
      ok: true,
      revision: nextRevision,
      updatedAt: record.updatedAt
    });
  }

  return json({ error: 'method_not_allowed' }, 405);
};
