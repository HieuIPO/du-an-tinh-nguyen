import test from "node:test";
import assert from "node:assert/strict";
import { buildQrSvgPath, generateQrMatrix } from "../src/lib/attendance-qr.ts";

function maskAt(mask: number, row: number, col: number): boolean {
  switch (mask) {
    case 0: return (row + col) % 2 === 0;
    case 1: return row % 2 === 0;
    case 2: return col % 3 === 0;
    case 3: return (row + col) % 3 === 0;
    case 4: return (Math.floor(row / 2) + Math.floor(col / 3)) % 2 === 0;
    case 5: return ((row * col) % 2) + ((row * col) % 3) === 0;
    case 6: return (((row * col) % 2) + ((row * col) % 3)) % 2 === 0;
    case 7: return (((row + col) % 2) + ((row * col) % 3)) % 2 === 0;
    default: throw new Error(`Bad mask ${mask}`);
  }
}

function bchFormatCheck(raw15: number): { ecBits: number; mask: number } {
  const unmasked = raw15 ^ 0x5412;
  let rem = unmasked;
  for (let i = 14; i >= 10; i--) {
    if ((rem >>> i) & 1) rem ^= 0x537 << (i - 10);
  }
  assert.equal(rem, 0, "Format BCH remainder must be 0");
  return { ecBits: (unmasked >>> 13) & 0b11, mask: (unmasked >>> 10) & 0b111 };
}

function readFormatCopies(modules: boolean[][]): { ecBits: number; mask: number } {
  const size = modules.length;
  let copy1 = 0;
  let copy2 = 0;
  for (let i = 14; i >= 0; i--) {
    let b1: boolean;
    if (i <= 5) b1 = modules[i][8];
    else if (i === 6) b1 = modules[7][8];
    else if (i === 7) b1 = modules[8][8];
    else if (i === 8) b1 = modules[8][7];
    else b1 = modules[8][14 - i];
    copy1 = (copy1 << 1) | (b1 ? 1 : 0);

    const b2 = i <= 7 ? modules[8][size - 1 - i] : modules[size - 15 + i][8];
    copy2 = (copy2 << 1) | (b2 ? 1 : 0);
  }
  assert.equal(copy1, copy2, "Both format info copies must match");
  return bchFormatCheck(copy1);
}

function extractBytePayload(text: string): string {
  const matrix = generateQrMatrix(text);
  const { size, version, modules } = matrix;
  const { ecBits, mask } = readFormatCopies(modules);
  assert.equal(ecBits, 0b00, "EC level must be M (00)");

  const alignMap: Record<number, number[]> = {
    1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30],
    6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50],
  };

  if (version >= 7) {
    let v1 = 0;
    let v2 = 0;
    for (let i = 17; i >= 0; i--) {
      const a = Math.floor(i / 3);
      const b = (i % 3) + size - 11;
      v1 = (v1 << 1) | (modules[a][b] ? 1 : 0);
      v2 = (v2 << 1) | (modules[b][a] ? 1 : 0);
    }
    assert.equal(v1, v2, "Version info copies must match");
    assert.equal((v1 >>> 12) & 0x3f, version);
  }

  const reserved = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  for (let r = 0; r <= 8; r++) {
    for (let c = 0; c <= 8; c++) reserved[r][c] = true;
    for (let c = size - 8; c < size; c++) reserved[r][c] = true;
  }
  for (let r = size - 8; r < size; r++) {
    for (let c = 0; c <= 8; c++) reserved[r][c] = true;
  }
  for (let i = 0; i < size; i++) {
    reserved[6][i] = true;
    reserved[i][6] = true;
  }
  for (const rc of alignMap[version]) {
    for (const cc of alignMap[version]) {
      if ((rc <= 8 && cc <= 8) || (rc <= 8 && cc >= size - 8) || (rc >= size - 8 && cc <= 8)) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) reserved[rc + dr][cc + dc] = true;
      }
    }
  }
  if (version >= 7) {
    for (let i = 0; i < 6; i++) {
      for (let j = size - 11; j < size - 8; j++) {
        reserved[i][j] = true;
        reserved[j][i] = true;
      }
    }
  }

  const bits: number[] = [];
  let upward = true;
  for (let col = size - 1; col >= 1; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < size; step++) {
      const row = upward ? size - 1 - step : step;
      for (let dx = 0; dx < 2; dx++) {
        const c = col - dx;
        if (!reserved[row][c]) {
          const val = modules[row][c];
          bits.push((maskAt(mask, row, c) ? !val : val) ? 1 : 0);
        }
      }
    }
    upward = !upward;
  }

  const codewords: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    let b = 0;
    for (let k = 0; k < 8; k++) b = (b << 1) | bits[i + k];
    codewords.push(b);
  }

  // De-interleave blocks for V1..V10 M
  const specs: Record<number, { groups: [number, number][] }> = {
    1: { groups: [[1, 16]] },
    2: { groups: [[1, 28]] },
    3: { groups: [[1, 44]] },
    4: { groups: [[2, 32]] },
    5: { groups: [[2, 43]] },
    6: { groups: [[4, 27]] },
    7: { groups: [[4, 31]] },
    8: { groups: [[2, 38], [2, 39]] },
    9: { groups: [[3, 36], [2, 37]] },
    10: { groups: [[4, 43], [1, 44]] },
  };
  const blocks: number[][] = [];
  for (const [cnt, len] of specs[version].groups) {
    for (let i = 0; i < cnt; i++) blocks.push(new Array<number>(len));
  }
  const maxLen = Math.max(...blocks.map((b) => b.length));
  let ptr = 0;
  for (let i = 0; i < maxLen; i++) {
    for (const block of blocks) {
      if (i < block.length) block[i] = codewords[ptr++];
    }
  }
  const dataBytes = blocks.flat();
  const dataBits: number[] = [];
  for (const byte of dataBytes) {
    for (let b = 7; b >= 0; b--) dataBits.push((byte >>> b) & 1);
  }
  const readInt = (start: number, len: number) => {
    let v = 0;
    for (let i = 0; i < len; i++) v = (v << 1) | dataBits[start + i];
    return v;
  };
  assert.equal(readInt(0, 4), 0b0100, "Byte mode indicator");
  const countBits = version >= 10 ? 16 : 8;
  const charCount = readInt(4, countBits);
  const out = new Uint8Array(charCount);
  for (let i = 0; i < charCount; i++) {
    out[i] = readInt(4 + countBits + i * 8, 8);
  }
  return new TextDecoder().decode(out);
}

test("generateQrMatrix encodes and round-trips short, 128-byte, and V10 payloads cleanly", () => {
  const samples = [
    "HELLO WORLD",
    `vqr1:11111111-2222-3333-4444-555555555555:${"AbCdEfGhIj_0123456789".repeat(4)}Xy`,
    "A".repeat(210),
  ];
  for (const sample of samples) {
    const matrix = generateQrMatrix(sample);
    assert.equal(extractBytePayload(sample), sample);
    const path = buildQrSvgPath(matrix);
    assert.ok(path.startsWith("M"));
    assert.ok(path.includes("h1v1h-1z"));
  }
});

test("generateQrMatrix rejects empty or over-capacity text", () => {
  assert.throws(() => generateQrMatrix(""));
  assert.throws(() => generateQrMatrix("x".repeat(400)));
});
