import { auth } from './firebase'

const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

async function request(method, path, body) {
  const headers = {
    'Content-Type': 'application/json',
  }

  const currentUser = auth.currentUser

  if (currentUser) {
    const token = await currentUser.getIdToken()
    headers.Authorization = `Bearer ${token}`
  }

  const options = { method, headers }

  if (body !== undefined) {
    options.body = JSON.stringify(body)
  }

  let response

  try {
    response = await fetch(`${API_BASE_URL}${path}`, options)
  } catch {
    throw new Error(
      'Backend connection failed. Please check whether the server is running.'
    )
  }

  let data = {}

  try {
    data = await response.json()
  } catch {
    data = {}
  }

  if (!response.ok) {
    const error = new Error(
      data.message || 'Something went wrong with the API request.'
    )
    error.response = { status: response.status, data }
    throw error
  }

  return { data, status: response.status }
}

const api = {
  get(path) {
    return request('GET', path)
  },
  post(path, body) {
    return request('POST', path, body)
  },
  put(path, body) {
    return request('PUT', path, body)
  },
  patch(path, body) {
    return request('PATCH', path, body)
  },
}

export default api