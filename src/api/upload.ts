export type UploadedImage = {
  id: number
  hash: string
  ext: string
  mime: string
  size: number
  url: string
  thumb200: string | null
  thumb400: string | null
  width: number
  height: number
  exif?: Record<string, unknown> | null
}

export async function uploadImage(
  file: File,
  purpose = 'content',
): Promise<UploadedImage> {
  const form = new FormData()
  form.append('file', file)
  form.append('purpose', purpose)
  const base = import.meta.env.VITE_API_BASE_URL ?? ''
  const response = await fetch(`${base}/api/v1/images/upload`, {
    method: 'POST',
    body: form,
    credentials: 'include',
  })
  if (!response.ok) throw new Error('图片上传失败')
  const payload = await response.json()
  const data = payload?.data as UploadedImage | undefined
  if (!data) throw new Error('图片上传失败')
  return data
}
