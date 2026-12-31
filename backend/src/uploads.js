const fs = require('fs');
const express = require('express');
const path = require('path');
const { randomUUID } = require('crypto');
const multer = require('multer');
const mongoose = require('mongoose');

const root = path.join(__dirname, '../uploads');
// Free hosts wipe their disk on restart, so UPLOAD_STORAGE=mongodb keeps files in the database.
const inDatabase = process.env.UPLOAD_STORAGE === 'mongodb';
const files = () => mongoose.connection.collection('files');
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
  if (inDatabase) {
    await files().insertOne({ _id: `${kind}/${name}`, data: file.buffer });
  } else {
    await fs.promises.mkdir(path.join(root, kind), { recursive: true });
    await fs.promises.writeFile(path.join(root, kind, name), file.buffer);
  }
  return `/api/uploads/${kind}/${name}`;
};

const serve = async (req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  if (!inDatabase) return serveLocal(req, res, next);
  const file = await files().findOne({ _id: req.path.slice(1) });
  if (!file) return next();
  res.type(path.extname(req.path)).send(file.data.buffer);
};
const serveLocal = express.static(root, { index: false });

module.exports = { receive, save, serve };
