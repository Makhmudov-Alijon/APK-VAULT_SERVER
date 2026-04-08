const express = require("express");
const multer = require("multer");
const { v4: uuidv4 } = require("uuid");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const UPLOAD_DIR = path.join(__dirname, "uploads");
const META_FILE = path.join(__dirname, "meta.json");

// Ensure uploads dir exists
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// Load/save metadata
function loadMeta() {
  if (fs.existsSync(META_FILE)) {
    return JSON.parse(fs.readFileSync(META_FILE, "utf-8"));
  }
  return [];
}
function saveMeta(data) {
  fs.writeFileSync(META_FILE, JSON.stringify(data, null, 2));
}

// Multer config — no file size limit
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const id = uuidv4();
    req.fileId = id;
    cb(null, id + ".apk");
  },
});
const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    if (file.originalname.toLowerCase().endsWith(".apk")) cb(null, true);
    else cb(new Error("Only .apk files allowed"));
  },
});

// Serve frontend
app.use(express.static(path.join(__dirname, "public")));

// List APKs
app.get("/api/apks", (req, res) => {
  res.json(loadMeta());
});

// Upload APK
app.post("/api/upload", upload.single("apk"), (req, res) => {
  if (!req.file) return res.status(400).json({ error: "No file" });
  const meta = loadMeta();
  const entry = {
    id: req.fileId,
    name: req.file.originalname,
    size: req.file.size,
    uploadedAt: Date.now(),
  };
  meta.unshift(entry);
  saveMeta(meta);
  res.json(entry);
});

// Download APK
app.get("/api/download/:id", (req, res) => {
  const meta = loadMeta();
  const entry = meta.find((m) => m.id === req.params.id);
  if (!entry) return res.status(404).json({ error: "Not found" });
  const filePath = path.join(UPLOAD_DIR, entry.id + ".apk");
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: "File missing" });
  res.download(filePath, entry.name);
});

// Delete APK
app.delete("/api/apks/:id", (req, res) => {
  let meta = loadMeta();
  const entry = meta.find((m) => m.id === req.params.id);
  if (!entry) return res.status(404).json({ error: "Not found" });
  const filePath = path.join(UPLOAD_DIR, entry.id + ".apk");
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  meta = meta.filter((m) => m.id !== req.params.id);
  saveMeta(meta);
  res.json({ ok: true });
});

app.listen(PORT, () => console.log(`APK Vault running on port ${PORT}`));
