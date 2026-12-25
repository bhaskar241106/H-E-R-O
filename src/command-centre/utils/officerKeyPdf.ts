import { jsPDF } from 'jspdf';

const OFFICER_VAULT_STORAGE_KEY = 'trinetra-officer-key-vaults-v1';

/** Standard English mnemonic word pool used solely with crypto.getRandomValues(). */
const KEYWORD_POOL = [
  'abandon', 'ability', 'abstract', 'access', 'acoustic', 'across', 'action', 'actor',
  'actual', 'adapt', 'address', 'adjust', 'advance', 'advice', 'aerial', 'afford',
  'agenda', 'agent', 'ahead', 'alert', 'alpha', 'alpine', 'amber', 'anchor',
  'ancient', 'angle', 'answer', 'antenna', 'arctic', 'arena', 'argue', 'armor',
  'army', 'arrow', 'aspect', 'asset', 'assist', 'atlas', 'atom', 'audit',
  'aurora', 'auto', 'autumn', 'avenue', 'axis', 'badge', 'balance', 'bamboo',
  'banner', 'barrier', 'base', 'basin', 'beacon', 'beauty', 'become', 'beyond',
  'binary', 'blade', 'blanket', 'blast', 'blend', 'blossom', 'border', 'boulder',
  'bound', 'bracket', 'branch', 'brave', 'breeze', 'bridge', 'bright', 'bronze',
  'budget', 'build', 'bullet', 'bundle', 'bunker', 'cabin', 'cable', 'cactus',
  'camera', 'campus', 'canal', 'cancel', 'cannon', 'canopy', 'canvas', 'canyon',
  'carbon', 'cargo', 'carpet', 'carrier', 'cascade', 'castle', 'casual', 'catalog',
  'cause', 'caution', 'cave', 'ceiling', 'center', 'century', 'ceramic', 'chain',
  'chamber', 'channel', 'chaos', 'chapter', 'charge', 'chart', 'check', 'cipher',
  'circle', 'citizen', 'civic', 'claim', 'clarify', 'classic', 'cliff', 'climate',
  'clinic', 'cloud', 'cluster', 'coach', 'coast', 'cobalt', 'code', 'column',
  'combat', 'combine', 'comfort', 'command', 'compact', 'compass', 'confirm', 'connect',
  'console', 'control', 'copper', 'coral', 'core', 'corner', 'corridor', 'cosmic',
  'council', 'counter', 'courage', 'course', 'cradle', 'craft', 'crater', 'credit',
  'crest', 'crisis', 'crystal', 'current', 'custom', 'cycle', 'cyclone', 'daily',
  'damage', 'danger', 'data', 'dawn', 'decide', 'decode', 'deep', 'defense',
  'define', 'degree', 'delta', 'demand', 'depth', 'derive', 'desert', 'design',
  'detail', 'detect', 'device', 'diagram', 'dialog', 'diamond', 'digital', 'direct',
  'display', 'divide', 'domain', 'donor', 'double', 'draft', 'drain', 'drift',
  'drill', 'drive', 'drone', 'eagle', 'earth', 'echo', 'eclipse', 'edge',
  'effort', 'elder', 'electric', 'element', 'elevate', 'ember', 'emerald', 'emerge',
  'enable', 'encode', 'endless', 'energy', 'engine', 'enhance', 'ensure', 'entire',
  'entry', 'epoch', 'equal', 'equip', 'escape', 'estate', 'ethic', 'evening',
  'event', 'evident', 'exact', 'expand', 'expect', 'explain', 'explore', 'export',
  'extend', 'extent', 'extract', 'fabric', 'factor', 'faculty', 'falcon', 'fault',
  'feature', 'federal', 'filter', 'final', 'finder', 'finish', 'fire', 'first',
  'flash', 'fleet', 'flight', 'float', 'flood', 'focus', 'follow', 'force',
  'forest', 'forget', 'format', 'forward', 'fossil', 'foster', 'found', 'frame',
];

export interface OfficerVaultRecord {
  normalizedName: string;
  displayName: string;
  wordHashes: string[]; // 12 individual SHA-256 hashes (one per word position 0..11)
  keyFingerprint: string;
  createdAt: string;
}

export function normalizeOfficerName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function generate12Keywords(): string[] {
  const bytes = new Uint32Array(12);
  crypto.getRandomValues(bytes);
  const chosen: string[] = [];
  for (let i = 0; i < 12; i += 1) {
    let candidate = KEYWORD_POOL[bytes[i] % KEYWORD_POOL.length];
    let guard = 0;
    while (chosen.includes(candidate) && guard < KEYWORD_POOL.length) {
      guard += 1;
      candidate = KEYWORD_POOL[(bytes[i] + guard) % KEYWORD_POOL.length];
    }
    chosen.push(candidate);
  }
  return chosen;
}

export function pickRandom5Indices(): number[] {
  const indices = Array.from({ length: 12 }, (_, i) => i);
  const rnd = new Uint32Array(12);
  crypto.getRandomValues(rnd);
  for (let i = indices.length - 1; i > 0; i -= 1) {
    const j = rnd[i] % (i + 1);
    const tmp = indices[i];
    indices[i] = indices[j];
    indices[j] = tmp;
  }
  return indices.slice(0, 5).sort((a, b) => a - b);
}

export async function sha256Hex(input: string): Promise<string> {
  const encoded = new TextEncoder().encode(input);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let hash = 2166136261;
  for (let i = 0; i < encoded.length; i += 1) {
    hash ^= encoded[i];
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function readAllVaults(): Record<string, OfficerVaultRecord> {
  try {
    const raw = localStorage.getItem(OFFICER_VAULT_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, OfficerVaultRecord>;
  } catch {
    return {};
  }
}

function writeAllVaults(map: Record<string, OfficerVaultRecord>): void {
  try {
    localStorage.setItem(OFFICER_VAULT_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function listRegisteredOfficers(): OfficerVaultRecord[] {
  return Object.values(readAllVaults()).sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  );
}

export function findOfficerVault(name: string): OfficerVaultRecord | null {
  const key = normalizeOfficerName(name);
  if (!key) return null;
  const vaults = readAllVaults();
  return vaults[key] ?? null;
}

export async function enrollOfficerVault(
  displayName: string,
  keywords: string[],
): Promise<OfficerVaultRecord> {
  const cleanDisplay = displayName.trim().replace(/\s+/g, ' ');
  const normalizedName = normalizeOfficerName(cleanDisplay);
  const wordHashes = await Promise.all(
    keywords.map((w, idx) =>
      sha256Hex(`${normalizedName}:${idx}:${w.trim().toLowerCase()}`),
    ),
  );
  const keyFingerprint = (await sha256Hex(wordHashes.join(':'))).slice(0, 12).toUpperCase();
  const record: OfficerVaultRecord = {
    normalizedName,
    displayName: cleanDisplay,
    wordHashes,
    keyFingerprint,
    createdAt: new Date().toISOString(),
  };
  const vaults = readAllVaults();
  vaults[normalizedName] = record;
  writeAllVaults(vaults);
  return record;
}

export async function verifyOfficer5Words(
  name: string,
  answers: Array<{ index: number; word: string }>,
): Promise<OfficerVaultRecord | null> {
  const record = findOfficerVault(name);
  if (!record || answers.length !== 5) return null;
  const normalizedName = normalizeOfficerName(name);

  for (const item of answers) {
    if (item.index < 0 || item.index >= 12) return null;
    const cleanedWord = item.word.trim().toLowerCase();
    if (!cleanedWord) return null;
    const expectedHash = record.wordHashes[item.index];
    const actualHash = await sha256Hex(`${normalizedName}:${item.index}:${cleanedWord}`);
    if (actualHash !== expectedHash) return null;
  }
  return record;
}

export function downloadPasswordProtectedKeyPdf(params: {
  officerName: string;
  pdfPassword: string;
  keywords: string[];
  fingerprint: string;
  issuedAt: string;
}): void {
  const { officerName, pdfPassword, keywords, fingerprint, issuedAt } = params;
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4',
    encryption: {
      userPassword: pdfPassword,
      ownerPassword: `${pdfPassword}-trinetra-master`,
      userPermissions: ['print'],
    },
  });

  // Header Banner
  doc.setFillColor(12, 22, 36);
  doc.rect(0, 0, 595, 118, 'F');
  doc.setTextColor(72, 168, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('TRINETRA COMMAND CENTRE · CLASSIFIED OFFICER CREDENTIAL', 44, 38);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(22);
  doc.text('12-Keyword Recovery Key Card', 44, 68);

  doc.setTextColor(180, 198, 220);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Key Fingerprint: 0x${fingerprint}   |   Issued: ${new Date(issuedAt).toLocaleString()}`, 44, 92);

  // Officer Block
  doc.setFillColor(244, 247, 252);
  doc.roundedRect(44, 142, 507, 68, 8, 8, 'F');
  doc.setDrawColor(210, 220, 235);
  doc.roundedRect(44, 142, 507, 68, 8, 8, 'S');

  doc.setTextColor(90, 108, 130);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('COMMAND OFFICER NAME', 62, 165);

  doc.setTextColor(15, 25, 42);
  doc.setFontSize(15);
  doc.text(officerName, 62, 189);

  // Instruction Notice
  doc.setTextColor(55, 70, 92);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.text(
    'During Command Officer Sign-In, enter your Officer Name and the 5 randomly requested word positions below.',
    44,
    240,
  );

  // 12 Keywords Grid (2 columns x 6 rows)
  let y = 266;
  for (let row = 0; row < 6; row += 1) {
    const leftIdx = row;
    const rightIdx = row + 6;

    // Left Box
    doc.setFillColor(250, 252, 255);
    doc.setDrawColor(208, 220, 236);
    doc.roundedRect(44, y, 242, 46, 6, 6, 'FD');
    doc.setTextColor(56, 128, 210);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(`Word #${String(leftIdx + 1).padStart(2, '0')}`, 60, y + 18);
    doc.setTextColor(15, 25, 42);
    doc.setFont('courier', 'bold');
    doc.setFontSize(14);
    doc.text(keywords[leftIdx] ?? '', 60, y + 36);

    // Right Box
    doc.setFillColor(250, 252, 255);
    doc.roundedRect(309, y, 242, 46, 6, 6, 'FD');
    doc.setTextColor(56, 128, 210);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(`Word #${String(rightIdx + 1).padStart(2, '0')}`, 325, y + 18);
    doc.setTextColor(15, 25, 42);
    doc.setFont('courier', 'bold');
    doc.setFontSize(14);
    doc.text(keywords[rightIdx] ?? '', 325, y + 36);

    y += 58;
  }

  // Footer
  doc.setDrawColor(220, 228, 238);
  doc.line(44, 650, 551, 650);
  doc.setTextColor(110, 122, 138);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    'TriNetra Command Centre · Password-Protected PDF Key Card. Keep offline and do not share your PDF password or keywords.',
    44,
    672,
  );

  const safeSlug = officerName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'officer';
  doc.save(`TriNetra-KeyCard-${safeSlug}.pdf`);
}
