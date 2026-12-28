
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { HeartPulse, LockKeyhole, UserRound } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function Login() {
  const { login, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [form, setForm] = useState({
    email: '',
    password: '',
    role: 'PATIENT',
  })

  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setBusy(true)

    try {
      const loggedInUser = await login({
        email: form.email,
        password: form.password,
      })

      if (loggedInUser?.role !== form.role) {
        await logout()
        throw new Error(
          `This account is not registered as a ${form.role.toLowerCase()}. Please select the correct role.`
        )
      }

      navigate(
        location.state?.from?.pathname || '/dashboard',
        { replace: true }
      )
    } catch (e) {
      setError(
        e.response?.data?.message ||
        e.message ||
        'Unable to sign in'
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid min-h-[calc(100vh-4rem)] place-items-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-teal-600 text-white">
            <HeartPulse />
          </div>

          <h1 className="mt-5 text-3xl font-bold">Welcome back</h1>
          <p className="mt-2 text-slate-500">
            Sign in to manage your appointments
          </p>
        </div>

        <form
          onSubmit={submit}
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-200/50 sm:p-8"
        >
          {error && (
            <div className="mb-5 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {error}
            </div>
          )}

          <label className="text-sm font-bold">Sign in as</label>

          <div className="mt-2 mb-5 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setForm({ ...form, role: 'PATIENT' })}
              className={`flex h-12 items-center justify-center gap-2 rounded-lg border font-semibold ${
                form.role === 'PATIENT'
                  ? 'border-teal-600 bg-teal-50 text-teal-700'
                  : 'border-slate-200 text-slate-600'
              }`}
            >
              <UserRound size={18} />
              Patient
            </button>

            <button
              type="button"
              onClick={() => setForm({ ...form, role: 'DOCTOR' })}
              className={`flex h-12 items-center justify-center gap-2 rounded-lg border font-semibold ${
                form.role === 'DOCTOR'
                  ? 'border-teal-600 bg-teal-50 text-teal-700'
                  : 'border-slate-200 text-slate-600'
              }`}
            >
              <HeartPulse size={18} />
              Doctor
            </button>
          </div>

          <label className="text-sm font-bold">Email address</label>

          <input
            type="email"
            required
            value={form.email}
            onChange={e =>
              setForm({ ...form, email: e.target.value })
            }
            className="mt-2 mb-5 h-12 w-full rounded-lg border border-slate-200 px-3 outline-none focus:border-teal-500"
            placeholder="you@example.com"
          />

          <label className="text-sm font-bold">Password</label>

          <div className="mt-2 flex h-12 items-center rounded-lg border border-slate-200 px-3 focus-within:border-teal-500">
            <LockKeyhole size={17} className="mr-2 text-slate-400" />

            <input
              type="password"
              required
              value={form.password}
              onChange={e =>
                setForm({ ...form, password: e.target.value })
              }
              className="h-full flex-1 outline-none"
              placeholder="Your password"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="mt-6 h-12 w-full rounded-lg bg-teal-600 font-bold text-white hover:bg-teal-700 disabled:opacity-60"
          >
            {busy ? 'Signing in…' : 'Sign in'}
          </button>

          <p className="mt-5 text-center text-sm text-slate-500">
            New to MediConnect?{' '}
            <Link
              to="/register"
              className="font-bold text-teal-700"
            >
              Create account
            </Link>
          </p>
        </form>
      </div>
    </div>
  )
}
