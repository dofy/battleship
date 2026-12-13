import { createRemoteJWKSet, jwtVerify } from 'jose'
import { allowedGameSession, loginTTL, sessionTTL } from './game-session.js'
export const issuer = 'https://auth.yahaha.net/api/auth'
const client = 'battleship'
const redirect = 'https://battleship.yahaha.net/auth/callback'
const jwks = createRemoteJWKSet(new URL(issuer + '/jwks'))
const random = () =>
  crypto.randomUUID().replaceAll('-', '') +
  crypto.randomUUID().replaceAll('-', '')
export async function digest(text) {
  const bytes = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(text),
  )
  return btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')
}
const cookieName = (key) => '__Host-battle-' + key
const cookie = (key, value, seconds) =>
  cookieName(key) +
  '=' +
  value +
  '; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=' +
  seconds
const read = (req, key) =>
  (req.headers.get('Cookie') || '')
    .split(/;\s*/)
    .find((s) => s.startsWith(cookieName(key) + '='))
    ?.split('=')[1]
export const json = (data, status = 200) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
const back = () =>
  new Response(null, {
    status: 303,
    headers: {
      Location: '/',
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
    },
  })
export async function identity(req, env) {
  const sid = read(req, 'session')
  const key = sid && await digest(sid)
  let account = key && await env.DB.prepare(
    'SELECT subject,name,expires FROM sessions WHERE digest=? AND expires>?',
  ).bind(key, Date.now()).first()
  if (account && !(await allowedGameSession(env, account.subject, account.expires - sessionTTL * 1000))) {
    await env.DB.prepare('DELETE FROM sessions WHERE digest=?').bind(key).run()
    account = null
  }
  let device = read(req, 'guest')
  const fresh = !device || !/^[a-f0-9]{64}$/.test(device)
  if (fresh) device = random()
  return {
    account: account || null,
    player: await digest(
      account ? 'account:' + account.subject : 'guest:' + device,
    ),
    cookie: fresh ? cookie('guest', device, 31536000) : null,
    clearSession: sid && !account ? cookie('session', '', 0) : null,
  }
}
export async function accountRoute(req, env, path) {
  if (path === '/auth/login' && req.method === 'GET') {
    const handle = random(),
      state = random(),
      verifier = random(),
      nonce = random()
    await env.DB.batch([
      env.DB.prepare('DELETE FROM logins WHERE expires<=?').bind(Date.now()),
      env.DB.prepare('DELETE FROM sessions WHERE expires<=?').bind(Date.now()),
      env.DB.prepare('INSERT INTO logins VALUES(?,?,?,?,?)').bind(
        await digest(handle),
        state,
        verifier,
        nonce,
        Date.now() + loginTTL * 1000,
      ),
    ])
    const location = new URL(issuer + '/oauth2/authorize')
    location.search = new URLSearchParams({
      client_id: client,
      redirect_uri: redirect,
      response_type: 'code',
      scope: 'openid profile',
      state,
      nonce,
      code_challenge: await digest(verifier),
      code_challenge_method: 'S256',
    }).toString()
    return new Response(null, {
      status: 302,
      headers: {
        Location: location.href,
        'Set-Cookie': cookie('flow', handle, loginTTL),
        'Cache-Control': 'no-store',
        'Referrer-Policy': 'no-referrer',
      },
    })
  }
  if (path === '/auth/callback' && req.method === 'GET') {
    const url = new URL(req.url)
    const flow = read(req, 'flow')
    if (
      !flow ||
      !url.searchParams.get('state') ||
      url.searchParams.get('iss') !== issuer
    )
      return json({ message: 'Login expired. Start again.' }, 400)
    const tx = await env.DB.prepare(
      'DELETE FROM logins WHERE digest=? AND state=? AND expires>? RETURNING verifier,nonce,expires',
    )
      .bind(await digest(flow), url.searchParams.get('state'), Date.now())
      .first()
    if (!tx || !url.searchParams.get('code'))
      return json({ message: 'Login cancelled or expired.' }, 400)
    const tokens = await fetch(issuer + '/oauth2/token', {
      method: 'POST',
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: client,
        redirect_uri: redirect,
        code: url.searchParams.get('code'),
        code_verifier: tx.verifier,
      }),
    })
    if (!tokens.ok)
      return json({ message: 'Code exchange failed. Start again.' }, 400)
    const { id_token, access_token } = await tokens.json()
    let claims
    try {
      ;({ payload: claims } = await jwtVerify(id_token, jwks, {
        issuer,
        audience: client,
        algorithms: ['ES256'],
        requiredClaims: ['nonce', 'sub', 'iat', 'exp'],
      }))
    } catch {
      return json({ message: 'Invalid identity response.' }, 400)
    }
    if (
      claims.nonce !== tx.nonce ||
      typeof claims.sub !== 'string' ||
      (claims.azp && claims.azp !== client)
    )
      return json({}, 400)
    const profileResponse = await fetch(issuer + '/oauth2/userinfo', {
      headers: { Authorization: 'Bearer ' + access_token },
    })
    if (!profileResponse.ok)
      return json({ message: 'Profile unavailable. Start again.' }, 502)
    const profile = await profileResponse.json()
    if (profile.sub !== claims.sub)
      return json({ message: 'Invalid profile.' }, 400)
    // Bind the session to the start of the login, including in-flight credential changes.
    const startedAt = tx.expires - loginTTL * 1000
    try {
      if (!(await allowedGameSession(env, claims.sub, startedAt)))
        return json({ message: 'Account session ended. Please sign in again.' }, 403)
    } catch {
      return json({ message: 'Unable to verify your account. Try again.' }, 503)
    }
    const key = random(), expires = startedAt + sessionTTL * 1000
    await env.DB.prepare('INSERT INTO sessions VALUES(?,?,?,?)')
      .bind(
        await digest(key),
        claims.sub,
        String(profile.name || 'Captain'),
        expires,
      )
      .run()
    const res = back()
    res.headers.append('Set-Cookie', cookie('flow', '', 0))
    res.headers.append('Set-Cookie', cookie('session', key, Math.ceil((expires - Date.now()) / 1000)))
    return res
  }
  if (
    path === '/auth/logout' &&
    req.method === 'POST' &&
    req.headers.get('Origin') === new URL(req.url).origin
  ) {
    const key = read(req, 'session')
    if (key)
      await env.DB.prepare('DELETE FROM sessions WHERE digest=?')
        .bind(await digest(key))
        .run()
    const res = back()
    res.headers.append('Set-Cookie', cookie('session', '', 0))
    return res
  }
  return json({}, 404)
}
