import path from "node:path";
import fs from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { MongoMemoryServer } from "mongodb-memory-server";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { createHash } from "node:crypto";
import { demoAccounts, demoCatalog } from "./demoCatalog.js";
import { categories } from "../src/config/categories.js";
import { read } from "../src/pipeline/readPdf.js";
import { extract } from "../src/pipeline/extract.js";
const serverDirectory = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
process.chdir(serverDirectory);
const seedDev = process.argv.includes("--seed-dev");
if (process.env.NODE_ENV === "production")
  throw new Error("Demo mode is disabled in production");
if (!process.env.DEMO_PASSWORD || process.env.DEMO_PASSWORD.length < 12)
  throw new Error("Set DEMO_PASSWORD (12+ characters) in server/.env");
if (
  !process.env.DEMO_EMAIL_DOMAIN ||
  !/^[a-z0-9.-]+$/i.test(process.env.DEMO_EMAIL_DOMAIN)
)
  throw new Error("Set a valid DEMO_EMAIL_DOMAIN in server/.env");
let mongo;
if (seedDev) {
  let target;
  try {
    target = new URL(process.env.MONGO_URI);
  } catch {
    /* checked below */
  }
  if (
    target?.protocol !== "mongodb:" ||
    !["localhost", "127.0.0.1", "[::1]"].includes(target.hostname) ||
    !/^\/[A-Za-z0-9_-]+$/.test(target.pathname) ||
    /^\/(?:admin|local|config)$/i.test(target.pathname)
  ) {
    throw new Error(
      "Demo seeding requires a named local MongoDB development database",
    );
  }
  if (!/\.test$/i.test(process.env.DEMO_EMAIL_DOMAIN))
    throw new Error("Use a .test demo email domain");
} else {
  if (!process.env.DEMO_DATA_DIR || !process.env.DEMO_HOST)
    throw new Error("Set DEMO_DATA_DIR and DEMO_HOST in server/.env");
  const demoData = path.resolve(process.env.DEMO_DATA_DIR);
  process.env.TEMP = path.join(demoData, "tmp");
  process.env.TMP = process.env.TEMP;
  await fs.mkdir(process.env.TEMP, { recursive: true });
  process.env.IN_PROCESS_JOBS = "true";
  process.env.UPLOAD_DIR = path.join(demoData, "uploads");
  mongo = await MongoMemoryServer.create({
    binary: {
      downloadDir: path.join(serverDirectory, "node_modules/.cache/mongodb"),
    },
  });
  process.env.MONGO_URI = mongo.getUri();
}
const { config, validateConfig } = await import("../src/config/env.js");
validateConfig();
await mongoose.connect(
  process.env.MONGO_URI,
  seedDev ? { directConnection: true } : {},
);
const { User } = await import("../src/models/User.js");
const { Document } = await import("../src/models/Document.js");
const { Version } = await import("../src/models/Version.js");
const { Link } = await import("../src/models/Link.js");
const { audit } = await import("../src/services/auditService.js");
const stableId = (kind, id) =>
  new mongoose.Types.ObjectId(
    createHash("sha256")
      .update(`folio-demo:${kind}:${id}`)
      .digest("hex")
      .slice(0, 24),
  );
const password = process.env.DEMO_PASSWORD;
const passwordHash = await bcrypt.hash(password, 10);
const people = {};
const legacyStudents = {};
const demoEmail = (login) =>
  `${login}@${process.env.DEMO_EMAIL_DOMAIN}`.toLowerCase();
for (const account of demoAccounts) {
  const data = {
    name: account.name,
    email: demoEmail(account.login),
    passwordHash,
    role: account.role,
    rollNo: account.rollNo,
  };
  if (seedDev) {
    const _id = stableId("user", data.email);
    const existing = await User.findOne({ email: data.email });
    if (
      existing &&
      (String(existing._id) !== String(_id) || existing.role !== data.role)
    ) {
      throw new Error(
        `An existing account conflicts with the demo account ${data.email}`,
      );
    }
    people[account.login] = existing || (await User.create({ _id, ...data }));
    if (account.legacyLogin) {
      const email = demoEmail(account.legacyLogin);
      legacyStudents[account.login] = await User.findOne({
        _id: stableId("user", email),
        email,
        role: "Student",
        rollNo: account.rollNo,
      });
    }
  } else {
    people[account.login] = await User.create(data);
  }
}
await fs.mkdir(process.env.UPLOAD_DIR, { recursive: true });
function makePdf(lines) {
  const escape = (s) => s.replace(/[()\\]/g, "\\$&");
  const stream =
    "BT /F1 14 Tf 60 760 Td " +
    lines
      .map((line, i) => (i ? "0 -30 Td " : "") + "(" + escape(line) + ") Tj")
      .join(" ") +
    " ET";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Length " +
      Buffer.byteLength(stream) +
      " >>\nstream\n" +
      stream +
      "\nendstream",
  ];
  let pdf = "%PDF-1.4\n",
    offsets = [0];
  objects.forEach((obj, i) => {
    offsets.push(Buffer.byteLength(pdf));
    pdf += i + 1 + " 0 obj\n" + obj + "\nendobj\n";
  });
  const start = Buffer.byteLength(pdf);
  pdf +=
    "xref\n0 6\n0000000000 65535 f \n" +
    offsets
      .slice(1)
      .map((n) => String(n).padStart(10, "0") + " 00000 n \n")
      .join("") +
    "trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" +
    start +
    "\n%%EOF";
  return Buffer.from(pdf);
}
const scanDirectory = path.resolve(serverDirectory, "../sample-data/scans");
const records = new Map();
for (const spec of demoCatalog) {
  const category = categories.find((item) => item.id === spec.category);
  if (!category) throw new Error(`Unknown demo category: ${spec.category}`);
  const uploader = people[spec.uploader];
  if (
    !uploader ||
    !["Admin", "Faculty", "Staff"].includes(uploader.role) ||
    (category.sensitive && uploader.role !== "Admin")
  )
    throw new Error(`Invalid demo uploader for ${spec.id}`);
  const owner = people[spec.owner];
  const legacyOwner = legacyStudents[spec.owner];
  const studentIds = owner ? [String(owner._id)] : [];
  if (legacyOwner) studentIds.push(String(legacyOwner._id));
  const docId = seedDev ? stableId("document", spec.id) : undefined;
  const versionId = seedDev ? stableId("version", spec.id) : undefined;
  const filename = `${spec.id}.pdf`;
  const fileKey = seedDev ? `folio-demo-${filename}` : filename;
  const dest = path.join(config.storage, fileKey);
  const existingDoc = docId ? await Document.findById(docId) : null;
  const existingVersion = versionId ? await Version.findById(versionId) : null;
  if (existingDoc && existingVersion) {
    if (String(existingVersion.documentId) !== String(existingDoc._id))
      throw new Error(`Demo ownership conflict: ${spec.id}`);
    if (legacyOwner) {
      const upgraded = await Document.updateOne(
        {
          _id: existingDoc._id,
          revision: 0,
          category: spec.category,
          status: "published",
          studentIds: [String(legacyOwner._id)],
        },
        { $addToSet: { studentIds: String(owner._id) }, $inc: { revision: 1 } },
      );
      if (upgraded.modifiedCount)
        await audit(people.admin, "DEMO_OWNERSHIP_ADDED", existingDoc._id, {
          studentId: String(owner._id),
        });
    }
    if (
      existingDoc.status === "published" &&
      existingVersion.state === "ready" &&
      !existingDoc.currentVersionId
    ) {
      existingDoc.currentVersionId = existingVersion._id;
      await existingDoc.save();
    }
    records.set(spec.id, existingDoc);
    continue;
  }
  const lines = [
    spec.title,
    "SYNTHETIC DEMO RECORD",
    `Reference No: ${spec.id}`,
    ...(spec.lines || []),
  ];
  const pdf = spec.scan
    ? await fs.readFile(path.join(scanDirectory, spec.scan))
    : makePdf(lines);
  if (seedDev) {
    try {
      await fs.writeFile(dest, pdf, { flag: "wx" });
    } catch (error) {
      if (error.code !== "EEXIST" || !(await fs.readFile(dest)).equals(pdf))
        throw error;
    }
  } else {
    await fs.writeFile(dest, pdf);
  }
  const result = spec.scan
    ? await read(dest, "application/pdf")
    : { text: lines.join("\n"), confidence: 100, pageCount: 1 };
  const metadata = extract(result.text).metadata;
  // The catalog holds visually checked demo fields. OCR text is retained as read.
  metadata.referenceNumbers = [
    ...new Set([
      spec.id,
      ...(spec.patentNo ? [spec.patentNo] : []),
      ...metadata.referenceNumbers.filter(
        (value) => !/^(?:DOC|DOG)[-/.]?\d/i.test(value),
      ),
    ]),
  ];
  if (spec.rollNo) metadata.rollNumbers = [spec.rollNo];
  if (spec.patentNo) metadata.patentNumbers = [spec.patentNo];
  if (spec.amount) metadata.amounts = [spec.amount];
  const status = category.sensitive ? "restricted" : "published";
  const doc =
    existingDoc ||
    (await Document.create({
      ...(docId ? { _id: docId } : {}),
      title: `${spec.title} (${spec.id})`,
      category: category.id,
      status,
      verified: status === "published",
      studentIds,
      metadata,
      createdBy: uploader._id,
    }));
  const version = await Version.create({
    ...(versionId ? { _id: versionId } : {}),
    documentId: doc._id,
    filename,
    fileKey,
    mime: "application/pdf",
    sha256: createHash("sha256").update(pdf).digest("hex"),
    state: status === "restricted" ? "needs_review" : "ready",
    text: result.text,
    confidence: result.confidence,
    pageCount: result.pageCount,
    metadata,
    category: category.id,
    engine: spec.scan ? "tesseract" : "demo fixture",
    requestedBy: uploader._id,
  });
  if (
    version.state === "ready" &&
    doc.status === "published" &&
    !doc.currentVersionId
  ) {
    doc.currentVersionId = version._id;
    await doc.save();
  }
  await audit(uploader, "UPLOAD", doc._id, {
    versionId: version._id,
    source: spec.scan ? "supplied synthetic scan" : "synthetic demo fixture",
  });
  records.set(spec.id, doc);
  console.log(`Demo record ${records.size}/${demoCatalog.length}: ${spec.id}`);
}
const demoRelationships = [
  ["01", "03", "Same research project"],
  ["01", "04", "Same research project"],
  ["02", "04", "Same research project"],
  ["04", "07", "Research progress"],
  ["04", "10", "Project funding"],
  ["04", "14", "Same research project"],
  ["05", "10", "Grant utilization"],
  ["10", "11", "Procurement correspondence"],
  ["12", "14", "Same student"],
  ["13", "14", "Same student"],
];
for (const group of ["01", "02"]) {
  for (const [a, b, relation] of demoRelationships) {
    const [source, target] = [a, b]
      .map((suffix) => String(records.get(`DOC-${group}-${suffix}`)._id))
      .sort();
    await Link.updateOne(
      { source, target },
      { $setOnInsert: { relation, createdBy: String(people.admin._id) } },
      { upsert: true },
    );
  }
}
if (seedDev) {
  const { closeOcr } = await import("../src/pipeline/ocr.js");
  await closeOcr();
  await mongoose.disconnect();
  console.log(
    `Demo seed ready: ${records.size} records. Run npm run dev to use them.`,
  );
} else {
  const { app } = await import("../src/app.js");
  const listener = app.listen(config.port, process.env.DEMO_HOST, () =>
    console.log(
      "Folio demo " +
        config.origin +
        " | admin@" +
        process.env.DEMO_EMAIL_DOMAIN +
        " | password: your DEMO_PASSWORD setting",
    ),
  );
  async function shutdown() {
    listener.close();
    const { closeOcr } = await import("../src/pipeline/ocr.js");
    await closeOcr();
    await mongoose.disconnect();
    await mongo.stop();
    process.exit(0);
  }
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}
