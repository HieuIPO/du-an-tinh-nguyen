// Pure TypeScript ISO/IEC 18004 QR Code encoder (Byte mode, EC Level M, Versions 1..10).
// Produces deterministic, zero-dependency SVG QR matrices for organizer check-in sessions.

export interface QrMatrix {
  version: number;
  size: number;
  modules: boolean[][];
}

interface VersionSpec {
  version: number;
  maxBytes: number;
  totalDataCodewords: number;
  ecPerBlock: number;
  blockGroups: ReadonlyArray<{ count: number; dataCodewords: number }>;
  alignmentCenters: readonly number[];
}

// ISO/IEC 18004 Table 9 for Error Correction Level M (15% recovery), Versions 1..10.
const VERSION_SPECS_M: readonly VersionSpec[] = [
  { version: 1, maxBytes: 14, totalDataCodewords: 16, ecPerBlock: 10, blockGroups: [{ count: 1, dataCodewords: 16 }], alignmentCenters: [] },
  { version: 2, maxBytes: 26, totalDataCodewords: 28, ecPerBlock: 16, blockGroups: [{ count: 1, dataCodewords: 28 }], alignmentCenters: [6, 18] },
  { version: 3, maxBytes: 42, totalDataCodewords: 44, ecPerBlock: 26, blockGroups: [{ count: 1, dataCodewords: 44 }], alignmentCenters: [6, 22] },
  { version: 4, maxBytes: 62, totalDataCodewords: 64, ecPerBlock: 18, blockGroups: [{ count: 2, dataCodewords: 32 }], alignmentCenters: [6, 26] },
  { version: 5, maxBytes: 84, totalDataCodewords: 86, ecPerBlock: 24, blockGroups: [{ count: 2, dataCodewords: 43 }], alignmentCenters: [6, 30] },
  { version: 6, maxBytes: 106, totalDataCodewords: 108, ecPerBlock: 16, blockGroups: [{ count: 4, dataCodewords: 27 }], alignmentCenters: [6, 34] },
  { version: 7, maxBytes: 122, totalDataCodewords: 124, ecPerBlock: 18, blockGroups: [{ count: 4, dataCodewords: 31 }], alignmentCenters: [6, 22, 38] },
  { version: 8, maxBytes: 152, totalDataCodewords: 154, ecPerBlock: 22, blockGroups: [{ count: 2, dataCodewords: 38 }, { count: 2, dataCodewords: 39 }], alignmentCenters: [6, 24, 42] },
  { version: 9, maxBytes: 180, totalDataCodewords: 182, ecPerBlock: 22, blockGroups: [{ count: 3, dataCodewords: 36 }, { count: 2, dataCodewords: 37 }], alignmentCenters: [6, 26, 46] },
  { version: 10, maxBytes: 213, totalDataCodewords: 216, ecPerBlock: 26, blockGroups: [{ count: 4, dataCodewords: 43 }, { count: 1, dataCodewords: 44 }], alignmentCenters: [6, 28, 50] },
];

// GF(256) arithmetic with primitive polynomial 0x11D (285).
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function generatorPolynomial(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function computeReedSolomon(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = generatorPolynomial(ecCount);
  const buffer = new Uint8Array(data.length + ecCount);
  buffer.set(data);
  for (let i = 0; i < data.length; i++) {
    const coeff = buffer[i];
    if (coeff === 0) continue;
    for (let j = 0; j < gen.length; j++) {
      buffer[i + j] ^= gfMul(gen[j], coeff);
    }
  }
  return buffer.slice(data.length);
}

function encodeDataBits(bytes: Uint8Array, spec: VersionSpec): Uint8Array {
  const totalBits = spec.totalDataCodewords * 8;
  const bits: number[] = [];
  const pushBits = (value: number, length: number) => {
    for (let i = length - 1; i >= 0; i--) {
      bits.push((value >>> i) & 1);
    }
  };

  // Mode indicator: Byte mode = 0100 (4 bits)
  pushBits(0b0100, 4);
  // Character count indicator: 8 bits for V1..V9, 16 bits for V10+
  pushBits(bytes.length, spec.version >= 10 ? 16 : 8);
  for (const byte of bytes) {
    pushBits(byte, 8);
  }

  // Terminator (up to 4 zero bits)
  const terminatorLen = Math.min(4, totalBits - bits.length);
  for (let i = 0; i < terminatorLen; i++) bits.push(0);
  // Pad to byte boundary
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords = new Uint8Array(spec.totalDataCodewords);
  for (let i = 0; i < bits.length / 8; i++) {
    let val = 0;
    for (let b = 0; b < 8; b++) {
      val = (val << 1) | bits[i * 8 + b];
    }
    codewords[i] = val;
  }

  // Pad codewords alternating 0xEC and 0x11
  let idx = bits.length / 8;
  let padToggle = true;
  while (idx < spec.totalDataCodewords) {
    codewords[idx++] = padToggle ? 0xec : 0x11;
    padToggle = !padToggle;
  }
  return codewords;
}

function buildFinalMessageBits(dataCodewords: Uint8Array, spec: VersionSpec): number[] {
  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  let offset = 0;

  for (const group of spec.blockGroups) {
    for (let i = 0; i < group.count; i++) {
      const slice = dataCodewords.slice(offset, offset + group.dataCodewords);
      offset += group.dataCodewords;
      dataBlocks.push(slice);
      ecBlocks.push(computeReedSolomon(slice, spec.ecPerBlock));
    }
  }

  const maxDataLen = Math.max(...dataBlocks.map((b) => b.length));
  const interleaved: number[] = [];
  for (let i = 0; i < maxDataLen; i++) {
    for (const block of dataBlocks) {
      if (i < block.length) interleaved.push(block[i]);
    }
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (const block of ecBlocks) {
      interleaved.push(block[i]);
    }
  }

  const bits: number[] = [];
  for (const byte of interleaved) {
    for (let b = 7; b >= 0; b--) {
      bits.push((byte >>> b) & 1);
    }
  }
  return bits;
}

function createEmptyGrid(size: number): { modules: boolean[][]; reserved: boolean[][] } {
  return {
    modules: Array.from({ length: size }, () => Array<boolean>(size).fill(false)),
    reserved: Array.from({ length: size }, () => Array<boolean>(size).fill(false)),
  };
}

function setFunctionModule(
  modules: boolean[][],
  reserved: boolean[][],
  row: number,
  col: number,
  value: boolean,
) {
  modules[row][col] = value;
  reserved[row][col] = true;
}

function drawFinderPattern(modules: boolean[][], reserved: boolean[][], topRow: number, leftCol: number, size: number) {
  for (let r = -1; r <= 7; r++) {
    for (let c = -1; c <= 7; c++) {
      const row = topRow + r;
      const col = leftCol + c;
      if (row < 0 || row >= size || col < 0 || col >= size) continue;
      const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
      const onRing = r === 0 || r === 6 || c === 0 || c === 6;
      const inCore = r >= 2 && r <= 4 && c >= 2 && c <= 4;
      setFunctionModule(modules, reserved, row, col, inOuter && (onRing || inCore));
    }
  }
}

function drawAlignmentPattern(modules: boolean[][], reserved: boolean[][], centerRow: number, centerCol: number) {
  for (let r = -2; r <= 2; r++) {
    for (let c = -2; c <= 2; c++) {
      const isDark = Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0);
      setFunctionModule(modules, reserved, centerRow + r, centerCol + c, isDark);
    }
  }
}

function bchFormatBits(ecBits: number, mask: number): number {
  const data = (ecBits << 3) | mask;
  let rem = data << 10;
  for (let i = 14; i >= 10; i--) {
    if ((rem >>> i) & 1) {
      rem ^= 0x537 << (i - 10);
    }
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function bchVersionBits(version: number): number {
  let rem = version << 12;
  for (let i = 17; i >= 12; i--) {
    if ((rem >>> i) & 1) {
      rem ^= 0x1f25 << (i - 12);
    }
  }
  return (version << 12) | rem;
}

function reserveFormatAndVersion(modules: boolean[][], reserved: boolean[][], version: number, size: number) {
  // Format information modules
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      reserved[8][i] = true;
      reserved[i][8] = true;
    }
  }
  for (let i = 0; i < 8; i++) {
    reserved[8][size - 1 - i] = true;
    if (i < 7) reserved[size - 1 - i][8] = true;
  }
  // Dark module
  setFunctionModule(modules, reserved, 4 * version + 9, 8, true);

  // Version info blocks for V7+
  if (version >= 7) {
    const vBits = bchVersionBits(version);
    for (let i = 0; i < 18; i++) {
      const bit = Boolean((vBits >>> i) & 1);
      const a = Math.floor(i / 3);
      const b = (i % 3) + size - 11;
      setFunctionModule(modules, reserved, a, b, bit);
      setFunctionModule(modules, reserved, b, a, bit);
    }
  }
}

function drawFormatInfo(modules: boolean[][], size: number, mask: number) {
  // EC Level M = 0b00; bit 14 (MSB) starts at (8,0)/(size-1,8), bit 0 (LSB) ends at (0,8)/(8,size-1).
  const bits = bchFormatBits(0b00, mask);
  for (let i = 0; i < 15; i++) {
    const bit = Boolean((bits >>> i) & 1);
    // Copy 1: top-left around finder
    if (i <= 5) {
      modules[i][8] = bit;
    } else if (i === 6) {
      modules[7][8] = bit;
    } else if (i === 7) {
      modules[8][8] = bit;
    } else if (i === 8) {
      modules[8][7] = bit;
    } else {
      modules[8][14 - i] = bit;
    }

    // Copy 2: top-right horizontal + bottom-left vertical
    if (i <= 7) {
      modules[8][size - 1 - i] = bit;
    } else {
      modules[size - 15 + i][8] = bit;
    }
  }
}

function maskCondition(mask: number, row: number, col: number): boolean {
  switch (mask) {
    case 0: return (row + col) % 2 === 0;
    case 1: return row % 2 === 0;
    case 2: return col % 3 === 0;
    case 3: return (row + col) % 3 === 0;
    case 4: return (Math.floor(row / 2) + Math.floor(col / 3)) % 2 === 0;
    case 5: return ((row * col) % 2) + ((row * col) % 3) === 0;
    case 6: return (((row * col) % 2) + ((row * col) % 3)) % 2 === 0;
    case 7: return (((row + col) % 2) + ((row * col) % 3)) % 2 === 0;
    default: return false;
  }
}

function computePenalty(modules: boolean[][]): number {
  const size = modules.length;
  let penalty = 0;

  // Rule 1: 5+ consecutive same-color modules in rows and columns
  for (let r = 0; r < size; r++) {
    let runRow = 1;
    let runCol = 1;
    for (let c = 1; c < size; c++) {
      if (modules[r][c] === modules[r][c - 1]) runRow++;
      else {
        if (runRow >= 5) penalty += 3 + (runRow - 5);
        runRow = 1;
      }
      if (modules[c][r] === modules[c - 1][r]) runCol++;
      else {
        if (runCol >= 5) penalty += 3 + (runCol - 5);
        runCol = 1;
      }
    }
    if (runRow >= 5) penalty += 3 + (runRow - 5);
    if (runCol >= 5) penalty += 3 + (runCol - 5);
  }

  // Rule 2: 2x2 blocks
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const color = modules[r][c];
      if (modules[r][c + 1] === color && modules[r + 1][c] === color && modules[r + 1][c + 1] === color) {
        penalty += 3;
      }
    }
  }

  // Rule 3: Finder-like patterns in rows and columns
  const patternA = [true, false, true, true, true, false, true, false, false, false, false];
  const patternB = [false, false, false, false, true, false, true, true, true, false, true];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c <= size - 11; c++) {
      let rowA = true, rowB = true, colA = true, colB = true;
      for (let k = 0; k < 11; k++) {
        if (modules[r][c + k] !== patternA[k]) rowA = false;
        if (modules[r][c + k] !== patternB[k]) rowB = false;
        if (modules[c + k][r] !== patternA[k]) colA = false;
        if (modules[c + k][r] !== patternB[k]) colB = false;
      }
      if (rowA || rowB) penalty += 40;
      if (colA || colB) penalty += 40;
    }
  }

  // Rule 4: Balance of dark modules
  let darkCount = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (modules[r][c]) darkCount++;
    }
  }
  const percent = (darkCount * 100) / (size * size);
  const k = Math.floor(Math.abs(percent - 50) / 5);
  penalty += k * 10;

  return penalty;
}

export function generateQrMatrix(text: string): QrMatrix {
  if (!text) {
    throw new Error("Nội dung QR không được rỗng.");
  }

  const bytes = new TextEncoder().encode(text);
  const spec = VERSION_SPECS_M.find((item) => bytes.length <= item.maxBytes);
  if (!spec) {
    throw new Error("Nội dung QR vượt quá dung lượng hỗ trợ.");
  }

  const size = 21 + 4 * (spec.version - 1);
  const dataCodewords = encodeDataBits(bytes, spec);
  const messageBits = buildFinalMessageBits(dataCodewords, spec);

  const { modules: baseModules, reserved } = createEmptyGrid(size);
  drawFinderPattern(baseModules, reserved, 0, 0, size);
  drawFinderPattern(baseModules, reserved, 0, size - 7, size);
  drawFinderPattern(baseModules, reserved, size - 7, 0, size);

  for (let i = 8; i < size - 8; i++) {
    const bit = i % 2 === 0;
    setFunctionModule(baseModules, reserved, 6, i, bit);
    setFunctionModule(baseModules, reserved, i, 6, bit);
  }

  for (const rCenter of spec.alignmentCenters) {
    for (const cCenter of spec.alignmentCenters) {
      const overlapsTopLeft = rCenter <= 8 && cCenter <= 8;
      const overlapsTopRight = rCenter <= 8 && cCenter >= size - 8;
      const overlapsBottomLeft = rCenter >= size - 8 && cCenter <= 8;
      if (!overlapsTopLeft && !overlapsTopRight && !overlapsBottomLeft) {
        drawAlignmentPattern(baseModules, reserved, rCenter, cCenter);
      }
    }
  }

  reserveFormatAndVersion(baseModules, reserved, spec.version, size);

  // Place data bits in upward/downward zigzag columns
  let bitIdx = 0;
  let upward = true;
  for (let col = size - 1; col >= 1; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < size; step++) {
      const row = upward ? size - 1 - step : step;
      for (let dx = 0; dx < 2; dx++) {
        const c = col - dx;
        if (!reserved[row][c]) {
          baseModules[row][c] = bitIdx < messageBits.length ? messageBits[bitIdx] === 1 : false;
          bitIdx++;
        }
      }
    }
    upward = !upward;
  }

  let bestMask = 0;
  let bestPenalty = Number.POSITIVE_INFINITY;
  let bestModules = baseModules;

  for (let mask = 0; mask < 8; mask++) {
    const candidate = baseModules.map((row, r) =>
      row.map((val, c) => (reserved[r][c] ? val : maskCondition(mask, r, c) ? !val : val)),
    );
    drawFormatInfo(candidate, size, mask);
    const penalty = computePenalty(candidate);
    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      bestMask = mask;
      bestModules = candidate;
    }
  }

  void bestMask;
  return { version: spec.version, size, modules: bestModules };
}

export function buildQrSvgPath(matrix: QrMatrix): string {
  const parts: string[] = [];
  for (let r = 0; r < matrix.size; r++) {
    for (let c = 0; c < matrix.size; c++) {
      if (matrix.modules[r][c]) {
        parts.push(`M${c} ${r}h1v1h-1z`);
      }
    }
  }
  return parts.join("");
}
