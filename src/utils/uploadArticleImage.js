const allowedImageTypes = new Set(['image/jpeg', 'image/png', 'image/webp'])
const maxImageSize = 5 * 1024 * 1024

export function uploadArticleImage(file, { token, title = '', altText = '', caption = '', onProgress = () => {} }) {
  if (!file) return Promise.reject(new Error('Choose an image to upload.'))
  if (!allowedImageTypes.has(file.type)) return Promise.reject(new Error('Choose a JPG, PNG, or WebP image.'))
  if (file.size > maxImageSize) return Promise.reject(new Error('Image must be 5 MB or smaller.'))

  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest()
    const formData = new FormData()
    formData.append('image', file)
    formData.append('title', title || file.name)
    formData.append('altText', altText)
    formData.append('caption', caption)

    request.open('POST', '/api/cms/media')
    request.setRequestHeader('Authorization', `Bearer ${token}`)
    request.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100))
    })
    request.addEventListener('load', () => {
      let data
      try {
        data = JSON.parse(request.responseText)
      } catch {
        reject(new Error('The image upload returned an invalid response.'))
        return
      }
      if (request.status < 200 || request.status >= 300) {
        reject(new Error(data.message || 'Image upload failed.'))
        return
      }
      if (!data.media?.url) {
        reject(new Error('The image upload did not return a media URL.'))
        return
      }
      onProgress(100)
      resolve(data.media)
    })
    request.addEventListener('error', () => reject(new Error('Image upload failed. Check your connection and try again.')))
    request.addEventListener('abort', () => reject(new Error('Image upload was cancelled.')))
    request.send(formData)
  })
}
