const express = require('express');
const { DateTime } = require('luxon');
const { createId, readData, updateData } = require('../lib/jsonStore');
const { authenticate, authorize } = require('../middleware/auth');
const { APP_ZONE, toDhaka } = require('../utils/time');

const router = express.Router();

function profileForUser(data, user) {
  return data.doctorProfiles.find(profile => profile.userId === user.id) || null;
}

function slotsForProfile(data, profileId, from, to) {
  return data.slots
    .filter(slot => slot.doctorProfileId === profileId
      && new Date(slot.startTime) >= from.toUTC().toJSDate()
      && new Date(slot.startTime) <= to.toUTC().toJSDate())
    .sort((left, right) => new Date(left.startTime) - new Date(right.startTime))
    .map(slot => ({
      id: slot.id,
      startTime: toDhaka(slot.startTime).toISO(),
      endTime: toDhaka(slot.endTime).toISO(),
      status: slot.status
    }));
}

router.get('/', async (req, res) => {
  const data = await readData();
  const { q = '', specialization = '', page = 1, limit = 12 } = req.query;
  const take = Math.min(Number(limit) || 12, 50);
  const currentPage = Math.max(Number(page) || 1, 1);
  const query = String(q).toLowerCase();
  const specialty = String(specialization).toLowerCase();
  const doctors = data.users
    .filter(user => user.role === 'DOCTOR' && user.isActive)
    .map(user => ({ ...user, doctorProfile: profileForUser(data, user) }))
    .filter(doctor => {
      const profile = doctor.doctorProfile;
     if (!profile) return false;
      const specialtyMatches = !specialty || profile.specialization.toLowerCase().includes(specialty);
      const queryMatches = !query || [
        doctor.name, profile.specialization, profile.qualifications, profile.hospital
      ].some(value => String(value || '').toLowerCase().includes(query));
      return specialtyMatches && queryMatches;
    })
    .sort((left, right) => right.doctorProfile.rating - left.doctorProfile.rating);
  const offset = (currentPage - 1) * take;
  res.json({
    doctors: doctors.slice(offset, offset + take),
    pagination: { page: currentPage, limit: take, total: doctors.length }
  });
});

router.get('/specializations', async (_req, res) => {
  const data = await readData();
 const specializations = [...new Set(data.doctorProfiles
    .map(profile => profile.specialization))].sort();
  res.json({ specializations });
});

router.get('/:id', async (req, res) => {
  const data = await readData();
  const user = data.users.find(entry => entry.id === req.params.id && entry.role === 'DOCTOR' && entry.isActive);
  const profile = user ? profileForUser(data, user) : data.doctorProfiles.find(entry => entry.id === req.params.id);
  const doctor = profile && data.users.find(entry => entry.id === profile.userId && entry.isActive);
  if (!doctor || !profile) return res.status(404).json({ message: 'Doctor not found' });
  res.json({
    doctor: {
      ...doctor,
      doctorProfile: {
        ...profile,
        availabilities: data.doctorAvailabilities.filter(item => item.doctorProfileId === profile.id)
      }
    }
  });
});

router.get('/:id/availability', async (req, res) => {
  const data = await readData();
  const profile = data.doctorProfiles.find(entry => entry.id === req.params.id)
    || profileForUser(data, data.users.find(entry => entry.id === req.params.id) || {});
  if (!profile) return res.status(404).json({ message: 'Doctor not found' });

  const now = DateTime.now().setZone(APP_ZONE).startOf('day');
  res.json({ slots: slotsForProfile(data, profile.id, now, now.plus({ days: 30 }).endOf('day')) });
});

router.put('/me/profile', authenticate, authorize('DOCTOR'), async (req, res) => {
  const allowed = ['specialization', 'qualifications', 'experienceYears', 'consultationFee', 'bio', 'hospital', 'clinicAddress', 'imageUrl'];
  const result = await updateData(data => {
    const profile = profileForUser(data, req.user);
    if (!profile) return null;
    for (const key of allowed) {
      if (req.body[key] === undefined) continue;
      profile[key] = ['experienceYears', 'consultationFee'].includes(key) ? Number(req.body[key]) : req.body[key];
    }
    profile.updatedAt = new Date().toISOString();
    return profile;
  });
  if (!result) return res.status(404).json({ message: 'Doctor profile not found' });
  res.json({ doctorProfile: result });
});

function generateSlots(data, profileId, from, to) {
  const profile = data.doctorProfiles.find(entry => entry.id === profileId);
  if (!profile) return;
  const schedules = data.doctorAvailabilities.filter(item => item.doctorProfileId === profileId);
  for (let day = from; day <= to; day = day.plus({ days: 1 })) {
    const daySchedules = schedules.filter(schedule => schedule.dayOfWeek === day.weekday % 7);
    for (const schedule of daySchedules) {
      const [startHour, startMinute] = schedule.startTime.split(':').map(Number);
      const [endHour, endMinute] = schedule.endTime.split(':').map(Number);
      let cursor = day.set({ hour: startHour, minute: startMinute, second: 0, millisecond: 0 });
      const end = day.set({ hour: endHour, minute: endMinute, second: 0, millisecond: 0 });
      while (cursor.plus({ minutes: schedule.slotDuration }) <= end) {
        const slotEnd = cursor.plus({ minutes: schedule.slotDuration });
        const startTime = cursor.toUTC().toISO();
        const existing = data.slots.find(slot => slot.doctorProfileId === profileId && slot.startTime === startTime);
        if (!existing) {
          data.slots.push({
            id: createId(),
            doctorProfileId: profileId,
            startTime,
            endTime: slotEnd.toUTC().toISO(),
            status: 'AVAILABLE',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          });
        }
        cursor = slotEnd;
      }
    }
  }
}

router.put('/me/availability', authenticate, authorize('DOCTOR'), async (req, res) => {
  if (!Array.isArray(req.body.schedules)) return res.status(400).json({ message: 'Schedules are required' });
  const result = await updateData(data => {
    const profile = profileForUser(data, req.user);
    if (!profile) return null;
    data.doctorAvailabilities = data.doctorAvailabilities.filter(item => item.doctorProfileId !== profile.id);
    for (const schedule of req.body.schedules) {
      data.doctorAvailabilities.push({
        id: createId(),
        doctorProfileId: profile.id,
        dayOfWeek: Number(schedule.dayOfWeek),
        startTime: schedule.startTime,
        endTime: schedule.endTime,
        slotDuration: Number(schedule.slotDuration) || 30,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
    }
    const today = DateTime.now().setZone(APP_ZONE).startOf('day');
    generateSlots(data, profile.id, today, today.plus({ days: 60 }));
    return data.doctorAvailabilities.filter(item => item.doctorProfileId === profile.id);
  });
  if (!result) return res.status(404).json({ message: 'Doctor profile not found' });
  res.json({ availability: result });
});

router.post('/me/availability/generate', authenticate, authorize('DOCTOR'), async (req, res) => {
  const found = await updateData(data => {
    const profile = profileForUser(data, req.user);
    if (!profile) return false;
    const today = DateTime.now().setZone(APP_ZONE).startOf('day');
    generateSlots(data, profile.id, today, today.plus({ days: 60 }));
    return true;
  });
  if (!found) return res.status(404).json({ message: 'Doctor profile not found' });
  res.json({ message: 'Availability slots generated for the next 60 days' });
});

module.exports = router;
