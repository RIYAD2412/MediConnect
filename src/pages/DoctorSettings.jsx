
import { useEffect, useState } from 'react'
import api from '../lib/api'
import { useAuth } from '../context/AuthContext'

const days = [
  ['Sunday', 0],
  ['Monday', 1],
  ['Tuesday', 2],
  ['Wednesday', 3],
  ['Thursday', 4],
  ['Friday', 5],
  ['Saturday', 6],
]

export default function DoctorSettings() {
  const { user } = useAuth()
  const [profile, setProfile] = useState(user?.doctorProfile || {})
  const [schedules, setSchedules] = useState([])
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (profile.id) {
      api.get(`/doctors/${profile.id}/availability`)
        .then(({ data }) => {
          // Existing availability will be loaded here if needed
          console.log('Availability loaded:', data)
        })
        .catch(error => {
          console.error('Availability loading error:', error)
        })
    }
  }, [profile.id])

  const saveProfile = async (e) => {
    e.preventDefault()
    setSaving(true)
    setMessage('')

    try {
      const { data } = await api.put('/doctors/me/profile', profile)
      setProfile(data.doctorProfile)
      setMessage('Profile updated successfully.')
    } catch (error) {
      console.error('Profile save error:', error)
      setMessage(error.response?.data?.message || error.message || 'Unable to update profile')
    } finally {
      setSaving(false)
    }
  }

  const saveAvailability = async () => {
    alert('Save button clicked')

    if (schedules.length === 0) {
      setMessage('Please select at least one day.')
      return
    }

    setSaving(true)
    setMessage('Saving availability...')

    try {
      const { data } = await api.put('/doctors/me/availability', {
        schedules,
      })

      setMessage('Availability updated and slots generated successfully.')
      console.log('Availability saved:', data)
    } catch (error) {
      console.error('Availability save error:', error)
      setMessage(
        error.response?.data?.message ||
        error.message ||
        'Unable to update availability'
      )
    } finally {
      setSaving(false)
    }
  }

  const toggleDay = (day) => {
    setSchedules(current =>
      current.some(schedule => schedule.dayOfWeek === day)
        ? current.filter(schedule => schedule.dayOfWeek !== day)
        : [
            ...current,
            {
              dayOfWeek: day,
              startTime: '09:00',
              endTime: '13:00',
              slotDuration: 30,
            },
          ]
    )
  }

  const updateSchedule = (day, key, value) => {
    setSchedules(current =>
      current.map(schedule =>
        schedule.dayOfWeek === day
          ? {
              ...schedule,
              [key]: key === 'slotDuration' ? Number(value) : value,
            }
          : schedule
      )
    )
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <p className="text-sm font-bold text-teal-600">
        Doctor workspace
      </p>

      <h1 className="mt-1 text-3xl font-bold">
        Profile & availability
      </h1>

      {message && (
        <div className="mt-6 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm">
          {message}
        </div>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-2">

        <form
          onSubmit={saveProfile}
          className="rounded-2xl border border-slate-200 bg-white p-6"
        >
          <h2 className="font-bold">Professional profile</h2>

          <div className="mt-5 space-y-4">
            <Setting
              label="Specialization"
              value={profile.specialization || ''}
              onChange={v => setProfile({ ...profile, specialization: v })}
            />

            <Setting
              label="Qualifications"
              value={profile.qualifications || ''}
              onChange={v => setProfile({ ...profile, qualifications: v })}
            />

            <Setting
              label="Hospital"
              value={profile.hospital || ''}
              onChange={v => setProfile({ ...profile, hospital: v })}
            />

            <Setting
              label="Clinic address"
              value={profile.clinicAddress || ''}
              onChange={v => setProfile({ ...profile, clinicAddress: v })}
            />

            <Setting
              label="Consultation fee"
              type="number"
              value={profile.consultationFee ?? ''}
              onChange={v => setProfile({ ...profile, consultationFee: v })}
            />

            <label className="block text-sm font-bold">
              Bio
              <textarea
                value={profile.bio || ''}
                onChange={e => setProfile({ ...profile, bio: e.target.value })}
                className="mt-2 h-24 w-full resize-none rounded-lg border border-slate-200 p-3 font-normal outline-none focus:border-teal-500"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="mt-5 h-11 w-full rounded-lg bg-teal-600 text-sm font-bold text-white disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save profile'}
          </button>
        </form>

        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-bold">Weekly availability</h2>

          <p className="mt-1 text-sm text-slate-500">
            Times are in Asia/Dhaka
          </p>

          <div className="mt-5 space-y-3">
            {days.map(([label, day]) => {
              const schedule = schedules.find(
                item => item.dayOfWeek === day
              )

              return (
                <div
                  key={day}
                  className="rounded-xl border border-slate-200 p-3"
                >
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => toggleDay(day)}
                      className="font-bold"
                    >
                      {label}
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleDay(day)}
                      className={`h-5 w-9 rounded-full p-0.5 ${
                        schedule ? 'bg-teal-600' : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`block h-4 w-4 rounded-full bg-white transition ${
                          schedule ? 'translate-x-4' : ''
                        }`}
                      />
                    </button>
                  </div>

                  {schedule && (
                    <div className="mt-3 grid grid-cols-3 gap-2">
                      <input
                        type="time"
                        value={schedule.startTime}
                        onChange={e =>
                          updateSchedule(day, 'startTime', e.target.value)
                        }
                        className="h-10 rounded-lg border px-2 text-sm"
                      />

                      <input
                        type="time"
                        value={schedule.endTime}
                        onChange={e =>
                          updateSchedule(day, 'endTime', e.target.value)
                        }
                        className="h-10 rounded-lg border px-2 text-sm"
                      />

                      <select
                        value={schedule.slotDuration}
                        onChange={e =>
                          updateSchedule(day, 'slotDuration', e.target.value)
                        }
                        className="h-10 rounded-lg border px-2 text-sm"
                      >
                        <option value="15">15 min</option>
                        <option value="30">30 min</option>
                        <option value="45">45 min</option>
                        <option value="60">60 min</option>
                      </select>
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          <button
            type="button"
            onClick={saveAvailability}
            disabled={saving}
            className="mt-5 h-11 w-full rounded-lg bg-teal-600 text-sm font-bold text-white disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save availability'}
          </button>
        </div>
      </div>
    </div>
  )
}

function Setting({ label, type = 'text', value, onChange }) {
  return (
    <label className="block text-sm font-bold">
      {label}
      <input
        type={type}
        value={value}
        onChange={e => onChange(e.target.value)}
        className="mt-2 h-11 w-full rounded-lg border border-slate-200 px-3 font-normal outline-none focus:border-teal-500"
      />
    </label>
  )
}
