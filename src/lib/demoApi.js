import seedDoctors from '../../json/doctors.json'
import { auth } from './firebase'

const STORAGE_KEY = 'mediconnect-demo-data-v1'
const APPOINTMENT_STATUSES = ['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'REJECTED']

function createInitialData() {
  return {
    users: seedDoctors.map(doctor => ({
      id: doctor.id,
      email: doctor.email,
      name: doctor.name,
      phone: '',
      role: 'DOCTOR',
      isActive: true,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      doctorProfile: {
        id: `profile-${doctor.id}`,
        userId: doctor.id,
        specialization: doctor.specialization,
        qualifications: doctor.qualifications,
        experienceYears: doctor.experienceYears,
        consultationFee: doctor.consultationFee,
        rating: doctor.rating,
        reviewCount: doctor.reviewCount,
        bio: doctor.bio,
        hospital: doctor.hospital,
        clinicAddress: doctor.clinicAddress,
        verified: doctor.verified,
        imageUrl: null,
      },
    })),
    appointments: [],
    slots: [],
    schedules: [],
    configuredAvailability: [],
    notifications: [],
  }
}

function readData() {
  const stored = localStorage.getItem(STORAGE_KEY)
  if (stored) return JSON.parse(stored)

  const data = createInitialData()
  writeData(data)
  return data
}

function writeData(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
}

function updateData(update) {
  const data = readData()
  const result = update(data)
  writeData(data)
  return result
}

export function saveLocalProfile(firebaseUser, details = {}) {
  return updateData(data => {
    const existing = data.users.find(user => user.id === firebaseUser.uid)
    const role = details.role || existing?.role || 'PATIENT'
    const now = new Date().toISOString()
    const doctorProfile = role === 'DOCTOR'
      ? {
          id: existing?.doctorProfile?.id || `profile-${firebaseUser.uid}`,
          userId: firebaseUser.uid,
          specialization: details.specialization || existing?.doctorProfile?.specialization || 'General Medicine',
          qualifications: details.qualifications || existing?.doctorProfile?.qualifications || 'MBBS',
          experienceYears: Number(details.experienceYears ?? existing?.doctorProfile?.experienceYears) || 0,
          consultationFee: Number(details.consultationFee ?? existing?.doctorProfile?.consultationFee) || 500,
          rating: existing?.doctorProfile?.rating || 0,
          reviewCount: existing?.doctorProfile?.reviewCount || 0,
          bio: details.bio || existing?.doctorProfile?.bio || 'Available for consultations.',
          hospital: details.hospital || existing?.doctorProfile?.hospital || 'Independent Practice',
          clinicAddress: details.clinicAddress || existing?.doctorProfile?.clinicAddress || 'Address pending verification',
          verified: existing?.doctorProfile?.verified || false,
          imageUrl: existing?.doctorProfile?.imageUrl || null,
        }
      : null
    const user = {
      ...existing,
      id: firebaseUser.uid,
      email: firebaseUser.email || details.email || existing?.email || '',
      name: details.name || firebaseUser.displayName || existing?.name || firebaseUser.email?.split('@')[0] || 'MediConnect user',
      phone: details.phone || existing?.phone || null,
      role,
      isActive: existing?.isActive ?? true,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
      doctorProfile,
    }
    data.users = [...data.users.filter(entry => entry.id !== user.id), user]

    if (!existing) {
      data.notifications.push({
        id: crypto.randomUUID(),
        userId: user.id,
        title: 'Welcome to MediConnect',
        message: 'Your demo account is ready.',
        type: 'SYSTEM',
        isRead: false,
        createdAt: now,
      })
    }
    return user
  })
}

export function getLocalProfile(firebaseUser) {
  const existing = readData().users.find(user => user.id === firebaseUser.uid)
  return existing || saveLocalProfile(firebaseUser)
}

function getCurrentUser(data) {
  const uid = auth.currentUser?.uid
  return uid ? data.users.find(user => user.id === uid) || null : null
}

function findDoctor(data, id) {
  return data.users.find(user => user.role === 'DOCTOR'
    && (user.id === id || user.doctorProfile?.id === id))
}

function ensureSlots(data, doctor, force = false) {
  const hasFutureSlot = data.slots.some(slot =>
    slot.doctorId === doctor.id && new Date(slot.startTime).getTime() > Date.now())
  if (hasFutureSlot && !force) return

  const profileId = doctor.doctorProfile.id
  const schedules = data.schedules.filter(schedule => schedule.doctorProfileId === profileId)
  const availabilityConfigured = data.configuredAvailability?.includes(profileId)
  const startDate = new Date()
  const defaultTimes = ['09:00', '10:00', '11:00', '12:00'].map(time => ({ time, duration: 30 }))
  for (let dayOffset = 0; dayOffset < 30; dayOffset += 1) {
    const date = new Date(Date.UTC(
      startDate.getUTCFullYear(),
      startDate.getUTCMonth(),
      startDate.getUTCDate() + dayOffset,
    ))
    const daySchedules = schedules.filter(schedule => schedule.dayOfWeek === date.getUTCDay())
    const times = schedules.length
      ? daySchedules.flatMap(schedule => {
          const [startHour, startMinute] = schedule.startTime.split(':').map(Number)
          const [endHour, endMinute] = schedule.endTime.split(':').map(Number)
          const startMinutes = startHour * 60 + startMinute
          const endMinutes = endHour * 60 + endMinute
          const scheduleSlots = []
          for (let minutes = startMinutes; minutes + schedule.slotDuration <= endMinutes; minutes += schedule.slotDuration) {
            scheduleSlots.push({
              time: `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`,
              duration: schedule.slotDuration,
            })
          }
          return scheduleSlots
        })
      : availabilityConfigured ? [] : defaultTimes

    for (const { time, duration } of times) {
      const [hour, minute] = time.split(':').map(Number)
      const startTime = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), hour - 6, minute))
      if (startTime.getTime() <= Date.now()) continue
      if (data.slots.some(slot => slot.doctorId === doctor.id && slot.startTime === startTime.toISOString())) continue
      const endTime = new Date(startTime.getTime() + duration * 60 * 1000)
      data.slots.push({
        id: crypto.randomUUID(),
        doctorId: doctor.id,
        doctorProfileId: profileId,
        startTime: startTime.toISOString(),
        endTime: endTime.toISOString(),
        status: 'AVAILABLE',
      })
    }
  }
}

function getAvailability(data, doctorId) {
  const doctor = findDoctor(data, doctorId)
  if (!doctor) throw new Error('Doctor not found')
  ensureSlots(data, doctor)
  const now = Date.now()
  const until = now + 30 * 24 * 60 * 60 * 1000
  return data.slots
    .filter(slot => slot.doctorId === doctor.id
      && new Date(slot.startTime).getTime() >= now
      && new Date(slot.startTime).getTime() <= until)
    .sort((left, right) => new Date(left.startTime) - new Date(right.startTime))
}

function appointmentView(data, appointment) {
  const slot = data.slots.find(entry => entry.id === appointment.slotId)
  return {
    ...appointment,
    startTime: slot?.startTime || appointment.startTime,
    endTime: slot?.endTime || appointment.endTime,
    patient: data.users.find(user => user.id === appointment.patientId) || null,
    doctor: data.users.find(user => user.id === appointment.doctorId) || null,
    slot: slot || null,
    review: null,
  }
}

function addNotification(data, userId, title, message) {
  data.notifications.push({
    id: crypto.randomUUID(),
    userId,
    title,
    message,
    type: 'SYSTEM',
    isRead: false,
    createdAt: new Date().toISOString(),
  })
}

function response(data) {
  return { data }
}

function getData(path) {
  const url = new URL(path, 'http://demo.local')
  const data = readData()
  const currentUser = getCurrentUser(data)

  if (url.pathname === '/public/stats') {
    return {
      doctors: data.users.filter(user => user.role === 'DOCTOR' && user.doctorProfile?.verified).length,
      patients: data.users.filter(user => user.role === 'PATIENT').length,
      completedAppointments: data.appointments.filter(appointment => appointment.status === 'COMPLETED').length,
    }
  }
  if (url.pathname === '/doctors') {
    const query = (url.searchParams.get('q') || '').toLowerCase()
    const specialization = (url.searchParams.get('specialization') || '').toLowerCase()
    const page = Math.max(Number(url.searchParams.get('page')) || 1, 1)
    const limit = Math.min(Number(url.searchParams.get('limit')) || 20, 50)
    const doctors = data.users
      .filter(user => user.role === 'DOCTOR' && user.isActive && user.doctorProfile?.verified)
      .filter(doctor => {
        const profile = doctor.doctorProfile
        const specialtyMatches = !specialization || profile.specialization.toLowerCase().includes(specialization)
        const queryMatches = !query || [doctor.name, profile.specialization, profile.qualifications, profile.hospital]
          .some(value => String(value || '').toLowerCase().includes(query))
        return specialtyMatches && queryMatches
      })
      .sort((left, right) => right.doctorProfile.rating - left.doctorProfile.rating)
    const offset = (page - 1) * limit
    return { doctors: doctors.slice(offset, offset + limit), pagination: { page, limit, total: doctors.length } }
  }
  if (url.pathname === '/doctors/specializations') {
    return {
      specializations: [...new Set(data.users
        .filter(user => user.role === 'DOCTOR' && user.doctorProfile?.verified)
        .map(user => user.doctorProfile.specialization))].sort(),
    }
  }
  const availabilityMatch = url.pathname.match(/^\/doctors\/([^/]+)\/availability$/)
  if (availabilityMatch) {
    const slots = getAvailability(data, decodeURIComponent(availabilityMatch[1]))
    writeData(data)
    return { slots }
  }
  const doctorMatch = url.pathname.match(/^\/doctors\/([^/]+)$/)
  if (doctorMatch) {
    const doctor = findDoctor(data, decodeURIComponent(doctorMatch[1]))
    if (!doctor || !doctor.isActive) throw new Error('Doctor not found')
    return { doctor: { ...doctor, doctorProfile: { ...doctor.doctorProfile, availabilities: data.schedules.filter(schedule => schedule.doctorProfileId === doctor.doctorProfile.id) } } }
  }
  if (url.pathname === '/appointments') {
    const appointments = currentUser
      ? data.appointments.filter(appointment => appointment.patientId === currentUser.id || appointment.doctorId === currentUser.id)
      : []
    return { appointments: appointments.map(appointment => appointmentView(data, appointment)).sort((left, right) => new Date(right.startTime) - new Date(left.startTime)) }
  }
  if (url.pathname === '/notifications') {
    return { notifications: currentUser
      ? data.notifications.filter(notification => notification.userId === currentUser.id).sort((left, right) => new Date(right.createdAt) - new Date(left.createdAt))
      : [] }
  }
  if (url.pathname === '/admin/dashboard') {
    const appointments = data.appointments.map(appointment => appointmentView(data, appointment))
    return {
      metrics: {
        users: data.users.length,
        doctors: data.users.filter(user => user.role === 'DOCTOR').length,
        appointments: appointments.length,
        pending: appointments.filter(appointment => appointment.status === 'PENDING').length,
      },
      recentAppointments: appointments.slice(0, 5).map(appointment => ({
        ...appointment,
        patient: appointment.patient?.name || 'Unknown patient',
        doctor: appointment.doctor?.name || 'Unknown doctor',
      })),
    }
  }
  if (url.pathname === '/admin/users') return { users: data.users }
  if (url.pathname === '/admin/doctors/pending') {
    return { doctors: data.users.filter(user => user.role === 'DOCTOR' && !user.doctorProfile?.verified).map(user => ({ ...user.doctorProfile, user })) }
  }
  if (url.pathname === '/admin/appointments') {
    return { appointments: data.appointments.map(appointment => {
      const view = appointmentView(data, appointment)
      return { ...view, patient: view.patient?.name || 'Unknown patient', doctor: view.doctor?.name || 'Unknown doctor' }
    }) }
  }
  if (url.pathname === '/admin/reports') {
    const appointments = data.appointments.map(appointment => appointmentView(data, appointment))
    const byStatus = APPOINTMENT_STATUSES.map(status => ({
      status,
      count: appointments.filter(appointment => appointment.status === status).length,
    }))
    const doctorCounts = new Map()
    appointments.forEach(appointment => {
      const name = appointment.doctor?.name || 'Unknown doctor'
      doctorCounts.set(name, (doctorCounts.get(name) || 0) + 1)
    })
    return {
      byStatus,
      topDoctors: [...doctorCounts].map(([name, count]) => ({ name, appointments: count })).sort((a, b) => b.appointments - a.appointments).slice(0, 5),
      completedAppointments: appointments.filter(appointment => appointment.status === 'COMPLETED').length,
    }
  }
  throw new Error(`Unsupported local demo data request: GET ${url.pathname}`)
}

function postData(path, body = {}) {
  const data = readData()
  const currentUser = getCurrentUser(data)

  if (path === '/appointments') {
    if (!currentUser) throw new Error('Sign in to request an appointment')
    if (currentUser.role !== 'PATIENT') throw new Error('Please sign in with a patient account to book')
    const doctor = findDoctor(data, body.doctorId)
    const slot = data.slots.find(entry =>
      entry.id === body.slotId && entry.doctorId === doctor?.id && entry.status === 'AVAILABLE')
    if (!doctor || !slot) throw new Error('That appointment time is no longer available')
    slot.status = 'BOOKED'
    const appointment = {
      id: crypto.randomUUID(),
      patientId: currentUser.id,
      doctorId: doctor.id,
      slotId: slot.id,
      reason: body.reason || '',
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    }
    data.appointments.push(appointment)
    addNotification(data, doctor.id, 'New appointment request', `${currentUser.name} requested an appointment.`)
    writeData(data)
    return appointmentView(data, appointment)
  }
  if (path === '/notifications/read-all') {
    data.notifications.forEach(notification => {
      if (notification.userId === currentUser?.id) notification.isRead = true
    })
    writeData(data)
    return { success: true }
  }
  const notificationMatch = path.match(/^\/notifications\/([^/]+)\/read$/)
  if (notificationMatch) {
    const notification = data.notifications.find(entry =>
      entry.id === decodeURIComponent(notificationMatch[1]) && entry.userId === currentUser?.id)
    if (notification) notification.isRead = true
    writeData(data)
    return { success: true }
  }
  const appointmentMatch = path.match(/^\/appointments\/([^/]+)\/(approve|reject|complete|cancel|reschedule)$/)
  if (appointmentMatch) {
    if (!currentUser) throw new Error('Sign in to update an appointment')
    const [, appointmentId, action] = appointmentMatch
    const appointment = data.appointments.find(entry => entry.id === appointmentId)
    if (!appointment) throw new Error('Appointment not found')
    if (action === 'reschedule') {
      const newSlot = data.slots.find(entry => entry.id === body.slotId && entry.status === 'AVAILABLE')
      if (!newSlot) throw new Error('That appointment time is no longer available')
      const previousSlot = data.slots.find(entry => entry.id === appointment.slotId)
      if (previousSlot) previousSlot.status = 'AVAILABLE'
      newSlot.status = 'BOOKED'
      appointment.slotId = newSlot.id
      appointment.status = 'PENDING'
    } else {
      appointment.status = {
        approve: 'CONFIRMED',
        reject: 'REJECTED',
        complete: 'COMPLETED',
        cancel: 'CANCELLED',
      }[action]
      if (['REJECTED', 'CANCELLED'].includes(appointment.status)) {
        const slot = data.slots.find(entry => entry.id === appointment.slotId)
        if (slot) slot.status = 'AVAILABLE'
      }
    }
    const otherUserId = currentUser.id === appointment.patientId ? appointment.doctorId : appointment.patientId
    addNotification(data, otherUserId, 'Appointment updated', `Your appointment is now ${appointment.status.toLowerCase()}.`)
    writeData(data)
    return appointmentView(data, appointment)
  }
  throw new Error(`Unsupported local demo data request: POST ${path}`)
}

function putData(path, body = {}) {
  const data = readData()
  const currentUser = getCurrentUser(data)
  if (!currentUser) throw new Error('Sign in to update your profile')

  if (path === '/doctors/me/profile') {
    if (!currentUser.doctorProfile) throw new Error('Doctor profile not found')
    const fields = ['specialization', 'qualifications', 'experienceYears', 'consultationFee', 'bio', 'hospital', 'clinicAddress', 'imageUrl']
    fields.forEach(field => {
      if (body[field] === undefined) return
      currentUser.doctorProfile[field] = ['experienceYears', 'consultationFee'].includes(field) ? Number(body[field]) : body[field]
    })
    currentUser.updatedAt = new Date().toISOString()
    writeData(data)
    return { doctorProfile: currentUser.doctorProfile }
  }
  if (path === '/doctors/me/availability') {
    if (!currentUser.doctorProfile) throw new Error('Doctor profile not found')
    if (!Array.isArray(body.schedules)) throw new Error('Schedules are required')
    const profileId = currentUser.doctorProfile.id
    data.schedules = data.schedules.filter(schedule => schedule.doctorProfileId !== profileId)
    data.configuredAvailability = [...new Set([...(data.configuredAvailability || []), profileId])]
    body.schedules.forEach(schedule => data.schedules.push({
      id: crypto.randomUUID(),
      doctorProfileId: profileId,
      dayOfWeek: Number(schedule.dayOfWeek),
      startTime: schedule.startTime,
      endTime: schedule.endTime,
      slotDuration: Number(schedule.slotDuration) || 30,
    }))
    data.slots = data.slots.filter(slot =>
      slot.doctorId !== currentUser.id || slot.status !== 'AVAILABLE' || new Date(slot.startTime).getTime() <= Date.now())
    ensureSlots(data, currentUser, true)
    writeData(data)
    return { availability: data.schedules.filter(schedule => schedule.doctorProfileId === profileId) }
  }
  throw new Error(`Unsupported local demo data request: PUT ${path}`)
}

function patchData(path, body = {}) {
  const data = readData()
  const userStatusMatch = path.match(/^\/admin\/users\/([^/]+)\/status$/)
  if (userStatusMatch) {
    const user = data.users.find(entry => entry.id === decodeURIComponent(userStatusMatch[1]))
    if (!user) throw new Error('User not found')
    user.isActive = Boolean(body.isActive)
    user.updatedAt = new Date().toISOString()
    writeData(data)
    return { user }
  }
  const verificationMatch = path.match(/^\/admin\/doctors\/([^/]+)\/verify$/)
  if (verificationMatch) {
    const doctor = findDoctor(data, decodeURIComponent(verificationMatch[1]))
    if (!doctor?.doctorProfile) throw new Error('Doctor not found')
    doctor.doctorProfile.verified = Boolean(body.verified)
    doctor.updatedAt = new Date().toISOString()
    writeData(data)
    return { doctorProfile: doctor.doctorProfile }
  }
  throw new Error(`Unsupported local demo data request: PATCH ${path}`)
}

const demoApi = {
  async get(path) {
    return response(getData(path))
  },
  async post(path, body) {
    return response(postData(path, body))
  },
  async put(path, body) {
    return response(putData(path, body))
  },
  async patch(path, body) {
    return response(patchData(path, body))
  },
}

export default demoApi
