
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BadgeCheck,
  CalendarCheck,
  Search,
  ShieldCheck,
  Stethoscope
} from 'lucide-react'
import api from '../lib/api'

export default function Home() {
  const [doctors, setDoctors] = useState([])
  const [stats, setStats] = useState(null)

  useEffect(() => {
    Promise.all([
      api.get('/doctors?limit=100'),
      api.get('/public/stats')
    ])
      .then(([doctorRes, statsRes]) => {
        setDoctors(doctorRes.data.doctors || [])
        setStats(statsRes.data)
      })
      .catch(error => {
        console.error('Home page data loading error:', error)
      })
  }, [])

  return (
    <>
      <section className="relative overflow-hidden bg-gradient-to-br from-teal-50 via-white to-cyan-50">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 md:grid-cols-[1.1fr_.9fr] md:py-24 lg:px-8">
          <div>
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-teal-200 bg-white px-3 py-1.5 text-sm font-semibold text-teal-700">
              <BadgeCheck size={16} />
              Verified medical professionals
            </div>

            <h1 className="text-4xl font-bold leading-tight tracking-tight text-slate-950 sm:text-5xl lg:text-6xl">
              Your health, <span className="text-teal-600">our priority.</span>
            </h1>

            <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600">
              Find the right specialist, choose a convenient time and manage every appointment in one secure place.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                to="/doctors"
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-600 px-6 py-3.5 font-semibold text-white shadow-lg shadow-teal-600/20 hover:bg-teal-700"
              >
                <Search size={18} />
                Find a doctor
              </Link>

              <Link
                to="/register"
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-6 py-3.5 font-semibold text-slate-800 hover:border-teal-300 hover:text-teal-700"
              >
                Create account <ArrowRight size={17} />
              </Link>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-md">
            <div className="absolute -inset-4 rounded-[2rem] bg-teal-200/40 blur-2xl" />

            <div className="relative overflow-hidden rounded-[2rem] border border-white bg-white p-5 shadow-2xl shadow-slate-300/40">
              <div className="rounded-2xl bg-slate-950 p-6 text-white">
                <p className="text-sm text-teal-300">Next appointment</p>
                <p className="mt-2 text-xl font-bold">Choose your specialist</p>

                <div className="mt-5 grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-white/10 p-3">
                    <CalendarCheck size={18} />
                    <p className="mt-2 text-xs text-slate-300">Available 7 days</p>
                  </div>

                  <div className="rounded-xl bg-white/10 p-3">
                    <ShieldCheck size={18} />
                    <p className="mt-2 text-xs text-slate-300">Secure booking</p>
                  </div>
                </div>
              </div>

              {stats && (
                <div className="grid grid-cols-3 divide-x divide-slate-100 py-5 text-center">
                  <div>
                    <b className="block text-xl">{stats.doctors ?? 0}</b>
                    <span className="text-xs text-slate-500">Doctors</span>
                  </div>

                  <div>
                    <b className="block text-xl">{stats.patients ?? 0}</b>
                    <span className="text-xs text-slate-500">Patients</span>
                  </div>

                  <div>
                    <b className="block text-xl">{stats.completedAppointments ?? 0}</b>
                    <span className="text-xs text-slate-500">Completed</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-sm font-bold uppercase tracking-widest text-teal-600">
              Top specialists
            </p>
            <h2 className="mt-2 text-3xl font-bold">Doctors ready to help</h2>
          </div>

          <Link
            to="/doctors"
            className="hidden items-center gap-1 text-sm font-bold text-teal-700 sm:flex"
          >
            View all <ArrowRight size={16} />
          </Link>
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {doctors.map(d => (
            <Link
              key={d.id}
              to={`/doctors/${d.id}`}
              className="group rounded-2xl border border-slate-200 bg-white p-5 transition hover:-translate-y-1 hover:border-teal-200 hover:shadow-xl"
            >
              <div className="flex items-start justify-between">
                <span className="grid h-14 w-14 place-items-center rounded-2xl bg-teal-50 text-teal-700">
                  <Stethoscope size={26} />
                </span>

                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
                  ★ {Number(d.doctorProfile?.rating || 0).toFixed(1)}
                </span>
              </div>

              <h3 className="mt-5 text-lg font-bold group-hover:text-teal-700">
                {d.name}
              </h3>

              <p className="mt-1 text-sm font-semibold text-teal-700">
                {d.doctorProfile?.specialization}
              </p>

              <p className="mt-3 text-sm text-slate-500">
                {d.doctorProfile?.experienceYears} years experience · ৳
                {d.doctorProfile?.consultationFee}
              </p>
            </Link>
          ))}
        </div>

        {!doctors.length && (
          <p className="mt-8 rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-500">
            No doctors are currently available.
          </p>
        )}
      </section>

      <section id="how-it-works" className="border-y border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <p className="text-center text-sm font-bold uppercase tracking-widest text-teal-600">
            Simple and secure
          </p>

          <h2 className="mt-2 text-center text-3xl font-bold">
            How MediConnect works
          </h2>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {[
              ['1', 'Find a specialist', 'Search doctors by name, specialty or hospital.'],
              ['2', 'Choose a time', 'View available slots and reserve an open slot.'],
              ['3', 'Manage your care', 'Track, reschedule or cancel appointments from your dashboard.']
            ].map(([n, title, text]) => (
              <div key={n} className="rounded-2xl bg-slate-50 p-6">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-teal-600 font-bold text-white">
                  {n}
                </span>

                <h3 className="mt-5 font-bold">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}
