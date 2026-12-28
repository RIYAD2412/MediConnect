const express = require('express');
const { createId, readData, updateData } = require('../lib/jsonStore');
const { addAuditLog, addNotification, appointmentView, byNewest } = require('../lib/dataHelpers');
const { authenticate, authorize } = require('../middleware/auth');
const { toDhaka } = require('../utils/time');

const router = express.Router();

function serializeAppointment(data, appointment) {
  const view = appointmentView(data, appointment);
  return {
    ...view,
    startTime: view.startTime ? toDhaka(view.startTime).toISO() : null,
    endTime: view.endTime ? toDhaka(view.endTime).toISO() : null
  };
}

function findDoctor(data, doctorId) {
  const user = data.users.find(entry => entry.id === doctorId && entry.role === 'DOCTOR' && entry.isActive);
  if (user) return user;
  const profile = data.doctorProfiles.find(entry => entry.id === doctorId);
  return profile && data.users.find(entry => entry.id === profile.userId && entry.isActive) || null;
}

router.post('/', authenticate, authorize('PATIENT'), async (req, res) => {
  const { doctorId, slotId, reason } = req.body;
  if (!doctorId || !slotId) return res.status(400).json({ message: 'Doctor and slot are required' });

  const result = await updateData(data => {
    const doctor = findDoctor(data, doctorId);
    if (!doctor || !data.doctorProfiles.some(profile => profile.userId === doctor.id)) {
      return { status: 404, message: 'Doctor not found' };
    }
    const profile = data.doctorProfiles.find(entry => entry.userId === doctor.id);
    const slot = data.slots.find(entry => entry.id === slotId
      && entry.doctorProfileId === profile.id && entry.status === 'AVAILABLE');
    if (!slot) return { status: 409, message: 'This appointment slot is no longer available' };

    slot.status = 'BOOKED';
    slot.updatedAt = new Date().toISOString();
    const now = new Date().toISOString();
    const appointment = {
      id: createId(),
      patientId: req.user.id,
      doctorId: doctor.id,
      slotId: slot.id,
      startTime: slot.startTime,
      endTime: slot.endTime,
      status: 'PENDING',
      reason: reason ? String(reason).trim() || null : null,
      adminNote: null,
      createdAt: now,
      updatedAt: now
    };
    data.appointments.push(appointment);
    addNotification(data, {
      userId: req.user.id,
      title: 'Appointment requested',
      message: `Your request with ${doctor.name} is awaiting confirmation.`,
      type: 'APPOINTMENT'
    });
    addNotification(data, {
      userId: doctor.id,
      title: 'New appointment request',
      message: `${req.user.name} requested an appointment.`,
      type: 'APPOINTMENT'
    });
    addAuditLog(data, { actorId: req.user.id, action: 'APPOINTMENT_CREATED', entity: 'Appointment', entityId: appointment.id });
    return { appointment: serializeAppointment(data, appointment) };
  });

  if (result.status) return res.status(result.status).json({ message: result.message });
  res.status(201).json({ appointment: result.appointment });
});

router.get('/', authenticate, async (req, res) => {
  const data = await readData();
  const appointments = data.appointments
    .filter(appointment => {
      if (req.query.status && appointment.status !== req.query.status) return false;
      if (req.user.role === 'PATIENT') return appointment.patientId === req.user.id;
      if (req.user.role === 'DOCTOR') return appointment.doctorId === req.user.id;
      return true;
    })
    .sort((left, right) => byNewest(left, right, 'startTime'))
    .map(appointment => serializeAppointment(data, appointment));
  res.json({ appointments });
});

router.post('/:id/reschedule', authenticate, async (req, res) => {
  const { slotId, reason } = req.body;
  if (!slotId) return res.status(400).json({ message: 'A new slot is required' });

  const result = await updateData(data => {
    const existing = data.appointments.find(entry => entry.id === req.params.id);
    if (!existing) return { status: 404, message: 'Appointment not found' };
    const allowed = req.user.role === 'ADMIN'
      || existing.patientId === req.user.id
      || (req.user.role === 'DOCTOR' && existing.doctorId === req.user.id);
    if (!allowed) return { status: 403, message: 'Not authorized to reschedule this appointment' };
    if (['CANCELLED', 'REJECTED', 'COMPLETED'].includes(existing.status)) {
      return { status: 409, message: 'This appointment cannot be rescheduled' };
    }

    const profile = data.doctorProfiles.find(entry => entry.userId === existing.doctorId);
    if (!profile) return { status: 404, message: 'Doctor profile not found' };
    const slot = data.slots.find(entry => entry.id === slotId
      && entry.doctorProfileId === profile.id && entry.status === 'AVAILABLE');
    if (!slot) return { status: 409, message: 'The new slot is not available' };

    if (existing.slotId && existing.slotId !== slot.id) {
      const oldSlot = data.slots.find(entry => entry.id === existing.slotId);
      if (oldSlot) {
        oldSlot.status = 'AVAILABLE';
        oldSlot.updatedAt = new Date().toISOString();
      }
    }
    slot.status = 'BOOKED';
    slot.updatedAt = new Date().toISOString();
    existing.slotId = slot.id;
    existing.startTime = slot.startTime;
    existing.endTime = slot.endTime;
    existing.status = 'PENDING';
    existing.reason = reason ? String(reason).trim() || existing.reason : existing.reason;
    existing.updatedAt = new Date().toISOString();

    addNotification(data, {
      userId: existing.patientId,
      title: 'Appointment rescheduled',
      message: 'Your appointment has been moved to a new slot and is awaiting confirmation.',
      type: 'APPOINTMENT'
    });
    addNotification(data, {
      userId: existing.doctorId,
      title: 'Appointment rescheduled',
      message: 'An appointment has been rescheduled.',
      type: 'APPOINTMENT'
    });
    addAuditLog(data, { actorId: req.user.id, action: 'APPOINTMENT_RESCHEDULED', entity: 'Appointment', entityId: existing.id });
    return { appointment: serializeAppointment(data, existing) };
  });

  if (result.status) return res.status(result.status).json({ message: result.message });
  res.json({ appointment: result.appointment });
});

router.post('/:id/cancel', authenticate, async (req, res) => {
  const result = await updateData(data => {
    const appointment = data.appointments.find(entry => entry.id === req.params.id);
    if (!appointment) return { status: 404, message: 'Appointment not found' };
    const allowed = req.user.role === 'ADMIN'
      || appointment.patientId === req.user.id
      || (req.user.role === 'DOCTOR' && appointment.doctorId === req.user.id);
    if (!allowed) return { status: 403, message: 'Not authorized to cancel this appointment' };
    if (appointment.status === 'CANCELLED') return { status: 409, message: 'Appointment is already cancelled' };

    if (appointment.slotId) {
      const slot = data.slots.find(entry => entry.id === appointment.slotId);
      if (slot) {
        slot.status = 'AVAILABLE';
        slot.updatedAt = new Date().toISOString();
      }
    }
    appointment.status = 'CANCELLED';
    appointment.slotId = null;
    appointment.adminNote = req.body.reason ? String(req.body.reason).trim() || appointment.adminNote : appointment.adminNote;
    appointment.updatedAt = new Date().toISOString();
    for (const userId of [appointment.patientId, appointment.doctorId]) {
      addNotification(data, {
        userId,
        title: 'Appointment cancelled',
        message: 'An appointment has been cancelled.',
        type: 'APPOINTMENT'
      });
    }
    addAuditLog(data, { actorId: req.user.id, action: 'APPOINTMENT_CANCELLED', entity: 'Appointment', entityId: appointment.id });
    return { appointment: serializeAppointment(data, appointment) };
  });

  if (result.status) return res.status(result.status).json({ message: result.message });
  res.json({ appointment: result.appointment });
});

async function setStatus(req, res, status) {
  const result = await updateData(data => {
    const appointment = data.appointments.find(entry => entry.id === req.params.id);
    if (!appointment) return { status: 404, message: 'Appointment not found' };
    if (req.user.role !== 'ADMIN' && appointment.doctorId !== req.user.id) {
      return { status: 403, message: 'Only the assigned doctor or an administrator can update this appointment' };
    }

    appointment.status = status;
    appointment.adminNote = req.body.note ? String(req.body.note).trim() || null : null;
    appointment.updatedAt = new Date().toISOString();
    if (status === 'REJECTED' && appointment.slotId) {
      const slot = data.slots.find(entry => entry.id === appointment.slotId);
      if (slot) {
        slot.status = 'AVAILABLE';
        slot.updatedAt = new Date().toISOString();
      }
      appointment.slotId = null;
    }
    addNotification(data, {
      userId: appointment.patientId,
      title: `Appointment ${status.toLowerCase()}`,
      message: `Your appointment was ${status.toLowerCase()} by the clinic.`,
      type: 'APPOINTMENT'
    });
    addAuditLog(data, {
      actorId: req.user.id,
      action: `APPOINTMENT_${status}`,
      entity: 'Appointment',
      entityId: appointment.id
    });
    return { appointment: serializeAppointment(data, appointment) };
  });

  if (result.status) return res.status(result.status).json({ message: result.message });
  res.json({ appointment: result.appointment });
}

router.post('/:id/approve', authenticate, authorize('DOCTOR', 'ADMIN'), (req, res) => setStatus(req, res, 'CONFIRMED'));
router.post('/:id/reject', authenticate, authorize('DOCTOR', 'ADMIN'), (req, res) => setStatus(req, res, 'REJECTED'));
router.post('/:id/complete', authenticate, authorize('DOCTOR', 'ADMIN'), (req, res) => setStatus(req, res, 'COMPLETED'));

router.post('/:id/review', authenticate, authorize('PATIENT'), async (req, res) => {
  const rating = Number(req.body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ message: 'Rating must be between 1 and 5' });
  }

  const result = await updateData(data => {
    const appointment = data.appointments.find(entry => entry.id === req.params.id);
    if (!appointment || appointment.patientId !== req.user.id) return { status: 404, message: 'Appointment not found' };
    if (appointment.status !== 'COMPLETED') return { status: 409, message: 'Reviews are available only after completion' };
    if (data.reviews.some(review => review.appointmentId === appointment.id)) {
      return { status: 409, message: 'This appointment has already been reviewed' };
    }

    const review = {
      id: createId(),
      appointmentId: appointment.id,
      patientId: req.user.id,
      rating,
      comment: req.body.comment ? String(req.body.comment).trim() || null : null,
      createdAt: new Date().toISOString()
    };
    data.reviews.push(review);
    const doctorProfile = data.doctorProfiles.find(profile => profile.userId === appointment.doctorId);
    if (doctorProfile) {
      const doctorReviews = data.reviews.filter(entry => {
        const reviewedAppointment = data.appointments.find(item => item.id === entry.appointmentId);
        return reviewedAppointment?.doctorId === appointment.doctorId;
      });
      doctorProfile.rating = doctorReviews.reduce((sum, entry) => sum + entry.rating, 0) / doctorReviews.length;
      doctorProfile.reviewCount = doctorReviews.length;
    }
    addNotification(data, {
      userId: appointment.doctorId,
      title: 'New patient review',
      message: 'A patient left a review for a completed appointment.',
      type: 'REVIEW'
    });
    return { review };
  });

  if (result.status) return res.status(result.status).json({ message: result.message });
  res.status(201).json({ review: result.review });
});

module.exports = router;
