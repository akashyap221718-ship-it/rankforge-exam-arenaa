const base = import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, '') || ''
export const apiUrl = (path: string) => `${base}/api/v1${path}`

export async function api<T>(path: string, token?: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/json')
  if (init.body) headers.set('Content-Type', 'application/json')
  if (token && !['GET', 'HEAD', 'OPTIONS'].includes((init.method || 'GET').toUpperCase())) headers.set('X-CSRF-Token', token)
  const response = await fetch(apiUrl(path), { ...init, headers, credentials: 'include' })
  if (!response.ok) {
    let message = `Request failed (${response.status})`
    try { message = (await response.json()).error || message } catch { /* use status */ }
    throw new Error(message)
  }
  return response.status === 204 ? undefined as T : response.json() as Promise<T>
}

export type Question = { _id: string; subject: string; topic: string; type: 'MCQ'; prompt: string; options: string[]; answerIndex?: number; explanation?: string; difficulty: 'Easy' | 'Medium' | 'Hard'; tags: string[]; exam?: string; year?: number; marks: number; published: boolean; practiceStatus?: 'unattempted' | 'attempted' | 'solved' }
export type Progress = { attempted: number; solved: number; rating: number; points: number; streak: number; accuracy: number; focusMinutes: number; subjects: { subject: string; total: number; attempted: number; solved: number }[] }
export type Profile = { userId: string; fullName: string; username: string; email: string; avatarUrl?: string|null; phoneNumber?: string|null; college?: string|null; course?: string|null; branch?: string|null; year?: string|null; graduationYear?: number|null; skills: string[]; programmingLanguages: string[]; interests: string[]; careerGoal?: string|null; preferredJobRole?: string|null; learningGoals?: string|null; skillLevel?: string|null; targetCompanies: string[]; profileCompletion: number }
