
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { BadgeCheck, CalendarDays, Clock3, MapPin, Stethoscope } from 'lucide-react'
import api from '../lib/api'
import { useAuth } from '../context/AuthContext'

export default function DoctorProfile() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()

  const [doctor, setDoctor] = useState(null)
  const [slots, setSlots] = useState([])
  const [selected, setSelected] = useState(null)
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true

    async function loadDoctor() {
      setLoading(true)
      setError('')

      try {
        const [doctorResponse, availabilityResponse] = await Promise.all([
          api.get(`/doctors/${id}`),
          api.get(`/doctors/${id}/availability`),
        ])

        if (!active) return

        setDoctor(doctorResponse.data.doctor)
        setSlots(availabilityResponse.data.slots || [])
      } catch (e) {
        if (!active) return
        setError(e.response?.data?.message || 'Unable to load doctor')
      } finally {
        if (active) setLoading(false)
      }
    }

    loadDoctor()

    return () => {
      active = false
    }
  }, [id])

  const availableSlots = slots.filter(s => s.status === 'AVAILABLE')

  const grouped = useMemo(() => {
    const groups = {}

    availableSlots.forEach(slot => {
      const date = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Dhaka',
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      }).format(new Date(slot.startTime))

      if (!groups[date]) groups[date] = []
      groups[date].push(slot)
    })

    return groups
  }, [availableSlots])

  const book = async () => {
    setError('')
    setSuccess('')

    if (!user) {
      navigate('/login', {
        state: { from: { pathname: `/doctors/${id}` } },
      })
      return
    }

    if (user.role !== 'PATIENT') {
      setError('Please sign in with a patient account to book.')
      return
    }

    if (!selected) {
      setError('Choose an available time slot.')
      return
    }

    try {
      await api.post('/appointments', {
        doctorId: id,
        slotId: selected,
        reason,
      })

      setSuccess('Appointment request submitted successfully.')
      setSelected(null)

      const { data } = await api.get(`/doctors/${id}/availability`)
      setSlots(data.slots || [])
    } catch (e) {
      setError(e.response?.data?.message || 'Unable to book appointment')
    }
  }

  if (loading) {
    return (
      <div className="grid min-h-[60vh] place-items-center text-slate-500">
        Loading profile…
      </div>
    )
  }

  if (!doctor || !doctor.doctorProfile) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="text-2xl font-bold">Doctor not found</h1>
        {error && <p className="mt-3 text-rose-600">{error}</p>}
      </div>
    )
  }

  const profile = doctor.doctorProfile

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
        <div>
          <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
            <div className="flex flex-col gap-6 sm:flex-row">
              <span className="grid h-28 w-28 shrink-0 place-items-center rounded-3xl bg-teal-50 text-teal-700">
                <Stethoscope size={52} />
              </span>

              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-3xl font-bold">{doctor.name}</h1>
                  {profile.verified && (
                    <BadgeCheck className="text-teal-600" size={22} />
                  )}
                </div>

                <p className="mt-2 text-lg font-semibold text-teal-700">
                  {profile.specialization}
                </p>
                <p className="mt-1 text-slate-600">{profile.qualifications}</p>

                <div className="mt-4 flex flex-wrap gap-4 text-sm text-slate-600">
                  <span>
                    ★ <b className="text-slate-900">
                      {Number(profile.rating || 0).toFixed(1)}
                    </b> ({profile.reviewCount || 0} reviews)
                  </span>
                  <span>{profile.experienceYears} years experience</span>
                  <span className="font-bold text-slate-900">
                    ৳{profile.consultationFee} consultation
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-8 border-t border-slate-100 pt-6">
              <h2 className="font-bold">About</h2>
              <p className="mt-3 leading-7 text-slate-600">
                {profile.bio || 'No information provided.'}
              </p>

              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs font-bold uppercase text-slate-400">
                    Hospital
                  </p>
                  <p className="mt-2 font-semibold">
                    {profile.hospital || 'Not provided'}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs font-bold uppercase text-slate-400">
                    Clinic
                  </p>
                  <p className="mt-2 flex items-center gap-2 font-semibold">
                    <MapPin size={15} className="text-teal-600" />
                    {profile.clinicAddress || 'Not provided'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <aside className="h-fit rounded-3xl border border-slate-200 bg-white p-5 shadow-xl shadow-slate-200/40 lg:sticky lg:top-24">
          <div className="flex items-center gap-2">
            <CalendarDays className="text-teal-600" />
            <h2 className="font-bold">Select an appointment time</h2>
          </div>

          <p className="mt-1 text-xs text-slate-500">
            Times shown in Asia/Dhaka (BST)
          </p>

          {error && (
            <div className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {error}
            </div>
          )}

          {success && (
            <div className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
              {success}
            </div>
          )}

          <div className="mt-5 max-h-72 space-y-5 overflow-y-auto pr-1">
            {Object.entries(grouped).map(([date, daySlots]) => (
              <div key={date}>
                <p className="mb-2 text-sm font-bold">{date}</p>

                <div className="grid grid-cols-2 gap-2">
                  {daySlots.map(slot => (
                    <button
                      key={slot.id}
                      onClick={() => setSelected(slot.id)}
                      className={`flex h-10 items-center justify-center gap-1.5 rounded-lg border text-sm font-semibold ${
                        selected === slot.id
                          ? 'border-teal-600 bg-teal-600 text-white'
                          : 'border-slate-200 hover:border-teal-300'
                      }`}
                    >
                      <Clock3 size={14} />
                      {new Intl.DateTimeFormat('en-GB', {
                        timeZone: 'Asia/Dhaka',
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: false,
                      }).format(new Date(slot.startTime))}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {!availableSlots.length && (
            <p className="mt-5 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
              No open slots are available.
            </p>
          )}

          <textarea
            value={reason}
            onChange={e => setReason(e.target.value)}
            placeholder="Reason for visit (optional)"
            className="mt-5 h-20 w-full resize-none rounded-lg border border-slate-200 p-3 text-sm outline-none focus:border-teal-500"
          />

          <button
            onClick={book}
            className="mt-3 h-12 w-full rounded-lg bg-teal-600 font-bold text-white hover:bg-teal-700"
          >
            Request appointment
          </button>
        </aside>
      </div>
    </div>
  )
}
