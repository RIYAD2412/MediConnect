const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');

process.env.NODE_ENV = 'test';

// Unit-level timezone validation.
test('Asia/Dhaka time conversion is deterministic', () => {
  const { parseDhakaDateTime, toDhaka } = require('../src/utils/time');
  const parsed = parseDhakaDateTime('2026-12-20T09:30:00+06:00');
  assert.equal(parsed.offset, 360);
  assert.equal(toDhaka(parsed.toJSDate()).toFormat('HH:mm'), '09:30');
});

test('API health and public statistics work with JSON storage', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'mediconnect-api-'));
  process.env.DATA_FILE = path.join(directory, 'data.json');
  await fs.writeFile(process.env.DATA_FILE, JSON.stringify({
    users: [
      { id: 'd1', role: 'DOCTOR', isActive: true },
      { id: 'p1', role: 'PATIENT', isActive: true }
    ],
    appointments: [{ id: 'a1', status: 'COMPLETED' }],
    doctorProfiles: [],
    doctorAvailabilities: [],
    slots: [],
    notifications: [],
    reviews: [],
    auditLogs: []
  }));

  const app = require('../src/index');
  const server = app.listen(0);
  try {
    await new Promise(resolve => server.once('listening', resolve));
    const baseUrl = `http://127.0.0.1:${server.address().port}/api`;
    const health = await fetch(`${baseUrl}/health`);
    assert.equal(health.status, 200);
    assert.deepEqual(await health.json(), {
      ok: true,
      timezone: 'Asia/Dhaka',
      service: 'MediConnect API'
    });

    const stats = await fetch(`${baseUrl}/public/stats`);
    assert.deepEqual(await stats.json(), { doctors: 1, patients: 1, completedAppointments: 1 });
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    await fs.rm(directory, { recursive: true, force: true });
  }
});
