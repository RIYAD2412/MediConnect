import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { HeartPulse } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function Register() {
  const { register, registerWithGoogle } = useAuth()
  const navigate = useNavigate()
  const [role, setRole] = useState('PATIENT')
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', specialization: '', qualifications: '', experienceYears: '', consultationFee: '', hospital: '', clinicAddress: '', bio: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const update = event => setForm({ ...form, [event.target.name]: event.target.value })

  const submit = async event => {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      await register({ ...form, role })
      navigate('/dashboard')
    } catch (error) {
      setError(error.response?.data?.message || error.message || 'Unable to create account')
    } finally {
      setBusy(false)
    }
  }

  const submitWithGoogle = async () => {
    setError('')
    if (role === 'DOCTOR') {
      const doctorFields = ['specialization', 'qualifications', 'experienceYears', 'consultationFee', 'hospital', 'clinicAddress', 'bio']
      if (doctorFields.some(field => !form[field].trim())) {
        setError('Complete the professional information to register as a doctor with Google.')
        return
      }
    }
    setBusy(true)
    try {
      await registerWithGoogle({ ...form, role })
      navigate('/dashboard')
    } catch (error) {
      setError(error.response?.data?.message || error.message || 'Unable to create account with Google')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <div className="mb-7 text-center">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-teal-600 text-white"><HeartPulse /></div>
        <h1 className="mt-5 text-3xl font-bold">Create your account</h1>
        <p className="mt-2 text-slate-500">Join MediConnect as a patient or doctor</p>
      </div>
      <form onSubmit={submit} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-200/50 sm:p-8">
        {error && <div className="mb-5 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>}
        <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1">
          <button type="button" onClick={() => setRole('PATIENT')} className={`h-11 rounded-lg text-sm font-bold ${role === 'PATIENT' ? 'bg-white shadow text-teal-700' : 'text-slate-500'}`}>Patient</button>
          <button type="button" onClick={() => setRole('DOCTOR')} className={`h-11 rounded-lg text-sm font-bold ${role === 'DOCTOR' ? 'bg-white shadow text-teal-700' : 'text-slate-500'}`}>Doctor</button>
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <Field label="Full name" name="name" value={form.name} onChange={update} required />
          <Field label="Email address" name="email" type="email" value={form.email} onChange={update} required />
          <Field label="Phone number" name="phone" value={form.phone} onChange={update} />
          <Field label="Password (8+ characters)" name="password" type="password" value={form.password} onChange={update} required />
        </div>
        {role === 'DOCTOR' && (
          <div className="mt-6 border-t border-slate-100 pt-6">
            <h2 className="mb-4 font-bold">Professional information</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Specialization" name="specialization" value={form.specialization} onChange={update} required />
              <Field label="Qualifications" name="qualifications" value={form.qualifications} onChange={update} required />
              <Field label="Experience years" name="experienceYears" type="number" value={form.experienceYears} onChange={update} required />
              <Field label="Consultation fee (৳)" name="consultationFee" type="number" value={form.consultationFee} onChange={update} required />
              <Field label="Hospital" name="hospital" value={form.hospital} onChange={update} required />
              <Field label="Clinic address" name="clinicAddress" value={form.clinicAddress} onChange={update} required />
              <div className="sm:col-span-2">
                <label className="text-sm font-bold">Professional bio</label>
                <textarea name="bio" value={form.bio} onChange={update} required className="mt-2 h-24 w-full resize-none rounded-lg border border-slate-200 p-3 outline-none focus:border-teal-500" />
              </div>
            </div>
          </div>
        )}
        <button disabled={busy} className="mt-6 h-12 w-full rounded-lg bg-teal-600 font-bold text-white hover:bg-teal-700 disabled:opacity-60">
          {busy ? 'Creating account…' : 'Create account'}
        </button>
        <div className="my-5 flex items-center gap-3 text-xs font-medium uppercase tracking-wide text-slate-400">
          <span className="h-px flex-1 bg-slate-200" />
          or
          <span className="h-px flex-1 bg-slate-200" />
        </div>
        <button
          type="button"
          onClick={submitWithGoogle}
          disabled={busy}
          className="flex h-12 w-full items-center justify-center gap-3 rounded-lg border border-slate-300 bg-white font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          <span aria-hidden="true" className="text-lg font-bold text-blue-600">G</span>
          {busy ? 'Connecting…' : 'Continue with Google'}
        </button>
        <p className="mt-5 text-center text-sm text-slate-500">Already have an account? <Link to="/login" className="font-bold text-teal-700">Sign in</Link></p>
      </form>
    </div>
  )
}

function Field({ label, ...props }) {
  return <div><label className="text-sm font-bold">{label}</label><input {...props} className="mt-2 h-12 w-full rounded-lg border border-slate-200 px-3 outline-none focus:border-teal-500" /></div>
}
