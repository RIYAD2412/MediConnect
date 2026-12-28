const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const dataFile = path.resolve(
  process.env.DATA_FILE || path.join(__dirname, '..', '..', 'data', 'data.json')
);
const emptyData = {
  users: [],
  doctorProfiles: [],
  doctorAvailabilities: [],
  slots: [],
  appointments: [],
  notifications: [],
  reviews: [],
  auditLogs: []
};

let initialization;
let writeQueue = Promise.resolve();

async function ensureDataFile() {
  if (!initialization) {
    initialization = (async () => {
      await fs.mkdir(path.dirname(dataFile), { recursive: true });
      try {
        await fs.access(dataFile);
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
        await fs.writeFile(dataFile, `${JSON.stringify(emptyData, null, 2)}\n`, { flag: 'wx' })
          .catch(async writeError => {
            if (writeError.code !== 'EEXIST') throw writeError;
          });
      }
    })();
  }
  return initialization;
}

async function readData() {
  await ensureDataFile();
  return JSON.parse(await fs.readFile(dataFile, 'utf8'));
}

async function writeData(data) {
  const temporaryFile = `${dataFile}.${randomUUID()}.tmp`;
  try {
    await fs.writeFile(temporaryFile, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
    await fs.rename(temporaryFile, dataFile);
  } finally {
    await fs.rm(temporaryFile, { force: true });
  }
}

function updateData(mutator) {
  const operation = writeQueue.then(async () => {
    const data = await readData();
    const result = await mutator(data);
    await writeData(data);
    return result;
  });
  writeQueue = operation.catch(() => {});
  return operation;
}

function createId() {
  return randomUUID();
}

module.exports = { createId, readData, updateData };
