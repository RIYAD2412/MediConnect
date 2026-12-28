
const path = require('node:path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') });
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env'), override: true });
process.env.TZ = process.env.TZ || 'Asia/Dhaka';

const express = require('express');
const cors = require('cors');
const { readData } = require('./lib/jsonStore');
const seedDefaultDoctors = require('./lib/seedDoctors');

const authRoutes = require('./routes/auth');
const doctorRoutes = require('./routes/doctors');
const appointmentRoutes = require('./routes/appointments');
const notificationRoutes = require('./routes/notifications');
const adminRoutes = require('./routes/admin');

const app = express();
const origin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

app.use(cors({ origin, credentials: true }));
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    timezone: 'Asia/Dhaka',
    service: 'MediConnect API'
  });
});

app.get('/api/public/stats', async (_req, res) => {
  try {
    const data = await readData();

    res.json({
      doctors: data.users.filter(
        user => user.role === 'DOCTOR' && user.isActive
      ).length,

      patients: data.users.filter(
        user => user.role === 'PATIENT' && user.isActive
      ).length,

      completedAppointments: data.appointments.filter(
        appointment => appointment.status === 'COMPLETED'
      ).length
    });
  } catch (error) {
    res.status(500).json({ message: 'Could not load statistics' });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/doctors', doctorRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/admin', adminRoutes);

app.use((req, res) => {
  res.status(404).json({
    message: `Route ${req.method} ${req.path} not found`
  });
});

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(error.status || 500).json({
    message: error.message || 'Internal server error'
  });
});

const port = Number(process.env.PORT) || 5000;

if (require.main === module) {
  seedDefaultDoctors()
    .then(() => {
      app.listen(port, () => {
        console.log(`MediConnect API listening on http://localhost:${port}`);
      });
    })
    .catch(error => {
      console.error('Default doctors setup failed:', error);
      process.exit(1);
    });
}

module.exports = app;
