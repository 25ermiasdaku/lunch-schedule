'use client'

import { useState, useEffect, useCallback } from 'react'
import { Loader2 } from 'lucide-react'
import { api, type SessionUser } from '@/lib/api'
import { LoginPage } from '@/components/lunch/LoginPage'
import { AdminDashboard } from '@/components/lunch/AdminDashboard'
import { MemberDashboard } from '@/components/lunch/MemberDashboard'

export default function Home() {
  const [user, setUser] = useState<SessionUser | null>(null)
  const [loading, setLoading] = useState(true)

  const checkSession = useCallback(async () => {
    try {
      const data = await api.me()
      setUser(data.user)
    } catch {
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    checkSession()
  }, [checkSession])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-lunch-gradient">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin text-amber-500 mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">Loading Lunch Schedule...</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return <LoginPage onSuccess={checkSession} />
  }

  if (user.role === 'admin') {
    return <AdminDashboard onLogout={checkSession} />
  }

  return <MemberDashboard onLogout={checkSession} />
}
