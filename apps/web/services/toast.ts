export type ToastTone = 'info' | 'success' | 'warning' | 'error'

export type ToastPayload = {
  id?: string
  title: string
  description?: string
  tone?: ToastTone
  durationMs?: number
}

const TOAST_EVENT = 'merlin:toast'

const createId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `toast_${Date.now()}_${Math.random().toString(16).slice(2)}`

const asString = (value: unknown) => {
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return ''
}

const extractDetails = (details: any) => {
  if (!details) return ''
  if (typeof details === 'string') return details
  if (Array.isArray(details)) {
    const first = details[0]
    return asString(first?.message || first?.path?.join?.('.') || '')
  }
  if (Array.isArray(details?.errors)) {
    const first = details.errors[0]
    return asString(first?.message || first?.path?.join?.('.') || '')
  }
  if (typeof details === 'object') {
    return asString(details.message || details.error || details.reason || '')
  }
  return ''
}

export const showToast = (toast: ToastPayload) => {
  if (typeof window === 'undefined') return
  window.dispatchEvent(
    new CustomEvent<ToastPayload>(TOAST_EVENT, {
      detail: { ...toast, id: toast.id || createId() },
    }),
  )
}

export const showErrorToast = (error: unknown, description = 'Action could not be completed') => {
  const rawTitle =
    error instanceof Error
      ? error.message
      : asString((error as { message?: unknown })?.message);
  showToast({ title: rawTitle || description, description, tone: 'error' })
}

export const showApiErrorToast = (error: unknown, fallback = 'Action could not be completed') => {
  const rawTitle =
    error instanceof Error
      ? error.message
      : asString((error as { message?: unknown })?.message);
  const genericTitle = !rawTitle || /^(error|failed|request failed|bad request)$/i.test(rawTitle)
  const title = genericTitle ? fallback : rawTitle
  const description = extractDetails((error as { details?: unknown })?.details);
  showErrorToast(title, description || (genericTitle ? undefined : rawTitle))
}

export const toastEventName = TOAST_EVENT
