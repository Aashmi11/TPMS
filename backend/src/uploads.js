const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');
const multer = require('multer');

const root = path.join(__dirname, '../uploads');
const kinds = {
  resume: { types: { pdf: '25504446' }, message: 'Resume must be a PDF' },
  picture: { types: { png: '89504e47', jpg: 'ffd8ff', webp: '52494646' }, message: 'Picture must be PNG, JPG or WebP' },
};

// Parses one file into memory; save() checks its real contents before writing it.
const receive = (kind) => multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } }).single(kind);

const save = async (kind, file) => {
  const magic = file.buffer.subarray(0, 4).toString('hex');
  const extension = Object.keys(kinds[kind].types).find((ext) => magic.startsWith(kinds[kind].types[ext]));
  if (!extension) throw Object.assign(new Error(kinds[kind].message), { status: 400 });
  const name = `${randomUUID()}.${extension}`;
  await fs.promises.mkdir(path.join(root, kind), { recursive: true });
  await fs.promises.writeFile(path.join(root, kind, name), file.buffer);
  return `/api/uploads/${kind}/${name}`;
};

module.exports = { root, receive, save };
