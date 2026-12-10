# Administrative certificate layout implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax.

**Goal:** Redesign only the PDF renderer into a formal Vietnamese administrative composition, with an explicitly non-official test disclaimer.

**Architecture:** Keep `ICertificatePdfRenderer.Render(CertificateSnapshot)` and immutable persisted bytes unchanged. Bundle Noto Serif regular/bold with OFL and render a two-column heading, centered title, prose/body, date and footer in QuestPDF.

**Tech Stack:** QuestPDF 2026.9.2, net11.0, xUnit, Noto Serif OFL TTF, pdftoppm/pdfinfo/pdftotext.

**Spec:** `docs/superpowers/specs/2026-12-10-certificate-administrative-layout-design.md`.

## Global constraints

- No API/domain/migration/eligibility/storage changes, no retroactive regeneration, no official seal/signature/school identity.
- Preserve all pre-existing candidate edits and main worktree, no merge/push/runtime install/server.
- Keep Vietnamese glyphs, long-value wrapping and bounded PDF size.

## Review focus

- Names and organization titles exceeding a line wrap without clipping.
- Quốc hiệu and subtitle readable with a genuine serif regular/bold face.
- Test-only disclaimer readable, not hidden by footer or page break.
- Old issued PDFs remain byte-identical because only new renderer changes.
- Font license copied for output/publish deployment.

### Task: Font and provenance

**Files:** `backend/Infrastructure/Fonts/*`, `backend/Infrastructure/Volunteer.Infrastructure.csproj`, `backend/Infrastructure/Services/CertificatePdfRenderer.cs`, `backend/Infrastructure/Fonts/README.md`.

- [x] Verify static Noto Serif regular/bold and OFL in official release archive; download through sanctioned URL.
- [x] Include both font files and license for output/publish; record SHA-256 and source.
- [x] Register both once and set default family to Noto Serif; build and generate a Vietnamese glyph smoke test.

### Task: Administrative renderer

**Files:** `backend/Infrastructure/Services/CertificatePdfRenderer.cs`, `tests/backend/Volunteer.Tests/CertificateApiTests.cs`.

- [x] Preserve long-field test (200-char name/activity/organization; 50-char code; PDF <= 5 MiB) and add realistic synthetic sample test asserting PDF signature/size. **Text content is a separate manual artifact gate, not an automated xUnit assertion:** run `pdftotext -layout -enc UTF-8 certificate-administrative-preview.pdf -` and confirm `GIẤY XÁC NHẬN`, `Nguyễn Minh An`, `SV20260001`, `BẢN THỬ NGHIỆM`, `Không phải giấy xác nhận chính thức của nhà trường.`; repeat after future layout edits.
- [x] Implement two-column header, centered title/subtitle, prose details, formal issue date, footer GUID and test notice without seal/signature.
- [x] Run focused tests and adjust wrapping/spacing for one-page realistic sample and stress sample.

### Task: Deliver preview

**Files:** artifact preview PDF/PNG and `docs/BAN_GIAO_GIAY_XAC_NHAN_CHO_HAU.md`.

- [x] Generate actual renderer output for realistic synthetic preview in artifact directory; keep old stress PDF separate.
- [x] Check pdfinfo/pdftotext/fonts and render PNG; inspect pixels if available, otherwise disclose limitation and ask user to judge preview.
- [x] Run Release build, non-SQL regression, `git diff --check`; update handoff note that only newly issued bytes use new layout.
