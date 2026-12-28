const express = require('express');
const { DateTime } = require('luxon');
const { readData, updateData } = require('../lib/jsonStore');
const { addAuditLog, appointmentView, byNewest, userWithProfile } = require('../lib/dataHelpers');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate, authorize('ADMIN'));

router.get('/dashboard', async (_req, res) => {
  const data = await readData();
  const today = DateTime.now().setZone('Asia/Dhaka');
  const todayStart = today.startOf('day').toUTC().toMillis();
  const todayEnd = today.endOf('day').toUTC().toMillis();
  const recentAppointments = [...data.appointments]
    .sort((left, right) => byNewest(left, right))
    .slice(0, 8)
    .map(appointment => {
      const view = appointmentView(data, appointment);
      return {
        id: appointment.id,
        status: appointment.status,
        startTime: appointment.startTime,
        patient: view.patient?.name,
        doctor: view.doctor?.name
      };
    });

  res.json({
    metrics: {
      users: data.users.length,
      doctors: data.users.filter(user => user.role === 'DOCTOR').length,
      patients: data.users.filter(user => user.role === 'PATIENT').length,
      appointments: data.appointments.length,
      pending: data.appointments.filter(appointment => appointment.status === 'PENDING').length,
      todayAppointments: data.appointments.filter(appointment => {
        const start = new Date(appointment.startTime).getTime();
        return start >= todayStart && start <= todayEnd;
      }).length,
      completed: data.appointments.filter(appointment => appointment.status === 'COMPLETED').length
    },
    recentAppointments
  });
});

router.get('/users', async (req, res) => {
  const data = await readData();
  const role = req.query.role ? String(req.query.role) : null;
  const query = req.query.q ? String(req.query.q).toLowerCase() : '';
  const users = data.users
    .filter(user => (!role || user.role === role)
      && (!query || user.name.toLowerCase().includes(query) || user.email.toLowerCase().includes(query)))
    .sort(byNewest)
    .map(user => userWithProfile(data, user));
  res.json({ users });
});

router.patch('/users/:id/status', async (req, res) => {
  const { isActive } = req.body;
  if (typeof isActive !== 'boolean') return res.status(400).json({ message: 'isActive must be true or false' });
  const user = await updateData(data => {
    const found = data.users.find(entry => entry.id === req.params.id);
    if (!found) return null;
    found.isActive = isActive;
    found.updatedAt = new Date().toISOString();
    addAuditLog(data, {
      actorId: req.user.id,
      action: isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
      entity: 'User',
      entityId: found.id
    });
    return userWithProfile(data, found);
  });
  if (!user) return res.status(404).json({ message: 'User not found' });
  res.json({ user });
});

router.get('/doctors/pending', async (_req, res) => {
  const data = await readData();
  const doctors = data.doctorProfiles
    .filter(profile => !profile.verified)
    .sort(byNewest)
    .map(profile => {
      const user = data.users.find(entry => entry.id === profile.userId);
      return {
        ...profile,
        user: user ? { id: user.id, name: user.name, email: user.email } : null
      };
    });
  res.json({ doctors });
});

router.patch('/doctors/:profileId/verify', async (req, res) => {
  const { verified } = req.body;
  if (typeof verified !== 'boolean') return res.status(400).json({ message: 'verified must be true or false' });
  const profile = await updateData(data => {
    const found = data.doctorProfiles.find(entry => entry.id === req.params.profileId);
    if (!found) return null;
    found.verified = verified;
    found.updatedAt = new Date().toISOString();
    addAuditLog(data, {
      actorId: req.user.id,
      action: verified ? 'DOCTOR_VERIFIED' : 'DOCTOR_UNVERIFIED',
      entity: 'DoctorProfile',
      entityId: found.id
    });
    return found;
  });
  if (!profile) return res.status(404).json({ message: 'Doctor profile not found' });
  res.json({ profile });
});

router.get('/appointments', async (req, res) => {
  const data = await readData();
  const appointments = data.appointments
    .filter(appointment => !req.query.status || appointment.status === req.query.status)
    .sort(byNewest)
    .slice(0, 250)
    .map(appointment => {
      const view = appointmentView(data, appointment);
      return {
        id: appointment.id,
        status: appointment.status,
        startTime: appointment.startTime,
        endTime: appointment.endTime,
        patient: view.patient?.name,
        doctor: view.doctor?.name
      };
    });
  res.json({ appointments });
});

router.get('/reports', async (req, res) => {
  const data = await readData();
  const start = req.query.from ? new Date(String(req.query.from)) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const end = req.query.to ? new Date(String(req.query.to)) : new Date();
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return res.status(400).json({ message: 'Invalid report date range' });
  }
  const filtered = data.appointments.filter(appointment => {
    const createdAt = new Date(appointment.createdAt);
    return createdAt >= start && createdAt <= end;
  });
  const byStatus = new Map();
  const doctorCounts = new Map();
  for (const appointment of filtered) {
    byStatus.set(appointment.status, (byStatus.get(appointment.status) || 0) + 1);
    doctorCounts.set(appointment.doctorId, (doctorCounts.get(appointment.doctorId) || 0) + 1);
  }
  const topDoctors = [...doctorCounts.entries()]
    .sort((left, right) => right[1] - left[1])
    .slice(0, 10)
    .map(([id, count]) => ({
      name: data.users.find(user => user.id === id)?.name || 'Unknown',
      appointments: count
    }));

  res.json({
    range: { from: start, to: end },
    byStatus: [...byStatus.entries()].map(([status, count]) => ({ status, count })),
    topDoctors,
    completedAppointments: filtered.filter(appointment => appointment.status === 'COMPLETED').length
  });
});

router.get('/audit', async (_req, res) => {
  const data = await readData();
  const logs = [...data.auditLogs]
    .sort(byNewest)
    .slice(0, 100)
    .map(log => {
      const actor = data.users.find(user => user.id === log.actorId);
      return {
        ...log,
        actor: actor ? { id: actor.id, name: actor.name, role: actor.role } : null
      };
    });
  res.json({ logs });
});

module.exports = router;
