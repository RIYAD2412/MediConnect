const firebaseAuth = require('../lib/firebaseAdmin');
const { readData, updateData } = require('../lib/jsonStore');

const invalidTokenCodes = new Set([
  'auth/argument-error',
  'auth/id-token-expired',
  'auth/id-token-revoked',
  'auth/invalid-id-token',
  'auth/user-disabled'
]);

function bearerToken(req) {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7) : null;
}

async function verifyFirebaseToken(req, res, next) {
  const token = bearerToken(req);
  if (!token) return res.status(401).json({ message: 'Authentication required' });
  try {
    req.firebaseUser = await firebaseAuth().verifyIdToken(token);
  } catch (error) {
    if (invalidTokenCodes.has(error.code)) return res.status(401).json({ message: 'Invalid or expired session' });
    return next(error);
  }
  return next();
}

async function authenticate(req, res, next) {
  const token = bearerToken(req);
  if (!token) return res.status(401).json({ message: 'Authentication required' });

  try {
    req.firebaseUser = await firebaseAuth().verifyIdToken(token);
  } catch (error) {
    if (invalidTokenCodes.has(error.code)) return res.status(401).json({ message: 'Invalid or expired session' });
    return next(error);
  }

  try {
    const data = await readData();
    let user = data.users.find(entry => entry.id === req.firebaseUser.uid);
    if (!user) {
      return res.status(404).json({ message: 'MediConnect profile not found. Use Create account to finish setting up your profile.' });
    }
    if (!user.isActive) return res.status(403).json({ message: 'This account has been deactivated' });
    const adminUids = new Set((process.env.FIREBASE_ADMIN_UIDS || '').split(',').map(uid => uid.trim()).filter(Boolean));
    if (adminUids.has(user.id) && user.role !== 'ADMIN') {
      user = await updateData(currentData => {
        const currentUser = currentData.users.find(entry => entry.id === req.firebaseUser.uid);
        if (!currentUser) return null;
        currentUser.role = 'ADMIN';
        currentUser.updatedAt = new Date().toISOString();
        return currentUser;
      });
      if (!user) return res.status(401).json({ message: 'Invalid or inactive account' });
    }
    req.user = {
      ...user,
      doctorProfile: data.doctorProfiles.find(profile => profile.userId === user.id) || null
    };
    return next();
  } catch (error) {
    return next(error);
  }
}

function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'You do not have permission to perform this action' });
    }
    next();
  };
}

module.exports = { authenticate, authorize, verifyFirebaseToken };
