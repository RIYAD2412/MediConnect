
import { createContext, useContext, useEffect, useState } from 'react'
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth'

import api from '../lib/api'
import { auth } from '../lib/firebase'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setUser(null)
        setLoading(false)
        return
      }

      try {
        const response = await api.get('/auth/me')
        setUser(response.data.user)
      } catch (error) {
        console.error('Backend profile loading failed:', error)
        setUser(null)
      } finally {
        setLoading(false)
      }
    })

    return unsubscribe
  }, [])

  const login = async (credentials) => {
    const result = await signInWithEmailAndPassword(
      auth,
      credentials.email,
      credentials.password
    )

    const response = await api.get('/auth/me')
    setUser(response.data.user)

    return response.data.user
  }

  const register = async (payload) => {
    const currentEmail = auth.currentUser?.email?.toLowerCase()
    let firebaseUser = auth.currentUser

    if (currentEmail !== payload.email.toLowerCase()) {
      const credential = await createUserWithEmailAndPassword(
        auth,
        payload.email,
        payload.password
      )
      firebaseUser = credential.user
    }

    const {
      password,
      ...profile
    } = payload

    const response = await api.post('/auth/register', profile)

    setUser(response.data.user)
    return response.data.user
  }

  const registerWithGoogle = async (profile) => {
    const result = await signInWithPopup(
      auth,
      new GoogleAuthProvider()
    )

    const firebaseUser = result.user
    const name =
      firebaseUser.displayName ||
      firebaseUser.email?.split('@')[0]

    if (!name) {
      throw new Error('Google account name is required.')
    }

    const {
      password,
      ...profileDetails
    } = profile

    const response = await api.post('/auth/register', {
      ...profileDetails,
      name,
    })

    setUser(response.data.user)
    return response.data.user
  }

  const logout = async () => {
    await signOut(auth)
    setUser(null)
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        registerWithGoogle,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
