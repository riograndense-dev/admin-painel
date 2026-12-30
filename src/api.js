const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')
const AUTH_TIMEOUT = 15_000
const EXPIRY_MARGIN = 30_000

// O access token fica só em memória; o refresh token é um cookie HttpOnly gerenciado pela API.
let accessToken = ''
let expiresAt = 0
let sessionVersion = 0
let refreshPromise = null
let onSessionExpired = () => {}

// Versões anteriores do painel guardavam o access token no localStorage.
localStorage.removeItem('admin_access_token')

export class SessionExpiredError extends Error {
  constructor() {
    super('Sua sessão expirou. Entre novamente.')
    this.name = 'SessionExpiredError'
  }
}

// A API devolve imagens como caminho relativo (/vendedores/1/imagem?v=...).
export function imageUrl(src) {
  return src?.startsWith('/') ? `${API_URL}${src}` : src
}

export function setSessionExpiredHandler(handler) {
  onSessionExpired = handler
}

function storeToken(data) {
  if (!data?.access_token) throw new Error('A API não retornou um token de acesso')
  accessToken = data.access_token
  expiresAt = Date.now() + data.expires_in * 1000
}

function clearToken() {
  accessToken = ''
  expiresAt = 0
  sessionVersion += 1
}

async function readResponse(response) {
  const data = response.status === 204 ? null : await response.json().catch(() => null)
  if (!response.ok) {
    const detail = data?.detail
    const message = Array.isArray(detail) ? detail.map((item) => item.msg).join(', ') : detail
    throw new Error(message || `Falha na requisição (${response.status})`)
  }
  return data
}

// O refresh token é rotativo e o cookie é compartilhado entre abas: login, refresh e logout
// precisam rodar um por vez, senão duas abas reutilizam o mesmo token e a sessão cai.
function withAuthLock(task) {
  return navigator.locks ? navigator.locks.request('admin_auth', task) : task()
}

function authFetch(path, options = {}) {
  return fetch(`${API_URL}${path}`, {
    method: 'POST',
    credentials: 'include',
    signal: AbortSignal.timeout(AUTH_TIMEOUT),
    ...options,
  })
}

function refreshSession() {
  refreshPromise ??= withAuthLock(async () => {
    const version = sessionVersion
    const response = await authFetch('/auth/refresh')
    if (version !== sessionVersion) throw new SessionExpiredError()
    if (response.status === 401) {
      const hadSession = Boolean(accessToken)
      clearToken()
      onSessionExpired(hadSession)
      throw new SessionExpiredError()
    }
    const data = await readResponse(response)
    if (version !== sessionVersion) throw new SessionExpiredError()
    storeToken(data)
  }).finally(() => { refreshPromise = null })
  return refreshPromise
}

export function login(username, password) {
  return withAuthLock(async () => {
    const response = await authFetch('/auth/login', { body: new URLSearchParams({ username, password }) })
    if (response.status === 401) throw new Error('Usuário ou senha inválidos')
    storeToken(await readResponse(response))
  })
}

export function logout() {
  clearToken()
  return withAuthLock(async () => { await readResponse(await authFetch('/auth/logout')) })
}

export async function request(path, options = {}) {
  const send = () => fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
      Authorization: `Bearer ${accessToken}`,
    },
  })

  if (!accessToken || Date.now() >= expiresAt - EXPIRY_MARGIN) await refreshSession()
  const usedToken = accessToken
  let response = await send()
  if (response.status === 401) {
    // Outra requisição pode já ter renovado o token enquanto esta estava em andamento.
    if (usedToken === accessToken) await refreshSession()
    if (!accessToken) throw new SessionExpiredError()
    response = await send()
  }
  return readResponse(response)
}
