# Backend Hậu–Huy and Hiếu frontend implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One backend with Hậu's workflows and Huy's data features, then a real, secure frontend for Hiếu.

**Architecture:** Keep Hậu's domain model, ApplicationDbContext, security and state machines as the single source of truth. Port Huy's activity read, feedback, report and notification features onto that model; retain both git histories on an isolated integration branch. Next.js BFF calls the one backend from server-only services and exposes protected forms/UI; mock preview remains dev-only.

**Tech Stack:** .NET SDK 11.0.100, EF Core 11, SQL Server; Next 16.5.0, React 19.3.1, Node 26.14.0, TypeScript 6.0.3.

**Spec:** [assignment](../../../Phan_cong_Nhom_2_Code_va_Bao_cao_2_mon.docx) (original untracked in main; see also `docs/BAN_GIAO_BACKEND.md` and the user-approved integration discussion). Existing contract is provisional until merged code passes tests.

## Global Constraints

- Do not touch original `main` worktree, or push/merge into remote main. Branch `integration/backend-hieu` is isolated.
- Preserve Hậu's auth/ownership, refresh rotation, registration/capacity/QR/finalization semantics, and tests. Preserve Huy's relevant feature logic and tests; adapt where data models conflict instead of copying incompatible host/context.
- Keep one JWT issuer/audience/role+organization_id policy and one DbContext/schema. Browser never gets readable token; demo cookie only in development+mock. No bypass of auth/security checks.
- Guid internally, string IDs in JSON, ISO8601 date/time, `/api/v1` routes; role `student|organizer`; no secrets committed.
- Build/tests each slice; distinguish InMemory from SQL concurrency evidence. Missing Docker daemon must not be falsely described as successful SQL/container testing.

## Review Focus

- Organizer cross-organization access should be 403 (or hidden per endpoint), based on signed claim `organization_id`, not client parameters.
- Student feedback eligibility with a *manual* valid present mark should follow the same participation truth as QR, without relying on missing AttendanceRecord rows.
- Simultaneous approval of last capacity and duplicate registration must remain transactional on SQL, not only appear green in InMemory tests.
- Refresh token reuse/revocation and cross-origin mutation should fail closed in API/BFF; never leak token in rendered HTML or client JS.
- Empty/malformed pagination, draft/cancelled status, expired QR, double-finalize and HTML-escaped Vietnamese text must not cause incorrect state.

---

### Task 1: Merge histories and canonical schema

**Files:** Resolve `backend/{Domain,Application,Infrastructure,WebAPI}/...` shared files; add `backend/Domain/Entities/{ActivityFeedback,Notification}.cs`, `backend/Domain/Enums/NotificationType.cs`; modify `backend/Infrastructure/Persistence/ApplicationDbContext.cs` and specific EF configurations; tests in `tests/backend/Volunteer.Tests/`.

**Interfaces:** Hậu `ActivityRegistration.AttendanceStatus/RecordedHours` is canonical attendance; `ApplicationDbContext.ActivityFeedbacks/Notifications` exposes Huy additions; activity approved count derived from registrations, not persisted duplicate. `organization_id` claim stays canonical.

- [ ] **Step 1:** Capture baseline `git log`, branch references, test count; merge Huy history `--no-commit --no-ff` and inventory every conflict, no wholesale ours/theirs across repository.
- [ ] **Step 2:** Add failing integration tests: both branches' core operations resolve against one service provider/DbContext; notification and feedback entities have unique indexes and attendance audit remains mapped.
- [ ] **Step 3:** Resolve shared project/DI/domain/schema files intentionally, annotate decisions in integration notes; use Hậu's BaseEntity/auth/workflow, add Huy models and maps without duplicate EF configuration.
- [ ] **Step 4:** Run `dotnet test tests/backend/Volunteer.Tests/Volunteer.Tests.csproj --filter FullyQualifiedName!~SqlServerIntegrationTests`, expecting all existing + new InMemory cases pass; commit schema/history resolution.

### Task 2: Activity queries and DTO wire contract

**Files:** Port Huy `Application/Activities/*`, `Application/Common/PagedResult.cs`, `Infrastructure/Services/ActivityQueryService.cs`, `WebAPI/Controllers/ActivitiesController.cs`; modify Hậu `Infrastructure/DependencyInjection.cs`, relevant domain status mapper; tests activities API.

**Interfaces:** `GET /api/v1/activities?page&pageSize&search&category&status&mineOnly`; `GET /api/v1/activities/{id}`; `{items,page,pageSize,totalCount}`; activity status `open|closed|completed` public, `draft|cancelled` to owner only. Query uses Hậu DbContext and Hậu `ICurrentUser` (including `organization_id` claim).

- [ ] **Step 1:** Add failing HTTP tests for student published list, organizer mineOnly, foreign draft forbidden, pagination/filters and totalCount.
- [ ] **Step 2:** Port query and mapper; compute approvedCount from approved registrations; normalize search in database-compatible way (no client-only accidental full-table scan). Keep role ownership enforced server-side.
- [ ] **Step 3:** Run focused activities tests, full non-SQL backend tests and build; commit.

### Task 3: Persistent notifications and reports/feedback

**Files:** Port Huy `Application/{Notifications,Feedbacks,Reports}/*`, `Infrastructure/Services/{NotificationService,FeedbackService,ReportQueryService}.cs`, `WebAPI/Controllers/{Feedbacks,Reports}.cs`; add `NotificationsController.cs`; change Hậu `INotificationService` adapter/DI; tests.

**Interfaces:** Keep Hậu `SendAsync(Guid,string,string,CancellationToken)` as workflow hook with persisted rows; Huy inbox read/unread interface as separate query service or adapter. `POST/GET /api/v1/activities/{id}/feedbacks`, GET report activity/org, GET `/api/v1/me/notifications`, unread count and mark-read endpoint. Use `AttendanceStatus.Present` and `RecordedHours` as canonical truth, including authorized manual attendance.

- [ ] **Step 1:** Add failing API tests for notification after approval/finalize, inbox owner isolation, feedback eligibility/duplicate, report totals/foreign organizer.
- [ ] **Step 2:** Port services and controllers to ApplicationDbContext, map Huy exceptions to existing ProblemDetails policy without exposing stack; no NoOp notification registration in production.
- [ ] **Step 3:** Run focused and full non-SQL backend tests; commit.

### Task 4: Complete missing backend UI dependencies

**Files:** Activity management service/controller in `backend/Application/Activities`, `backend/WebAPI/Controllers/ActivitiesController.cs`; export service/controller and package if necessary; tests; migration creation only on canonical context if SQL test/dev DB setup allows safe schema creation.

**Interfaces:** Organizer create/edit own activity with explicit draft/publish/state and validated dates/capacity; export XLSX file response with approved/attendance/hours from same report truth, not JSON. No new user roles or inferred org from body.

- [ ] **Step 1:** Add failing API tests for cross-org mutation, invalid state/date, export authorized/unauthorized and row/total parity.
- [ ] **Step 2:** Implement minimal endpoints and tests without changing Hậu workflows. Generate only one EF migration from canonical schema; do not apply destructive migrations to existing user DB.
- [ ] **Step 3:** Run build, non-SQL suite and SQL tests if safe SQL environment configured; commit. Record what was not exercised.

### Task 5: Secure BFF/auth and activity/profile frontend

**Files:** `frontend/src/lib/server/{session,api-client}.ts`, new server-only service modules, `frontend/src/app/{actions,dang-nhap,dang-ky}`, `frontend/src/proxy.ts`, activity pages, profile page, `frontend/src/types/domain.ts`, `frontend/tests/*`.

**Interfaces:** `DATA_MODE=api` uses server-issued HttpOnly/Secure(in production)/SameSite cookies, verifies `/auth/me`, refresh rotation/revoke, Origin/CSRF mutation protections; mock remains dev-only. API service supports JSON, 204, file separately; only activity GET/list and profile GET/PATCH use real backend. No session trust in proxy cookie alone.

- [ ] **Step 1:** Write failing tests for auth/session validation, DTO mapping, no token exposure, and error states.
- [ ] **Step 2:** Implement BFF, forms, activity list/detail and profile with pending/empty/error states; read installed Next `node_modules/next/dist/docs` guidance before edits.
- [ ] **Step 3:** Run npm lint/typecheck/test/build, backend test subset; commit.

### Task 6: Complete volunteer and organizer workflows

**Files:** Dedicated pages or routed modules under `frontend/src/app/(portal)/{sinh-vien,ban-to-chuc}`, server actions/services, components/CSS/tests.

**Interfaces:** Student registration/cancel/history, organizer approve/reject/manual attendance/QR/finalize, notifications, feedback, report/export and activity management use final APIs with role-specific UI. Camera requires user gesture, HTTPS, permission error and stream cleanup; no token/QR secret in logs.

- [ ] **Step 1:** Write failing tests per user flow and state conflict (409, expired token, forbidden, empty).
- [ ] **Step 2:** Implement one vertical flow at a time, run focused tests and commit each slice.
- [ ] **Step 3:** Run npm lint/typecheck/test/build; verify real UI with browser agent against a development server using legitimate test accounts. Commit.

### Task 7: Handover, deployment prep, review

**Files:** README, frontend Dockerfile/compose adjustments, env examples, docs/walkthrough and integration notes; no live paid Azure deploy by default.

- [ ] **Step 1:** Document exact env and startup for one backend+frontend, migration/seed, limitations, security notes and test matrix.
- [ ] **Step 2:** Run final .NET tests (SQL subset only if available), frontend lint/typecheck/test/build, browser/mobile checks; record outputs including warnings/blocked checks.
- [ ] **Step 3:** Request fresh code/security review, fix important issues with RED→GREEN test, inspect diff and original main status, commit local only.
