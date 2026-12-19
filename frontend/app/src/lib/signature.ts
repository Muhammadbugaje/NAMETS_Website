/** Exco profile signature client (private image lifecycle). */
import { get, post } from './api'

export type SignatureInk = 'navy' | 'black' | 'green'

export const SIGNATURE_INKS: { value: SignatureInk; label: string; hint: string; hex: string }[] = [
  { value: 'navy', label: 'Navy ink', hint: 'Classic blue-black', hex: '#17305e' },
  { value: 'black', label: 'Black ink', hint: 'Formal black', hex: '#1c1c1e' },
  { value: 'green', label: 'Green ink', hint: 'NAMETS green', hex: '#0f5132' },
]

export interface ExcoSignatureRecord {
  id: number
  source_kind: string
  source_name: string
  ink: string
  width: number
  height: number
  ink_ratio: number
  sha256: string
  is_active: boolean
  is_pending: boolean
  accepted_at: string | null
  retired_at: string | null
  created_at: string | null
  preview?: string
}

export interface SignatureState {
  active: ExcoSignatureRecord | null
  pending: ExcoSignatureRecord | null
  roles: string[]
  can_use?: boolean
}

export const apiSignatureState = () => get<SignatureState>('/profile/signature', true)

export const apiUploadSignature = (body: { data_url: string; ink?: string; filename?: string }) =>
  post<{ saved: boolean; signature: ExcoSignatureRecord; state: SignatureState }>(
    '/profile/signature/upload', body)

export const apiDrawSignature = (body: { data_url: string; ink?: string }) =>
  post<{ saved: boolean; signature: ExcoSignatureRecord; state: SignatureState }>(
    '/profile/signature/draw', body)

export const apiAcceptSignature = () =>
  post<{ saved: boolean; signature: ExcoSignatureRecord; state: SignatureState }>(
    '/profile/signature/accept', {})

export const apiDiscardSignature = () =>
  post<{ saved: boolean; discarded: boolean; state: SignatureState }>(
    '/profile/signature/discard', {})

export const apiRemoveSignature = () =>
  post<{ saved: boolean; removed: boolean; state: SignatureState }>(
    '/profile/signature/remove', {})
