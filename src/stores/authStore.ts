import { create } from 'zustand'
import apiClient from '@/api/client'

interface User {
  id: number
  name: string
  email: string
  role: 'admin' | 'editor' | 'viewer'
}

interface AuthState {
  user: User | null
  token: string | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (name: string, email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  fetchUser: () => Promise<void>
  initAuth: () => void
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  token: localStorage.getItem('auth_token'),
  loading: false,

  initAuth: () => {
    const token = localStorage.getItem('auth_token')
    if (token) {
      set({ token })
      get().fetchUser()
    }
  },

  login: async (email, password) => {
    set({ loading: true })
    const { data } = await apiClient.post('/login', { email, password })
    localStorage.setItem('auth_token', data.token)
    set({ user: data.user, token: data.token, loading: false })
  },

  register: async (name, email, password) => {
    set({ loading: true })
    const { data } = await apiClient.post('/register', {
      name,
      email,
      password,
      password_confirmation: password,
    })
    localStorage.setItem('auth_token', data.token)
    set({ user: data.user, token: data.token, loading: false })
  },

  logout: async () => {
    try {
      await apiClient.post('/logout')
    } catch {
      // ignore
    }
    localStorage.removeItem('auth_token')
    set({ user: null, token: null })
  },

  fetchUser: async () => {
    try {
      const { data } = await apiClient.get('/user')
      set({ user: data })
    } catch {
      localStorage.removeItem('auth_token')
      set({ user: null, token: null })
    }
  },
}))
