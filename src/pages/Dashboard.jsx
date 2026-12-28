
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  RotateCcw,
  XCircle,
} from 'lucide-react'
import api from '../lib/api'
import { useAuth } from '../context/AuthContext'

const statusStyle = {
  PENDING: 'bg-amber-50 text-amber-700',
  CONFIRMED: 'bg-teal-50 text-teal-700',
  COMPLETED: 'bg-blue-50 text-blue-700',
  CANCELLED: 'bg-slate-100 text-slate-600',
  REJECTED: 'bg-rose-50 text-rose-700',
}

export default function Dashboard() {
  const { user } = useAuth()

  const [appointments, setAppointments] = useState([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [rescheduling, setRescheduling] = useState(null)
  const [slots, setSlots] = useState([])
  const [selected, setSelected] = useState('')
  const [saving, setSaving] = useState(false)

  const load = async () => {
    try {
      const { data } = await api.get('/appointments')
      setAppointments(data.appointments || [])
    } catch (e) {
      setMessage(
        e.response?.data?.message || 'Unable to load appointments'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const action = async (id, type, note) => {
    setMessage('')
    setSaving(true)

    try {
      await api.post(
        `/appointments/${id}/${type}`,
        note ? { note } : {}
      )

      setMessage(
        `Appointment ${type === 'cancel' ? 'cancelled' : type === 'approve' ? 'approved' : type === 'reject' ? 'rejected' : 'completed'} successfully.`
      )

      await load()
    } catch (e) {
      setMessage(
        e.response?.data?.message || 'Action could not be completed'
      )
    } finally {
      setSaving(false)
    }
  }

  const beginReschedule = async (appointment) => {
    setMessage('')
    setRescheduling(appointment.id)
    setSelected('')
    setSlots([])

    try {
      const doctorId =
        user.role === 'DOCTOR'
          ? user.id
          : appointment.doctor?.id

      if (!doctorId) {
        throw new Error('Doctor information not found')
      }

      const { data } = await api.get(
        `/doctors/${doctorId}/availability`
      )

      setSlots(
        (data.slots || []).filter(
          slot => slot.status === 'AVAILABLE'
        )
      )
    } catch (e) {
      setMessage(
        e.response?.data?.message ||
        e.message ||
        'Unable to load availability'
      )
    }
  }

  const reschedule = async () => {
    if (!selected) {
      setMessage('Choose a new time slot')
      return
    }

    setSaving(true)
    setMessage('')

    try {
      await api.post(
        `/appointments/${rescheduling}/reschedule`,
        { slotId: selected }
      )

      setRescheduling(null)
      setSelected('')
      setSlots([])
      setMessage('Appointment rescheduled successfully.')

      await load()
    } catch (e) {
      setMessage(
        e.response?.data?.message || 'Unable to reschedule'
      )
    } finally {
      setSaving(false)
    }
  }

  const counts = {
    PENDING: 0,
    CONFIRMED: 0,
    COMPLETED: 0,
  }

  appointments.forEach(appointment => {
    if (counts[appointment.status] !== undefined) {
      counts[appointment.status]++
    }
  })

  if (!user) return null

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-bold text-teal-600">
            {user.role.charAt(0) +
              user.role.slice(1).toLowerCase()} workspace
          </p>

          <h1 className="mt-1 text-3xl font-bold">
            Hello, {user.name}
          </h1>
        </div>

        {user.role === 'PATIENT' && (
          <Link
            to="/doctors"
            className="rounded-lg bg-teal-600 px-5 py-3 text-sm font-bold text-white"
          >
            Book appointment
          </Link>
        )}
      </div>

      {message && (
        <div className="mt-6 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm">
          {message}
        </div>
      )}

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <Metric
          icon={<Clock3 />}
          label="Pending"
          value={counts.PENDING}
        />

        <Metric
          icon={<CheckCircle2 />}
          label="Confirmed"
          value={counts.CONFIRMED}
        />

        <Metric
          icon={<CalendarDays />}
          label="Completed"
          value={counts.COMPLETED}
        />
      </div>

      <div className="mt-8 rounded-2xl border border-slate-200 bg-white">

        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="font-bold">Appointments</h2>
        </div>

        {loading ? (
          <div className="p-8 text-center text-slate-500">
            Loading appointments…
          </div>
        ) : appointments.length ? (

          <div className="divide-y divide-slate-100">

            {appointments.map(appointment => {
              const person =
                user.role === 'PATIENT'
                  ? appointment.doctor
                  : appointment.patient

              const date = new Date(appointment.startTime)

              return (
                <div key={appointment.id} className="p-5">

                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

                    <div className="flex gap-4">

                      <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-700">
                        <CalendarDays size={21} />
                      </div>

                      <div>
                        <p className="font-bold">
                          {person?.name || 'User information unavailable'}
                        </p>

                        <p className="mt-1 text-sm text-slate-500">
                          {Number.isNaN(date.getTime())
                            ? 'Time unavailable'
                            : new Intl.DateTimeFormat('en-GB', {
                                timeZone: 'Asia/Dhaka',
                                weekday: 'long',
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                                hour12: false,
                              }).format(date)
                          }
                          {' '}· Asia/Dhaka
                        </p>

                        {appointment.reason && (
                          <p className="mt-1 text-sm text-slate-500">
                            Reason: {appointment.reason}
                          </p>
                        )}

                        <span
                          className={`mt-2 inline-block rounded-full px-2.5 py-1 text-xs font-bold ${
                            statusStyle[appointment.status] ||
                            'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {appointment.status}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">

                      {user.role === 'DOCTOR' &&
                        appointment.status === 'PENDING' && (
                          <>
                            <button
                              disabled={saving}
                              onClick={() =>
                                action(appointment.id, 'approve')
                              }
                              className="rounded-lg bg-teal-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
                            >
                              Approve
                            </button>

                            <button
                              disabled={saving}
                              onClick={() =>
                                action(appointment.id, 'reject')
                              }
                              className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700 disabled:opacity-50"
                            >
                              Reject
                            </button>
                          </>
                        )}

                      {user.role === 'DOCTOR' &&
                        appointment.status === 'CONFIRMED' && (
                          <button
                            disabled={saving}
                            onClick={() =>
                              action(appointment.id, 'complete')
                            }
                            className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
                          >
                            Mark completed
                          </button>
                        )}

                      {![
                        'CANCELLED',
                        'REJECTED',
                        'COMPLETED',
                      ].includes(appointment.status) && (
                        <>
                          <button
                            disabled={saving}
                            onClick={() =>
                              beginReschedule(appointment)
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold"
                          >
                            <RotateCcw size={13} />
                            Reschedule
                          </button>

                          <button
                            disabled={saving}
                            onClick={() =>
                              action(appointment.id, 'cancel')
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-rose-700"
                          >
                            <XCircle size={13} />
                            Cancel
                          </button>
                        </>
                      )}

                    </div>
                  </div>
                </div>
              )
            })}

          </div>

        ) : (
          <div className="p-10 text-center text-slate-500">
            <CalendarDays className="mx-auto text-slate-300" />
            <p className="mt-3">No appointments yet.</p>
          </div>
        )}

      </div>

      {rescheduling && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4">

          <div className="w-full max-w-lg rounded-2xl bg-white p-6">

            <h2 className="text-xl font-bold">
              Reschedule appointment
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Choose an available Asia/Dhaka time
            </p>

            <div className="mt-5 grid max-h-64 grid-cols-2 gap-2 overflow-y-auto">

              {slots.map(slot => {
                const date = new Date(slot.startTime)

                return (
                  <button
                    key={slot.id}
                    onClick={() => setSelected(slot.id)}
                    className={`rounded-lg border px-3 py-3 text-sm ${
                      selected === slot.id
                        ? 'border-teal-600 bg-teal-50 font-bold text-teal-700'
                        : 'border-slate-200'
                    }`}
                  >
                    {new Intl.DateTimeFormat('en-GB', {
                      timeZone: 'Asia/Dhaka',
                      weekday: 'short',
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                      hour12: false,
                    }).format(date)}
                  </button>
                )
              })}

            </div>

            {!slots.length && (
              <p className="mt-4 text-sm text-slate-500">
                No alternative slots available.
              </p>
            )}

            <div className="mt-6 flex justify-end gap-3">

              <button
                onClick={() => setRescheduling(null)}
                className="px-4 py-2 text-sm font-bold"
              >
                Close
              </button>

              <button
                disabled={saving || !selected}
                onClick={reschedule}
                className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
              >
                Confirm
              </button>

            </div>
          </div>
        </div>
      )}

    </div>
  )
}

function Metric({ icon, label, value }) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5">
      <span className="grid h-11 w-11 place-items-center rounded-xl bg-teal-50 text-teal-700">
        {icon}
      </span>

      <div>
        <p className="text-2xl font-bold">{value}</p>
        <p className="text-sm text-slate-500">{label}</p>
      </div>
    </div>
  )
}
