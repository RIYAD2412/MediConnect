
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Search, SlidersHorizontal, Stethoscope } from 'lucide-react'
import api from '../lib/api'

export default function Doctors() {
  const [params, setParams] = useSearchParams()
  const [doctors, setDoctors] = useState([])
  const [specializations, setSpecializations] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [q, setQ] = useState(params.get('q') || '')

  useEffect(() => {
    let active = true

    const loadDoctors = async () => {
      setLoading(true)
      setError('')

      const query = new URLSearchParams()
      if (params.get('q')) query.set('q', params.get('q'))
      if (params.get('specialization')) {
        query.set('specialization', params.get('specialization'))
      }

      try {
        const [doctorResponse, specialtyResponse] = await Promise.all([
          api.get(`/doctors?${query.toString()}`),
          api.get('/doctors/specializations'),
        ])

        if (active) {
          setDoctors(doctorResponse.data.doctors || [])
          setSpecializations(specialtyResponse.data.specializations || [])
        }
      } catch (error) {
        console.error('Doctor loading error:', error)
        if (active) {
          setError(error.response?.data?.message || error.message || 'Unable to load doctors')
          setDoctors([])
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    loadDoctors()

    return () => {
      active = false
    }
  }, [params])

  const search = (event) => {
    event.preventDefault()
    const next = new URLSearchParams(params)
    q ? next.set('q', q) : next.delete('q')
    setParams(next)
  }

  const specialization = (value) => {
    const next = new URLSearchParams(params)
    value ? next.set('specialization', value) : next.delete('specialization')
    setParams(next)
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="rounded-3xl bg-slate-950 px-6 py-10 text-white sm:px-10">
        <p className="text-sm font-bold uppercase tracking-widest text-teal-300">
          Care directory
        </p>

        <h1 className="mt-2 text-3xl font-bold sm:text-4xl">
          Find the right doctor
        </h1>

        <form onSubmit={search} className="mt-7 flex max-w-2xl flex-col gap-3 sm:flex-row">
          <div className="flex flex-1 items-center gap-3 rounded-lg bg-white px-4 text-slate-900">
            <Search size={18} className="text-slate-400" />
            <input
              value={q}
              onChange={e => setQ(e.target.value)}
              className="h-12 w-full outline-none"
              placeholder="Doctor, specialty or hospital"
            />
          </div>

          <button className="h-12 rounded-lg bg-teal-500 px-6 font-bold hover:bg-teal-400">
            Search
          </button>
        </form>
      </div>

      <div className="mt-8 flex flex-col gap-8 lg:flex-row">
        <aside className="w-full shrink-0 lg:w-56">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-2 font-bold">
              <SlidersHorizontal size={17} />
              Specialties
            </div>

            <button
              onClick={() => specialization('')}
              className={`mt-4 block w-full rounded-lg px-3 py-2 text-left text-sm ${
                !params.get('specialization')
                  ? 'bg-teal-50 font-bold text-teal-700'
                  : 'hover:bg-slate-50'
              }`}
            >
              All specialties
            </button>

            {specializations.map(s => (
              <button
                key={s}
                onClick={() => specialization(s)}
                className={`mt-1 block w-full rounded-lg px-3 py-2 text-left text-sm ${
                  params.get('specialization') === s
                    ? 'bg-teal-50 font-bold text-teal-700'
                    : 'hover:bg-slate-50'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </aside>

        <div className="flex-1">
          <p className="mb-4 text-sm text-slate-500">
            {loading ? 'Searching…' : `${doctors.length} doctor(s) found`}
          </p>

          {error && (
            <div className="mb-4 rounded-lg bg-rose-50 p-4 text-sm text-rose-700">
              {error}
            </div>
          )}

          {loading ? (
            <div className="grid gap-4 md:grid-cols-2">
              {[1, 2, 3, 4].map(i => (
                <div key={i} className="h-52 animate-pulse rounded-2xl bg-slate-200" />
              ))}
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {doctors.map(d => (
                <article
                  key={d.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-teal-200 hover:shadow-lg"
                >
                  <div className="flex gap-4">
                    <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-teal-50 text-teal-700">
                      <Stethoscope size={28} />
                    </span>

                    <div>
                      <h2 className="text-lg font-bold">{d.name}</h2>
                      <p className="text-sm font-semibold text-teal-700">
                        {d.doctorProfile?.specialization}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {d.doctorProfile?.hospital}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 grid grid-cols-3 border-y border-slate-100 py-3 text-center text-xs">
                    <div>
                      <b className="block text-sm">
                        {d.doctorProfile?.experienceYears} yrs
                      </b>
                      Experience
                    </div>
                    <div>
                      <b className="block text-sm">
                        ★ {Number(d.doctorProfile?.rating || 0).toFixed(1)}
                      </b>
                      Rating
                    </div>
                    <div>
                      <b className="block text-sm">
                        ৳{d.doctorProfile?.consultationFee}
                      </b>
                      Consultation
                    </div>
                  </div>

                  <Link
                    to={`/doctors/${d.id}`}
                    className="mt-4 flex h-11 items-center justify-center rounded-lg border border-teal-600 font-bold text-teal-700 hover:bg-teal-600 hover:text-white"
                  >
                    View profile & availability
                  </Link>
                </article>
              ))}
            </div>
          )}

          {!loading && !error && !doctors.length && (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <Stethoscope className="mx-auto text-slate-300" />
              <h2 className="mt-3 font-bold">
                No doctors match this search
              </h2>
              <button
                onClick={() => {
                  setParams({})
                  setQ('')
                }}
                className="mt-3 text-sm font-bold text-teal-700"
              >
                Clear filters
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
