import { useEffect } from 'react'
import { useAuthStore } from '@/stores/authStore'
import { useHistoryStore } from '@/stores/historyStore'
import { AppLayout } from '@/components/layout/AppLayout'
import { LoginForm } from '@/components/auth/LoginForm'

function App() {
  const { token, initAuth } = useAuthStore()
  const undoStackLength = useHistoryStore((s) => s.undoStack.length)

  useEffect(() => {
    initAuth()
  }, [initAuth])

  // Warn before leaving if there are unsaved edits
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (undoStackLength > 0) {
        e.preventDefault()
      }
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [undoStackLength])

  if (!token) {
    return <LoginForm />
  }

  return <AppLayout />
}

export default App
