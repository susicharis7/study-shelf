const API_URL = import.meta.env.VITE_API_URL
const TIMEOUT_MS = 10_000
// An AI model writes the answer, and new notes are prepared first.
const ASK_TIMEOUT_MS = 120_000
// The API waits up to 20 seconds until the email is sent.
const LINK_TIMEOUT_MS = 30_000

/** Where an AI agent connects. It is part of the same API. */
export const MCP_URL = API_URL?.replace(/\/api$/, '/mcp')

export const UNREACHABLE = "Study Shelf isn't answering. Check your connection and try again."

let startRequest = () => () => {}

/** `start` runs before every request and returns what to do if the answer is `401`. */
export function onRequest(start) {
  startRequest = start
}

/** An answer from the API that reports a problem. `fields` names the inputs it refused. */
export class ApiError extends Error {
  constructor(status, fields) {
    super(`The API answered ${status}`)
    this.status = status
    this.fields = fields
  }
}

/** Throws an ApiError for a refused request, and another error when the API does not answer. */
async function request(path, { method = 'GET', body, timeout = TIMEOUT_MS } = {}) {
  const handleLoggedOut = startRequest()
  const response = await fetch(`${API_URL}${path}`, {
    method,
    // Sends and saves the login cookie, which JavaScript can't read.
    credentials: 'include',
    headers: body && { 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(timeout),
  })
  if (response.status === 204) return null
  if (response.ok) return response.json()

  if (response.status === 401) handleLoggedOut()
  const answer = await response.json().catch(() => null)
  // Only a 422 answer has a list, with places such as ["body", "email"].
  const problems = Array.isArray(answer?.detail) ? answer.detail : []
  throw new ApiError(
    response.status,
    problems.map(({ loc }) => loc.at(-1)),
  )
}

export function getMe() {
  return request('/auth/me')
}

export function logIn(email, password) {
  return request('/auth/login', { method: 'POST', body: { email, password } })
}

export function register(email, password) {
  return request('/auth/register', { method: 'POST', body: { email, password } })
}

export function logOut() {
  return request('/auth/logout', { method: 'POST' })
}

export function getCourses() {
  return request('/courses')
}

export function createCourse(name) {
  return request('/courses', { method: 'POST', body: { name } })
}

export function renameCourse(id, name) {
  return request(`/courses/${id}`, { method: 'PATCH', body: { name } })
}

export function deleteCourse(id) {
  return request(`/courses/${id}`, { method: 'DELETE' })
}

export function getTags() {
  return request('/tags')
}

export function createTag(name) {
  return request('/tags', { method: 'POST', body: { name } })
}

export function renameTag(id, name) {
  return request(`/tags/${id}`, { method: 'PATCH', body: { name } })
}

export function deleteTag(id) {
  return request(`/tags/${id}`, { method: 'DELETE' })
}

export function getKeys() {
  return request('/keys')
}

/** The answer has the `key` itself, the only time the API sends it. */
export function createKey(name) {
  return request('/keys', { method: 'POST', body: { name } })
}

export function deleteKey(id) {
  return request(`/keys/${id}`, { method: 'DELETE' })
}

/** Whether the daily email is on, and whether the address is confirmed: `{ on, confirmed }`. */
export function getDailyEmail() {
  return request('/daily-email')
}

export function setDailyEmail(on) {
  return request('/daily-email', { method: 'PUT', body: { on } })
}

/** Sends the student an email with a link that confirms the address. */
export function sendConfirmLink() {
  return request('/daily-email/link', { method: 'POST', timeout: LINK_TIMEOUT_MS })
}

/** `token` is the text from that link. This needs no login. */
export function confirmEmail(token) {
  return request('/daily-email/confirm', { method: 'POST', body: { token } })
}

/** `history` has the questions before this one with their answers, oldest first. */
export function ask(question, history) {
  const body = { question, history }
  return request('/ask', { method: 'POST', body, timeout: ASK_TIMEOUT_MS })
}

/** One part of the notes that match, without their whole text: `{ items, total }`. */
export function getNotes({ courseId, status, tagIds, offset }) {
  const query = new URLSearchParams()
  if (courseId) query.set('course_id', courseId)
  if (status) query.set('status', status)
  tagIds.forEach((id) => query.append('tag_id', id))
  if (offset) query.set('offset', offset)
  return request(query.size ? `/notes?${query}` : '/notes')
}

export function getNote(id) {
  return request(`/notes/${id}`)
}

export function createNote(note) {
  return request('/notes', { method: 'POST', body: note })
}

/** Changes only the fields that are in `changes`. */
export function changeNote(id, changes) {
  return request(`/notes/${id}`, { method: 'PATCH', body: changes })
}

export function deleteNote(id) {
  return request(`/notes/${id}`, { method: 'DELETE' })
}
