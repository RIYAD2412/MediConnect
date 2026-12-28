const express = require('express');
const { createId, updateData } = require('../lib/jsonStore');
const { addNotification, userWithProfile } = require('../lib/dataHelpers');
const { authenticate, verifyFirebaseToken } = require('../middleware/auth');

const router = express.Router();

router.post('/register', verifyFirebaseToken, async (req, res) => {
  const { name, phone, role = 'PATIENT' } = req.body;
  const email = String(req.firebaseUser.email || '').trim().toLowerCase();
  if (!name || !email) return res.status(400).json({ message: 'Name and Firebase email are required' });
  if (!['PATIENT', 'DOCTOR'].includes(role)) return res.status(400).json({ message: 'Invalid account role' });
  const adminUids = new Set((process.env.FIREBASE_ADMIN_UIDS || '').split(',').map(uid => uid.trim()).filter(Boolean));
  const assignedRole = adminUids.has(req.firebaseUser.uid) ? 'ADMIN' : role;

  const result = await updateData(data => {
    const existingUser = data.users.find(user => user.id === req.firebaseUser.uid);
    if (existingUser) return { user: userWithProfile(data, existingUser) };

    const now = new Date().toISOString();
    const user = {
      id: req.firebaseUser.uid,
      email,
      name: String(name).trim(),
      phone: phone ? String(phone).trim() : null,
      role: assignedRole,
      isActive: true,
      createdAt: now,
      updatedAt: now
    };
    data.users.push(user);

    if (assignedRole === 'DOCTOR') {
      data.doctorProfiles.push({
        id: createId(),
        userId: user.id,
        specialization: req.body.specialization || 'General Medicine',
        qualifications: req.body.qualifications || 'MBBS',
        experienceYears: Number(req.body.experienceYears) || 0,
        consultationFee: Number(req.body.consultationFee) || 500,
        bio: req.body.bio || 'Available for consultations.',
        hospital: req.body.hospital || 'Independent Practice',
        clinicAddress: req.body.clinicAddress || 'Address pending verification',
        rating: 0,
        reviewCount: 0,
        verified: false,
        imageUrl: null,
        createdAt: now,
        updatedAt: now
      });
    }

    addNotification(data, {
      userId: user.id,
      title: 'Welcome to MediConnect',
      message: 'Your account is ready. Complete your profile to get started.',
      type: 'SYSTEM'
    });
    return { user: userWithProfile(data, user) };
  });

  return res.status(201).json({ user: result.user });
});

router.get('/me', authenticate, (req, res) => {
  res.json({ user: req.user });
});

module.exports = router;
