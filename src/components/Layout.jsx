
import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  Bell,
  CalendarDays,
  HeartPulse,
  Menu,
  UserRound,
  X,
  LogOut
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import api from '../lib/demoApi'

export default function Layout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [notifications, setNotifications] = useState([])

  useEffect(() => {
    if (!user) {
      setNotifications([])
      return
    }

    api.get('/notifications')
      .then(({ data }) => setNotifications(data.notifications || []))
      .catch(() => {})
  }, [user])

  const unread = notifications.filter(n => !n.isRead).length

  const signOut = async () => {
    try {
      await logout()
      setOpen(false)
      navigate('/login', { replace: true })
    } catch (error) {
      console.error('Logout failed:', error)
    }
  }

  const nav = user ? (
    <>
      <NavLink to="/doctors" className="nav-link">Find doctors</NavLink>
      <NavLink to="/dashboard" className="nav-link">Dashboard</NavLink>

      {user.role === 'DOCTOR' && (
        <NavLink to="/doctor/settings" className="nav-link">
          Profile & availability
        </NavLink>
      )}

      {user.role === 'ADMIN' && (
        <NavLink to="/admin" className="nav-link">Admin</NavLink>
      )}
    </>
  ) : (
    <>
      <NavLink to="/doctors" className="nav-link">Find doctors</NavLink>
      <a href="/#how-it-works" className="nav-link">How it works</a>
    </>
  )

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">

          <Link to="/" className="flex items-center gap-2 text-xl font-bold tracking-tight text-slate-950">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-teal-600 text-white">
              <HeartPulse size={21} />
            </span>
            Medi<span className="text-teal-600">Connect</span>
          </Link>

          <nav className="hidden items-center gap-6 md:flex">
            {nav}
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            {user ? (
              <>
                <Link
                  to="/notifications"
                  className="relative grid h-10 w-10 place-items-center rounded-full border border-slate-200 text-slate-600 hover:bg-slate-50"
                  aria-label="Notifications"
                >
                  <Bell size={18} />
                  {unread > 0 && (
                    <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-rose-500" />
                  )}
                </Link>

                <div className="flex items-center gap-2 rounded-full border border-slate-200 px-3 py-2 text-sm font-semibold">
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-teal-50 text-teal-700">
                    <UserRound size={15} />
                  </span>
                  {user.name?.split(' ')[0] || 'Account'}
                </div>

                <button
                  onClick={signOut}
                  className="flex items-center gap-2 rounded-lg bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-600 hover:bg-rose-100"
                >
                  <LogOut size={17} />
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="px-3 py-2 text-sm font-semibold">
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
                >
                  Create account
                </Link>
              </>
            )}
          </div>

          <button
            onClick={() => setOpen(!open)}
            className="grid h-10 w-10 place-items-center rounded-lg border md:hidden"
            aria-label="Toggle menu"
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {open && (
          <div className="border-t bg-white px-4 py-4 md:hidden">
            <div className="flex flex-col gap-3">
              {nav}

              {user ? (
                <>
                  <div className="border-t pt-3 text-sm font-semibold text-slate-600">
                    <UserRound size={16} className="mr-2 inline" />
                    {user.name}
                  </div>

                  <button
                    onClick={signOut}
                    className="flex items-center gap-2 text-left font-semibold text-rose-600"
                  >
                    <LogOut size={17} />
                    Logout
                  </button>
                </>
              ) : (
                <>
                  <Link to="/login">Sign in</Link>
                  <Link
                    to="/register"
                    className="rounded-lg bg-teal-600 px-4 py-3 text-center font-semibold text-white"
                  >
                    Create account
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main>
        <Outlet />
      </main>

      <footer className="mt-16 border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 text-sm text-slate-500 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
          <div className="flex items-center gap-2 font-semibold text-slate-700">
            <CalendarDays size={17} className="text-teal-600" />
            Asia/Dhaka appointment times
          </div>
          <p>© {new Date().getFullYear()} MediConnect. Secure appointment management.</p>
        </div>
      </footer>
    </div>
  )
}
