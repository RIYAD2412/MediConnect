const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');

test('JSON storage persists concurrent updates without losing records', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'mediconnect-json-'));
  process.env.DATA_FILE = path.join(directory, 'data.json');
  const { readData, updateData } = require('../src/lib/jsonStore');

  try {
    await Promise.all(Array.from({ length: 12 }, (_, index) => updateData(data => {
      data.users.push({ id: String(index) });
    })));

    const persisted = JSON.parse(await fs.readFile(process.env.DATA_FILE, 'utf8'));
    assert.equal(persisted.users.length, 12);
    assert.equal((await readData()).users.length, 12);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});
