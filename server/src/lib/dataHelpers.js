const { createId } = require('./jsonStore');

function userWithProfile(data, user) {
  if (!user) return null;
  return {
    ...user,
    doctorProfile: data.doctorProfiles.find(profile => profile.userId === user.id) || null
  };
}

function addNotification(data, notification) {
  const record = {
    id: createId(),
    isRead: false,
    createdAt: new Date().toISOString(),
    ...notification
  };
  data.notifications.push(record);
  return record;
}

function addAuditLog(data, log) {
  const record = { id: createId(), createdAt: new Date().toISOString(), ...log };
  data.auditLogs.push(record);
  return record;
}

function appointmentView(data, appointment) {
  return {
    ...appointment,
    patient: userWithProfile(data, data.users.find(user => user.id === appointment.patientId)),
    doctor: userWithProfile(data, data.users.find(user => user.id === appointment.doctorId)),
    slot: data.slots.find(slot => slot.id === appointment.slotId) || null,
    review: data.reviews.find(review => review.appointmentId === appointment.id) || null
  };
}

function byNewest(left, right, field = 'createdAt') {
  return new Date(right[field]).getTime() - new Date(left[field]).getTime();
}

module.exports = { addAuditLog, addNotification, appointmentView, byNewest, userWithProfile };
