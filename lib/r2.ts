import { AwsClient } from 'aws4fetch'

const r2 = new AwsClient({
  accessKeyId: process.env.CLOUDFLARE_R2_ACCESS_KEY_ID!,
  secretAccessKey: process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY!,
  region: 'auto',
  service: 's3',
})

const BUCKET = process.env.CLOUDFLARE_R2_BUCKET_NAME!
const ACCOUNT_ID = process.env.CLOUDFLARE_R2_ACCOUNT_ID!
const PUBLIC_URL = process.env.CLOUDFLARE_R2_PUBLIC_URL!

function endpointUrl(key: string) {
  return `https://${ACCOUNT_ID}.r2.cloudflarestorage.com/${BUCKET}/${key}`
}

export async function uploadToR2(
  key: string,
  body: Blob | ArrayBuffer,
  contentType: string,
): Promise<string> {
  const url = endpointUrl(key)

  // aws4fetch expects a BodyInit — convert ArrayBuffer to Blob for compatibility
  const blob = body instanceof Blob ? body : new Blob([body], { type: contentType })

  const response = await r2.fetch(url, {
    method: 'PUT',
    body: blob,
    headers: { 'Content-Type': contentType },
  })

  if (!response.ok) {
    const text = await response.text()
    throw new Error(`R2 upload failed (${response.status}): ${text}`)
  }

  return `${PUBLIC_URL}/${key}`
}

export async function deleteFromR2(key: string): Promise<void> {
  const url = endpointUrl(key)
  const response = await r2.fetch(url, { method: 'DELETE' })
  if (!response.ok && response.status !== 404) {
    throw new Error(`R2 delete failed (${response.status})`)
  }
}

export function sessionAudioKey(userId: string, sessionId: string, ext: string = 'webm') {
  return `sessions/${userId}/${sessionId}.${ext}`
}

export function exerciseAudioKey(exerciseId: string) {
  return `exercises/${exerciseId}.mp3`
}
