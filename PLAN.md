# GATE CS 2027 prep app: PLAN

Exam 6 Feb 2027 (Sat). Plan window 13 Nov 2026 to 5 Feb 2027 = 85 days. Target 70+/100.
Location: `C:\Users\RDJ\Documents\gate-cs-2027` (own git repo, separate from the TraceLayer repo).

## 0. Decisions I need from you (defaults in bold)

1. **Drill pool is too small for Phase 1.** Phase 1 asks for about 1,300 questions (42 daily drills x 20, 47 sprints x 10, weekly tests). Only 2017 to 2022 (8 papers, about 520 questions) are allowed before the 2023-26 papers unlock. So questions will repeat. **Default: the picker prefers never-attempted questions, then least-recently attempted, and tops up a topic from its subject when the topic runs short. The Today screen shows "pool low" when it happens.** Papers 2017 to 2022 are not held back for their full-paper dates (that would empty the pool), so some of those papers will be partly seen by their sitting date. Only 2023 to 2026 are locked, as you specified.
2. **Unlock rule:** a locked paper unlocks for drills and re-solves after its last scheduled sitting. 2026 CS-1 unlocks after its second attempt on 13 Jan (it stays out of drills between the baseline and then).
3. **Timezone:** all plan dates and "today" use **Asia/Kolkata** (stored in settings), because Vercel runs in UTC.
4. **Region:** **Atlas AWS Mumbai (ap-south-1) and Vercel `bom1`.** Tell me if you want another region.
5. **Today is day 1.** The app will not exist for days 1 and 2. Roll-forward treats them as missed unless you tick them manually. The baseline (14 Nov) is a fixed date, so you can sit it on paper and enter answers later, or accept that it will be missed.
6. **Verification of the live site:** I cannot type your APP_PASSWORD into a login form. I will check everything that does not need the password and give you one command (`npm run smoke:live`, reads the password from your shell) that runs the authenticated checks.
7. **Next.js version:** latest stable at scaffold time. From v16 `middleware.ts` is called `proxy.ts`; the logic is the same.
8. Docker is not installed. **Build and test run against an in-memory MongoDB (mongodb-memory-server); no Docker, local mongod or Atlas is needed until deploy.** `docker-compose.yml` stays as an optional extra. Atlas is supplied by you at the end; only MONGODB_URI changes.
9. **Agreed changes (after review):** mark, key and tag in one pass; mark papers in order of use; accept-all-suggestions per paper; custom drill-only sources; in-memory Mongo; read-only Today screen from step 2. Next 16 is current, so the middleware file is `proxy.ts`.

## 1. Architecture

```
Browser (device)                              Vercel (Next.js, bom1)                 Atlas M0
------------------------------               ---------------------------            -------------
IndexedDB (Dexie)                             middleware: verify cookie (jose)      papers, questions,
  pdfs   {paperId, sha256, blob}              /api/* route handlers (Node runtime)  planDays, sittings,
  crops  {key, blob}                          lib/db.ts  cached MongoClient         errorLog, settings,
pdf.js renders pages -> canvas -> crops       lib/scoring, plan, timer (pure)       loginAttempts (TTL)
React UI (App Router, client components)
```

- **Privacy invariant:** request bodies never contain PDF bytes, images or text. The only paper data sent is SHA-256, page count, filename, and region fractions. Text from pdf.js is used in the browser to suggest boundaries and discarded.
- **Pure core in `src/core/`** (no I/O, fully unit-tested): `scoring.ts`, `timer.ts`, `plan/generate.ts`, `plan/rollForward.ts`, `regions.ts`, `drillPicker.ts`, `csv.ts`. Route handlers and UI are thin.
- **Mongo:** `lib/db.ts` keeps one `MongoClient` in `globalThis`, `maxPoolSize: 5`, `ensureIndexes()` runs once per instance (idempotent). Only single-document atomic updates are used, so no transactions are needed and local standalone `mongod` works.
- **Auth:** `POST /api/auth/login` compares APP_PASSWORD (SHA-256 both sides, `timingSafeEqual`), sets cookie `tl_session`: JWT HS256 via jose signed with SESSION_SECRET, 30-day expiry, `httpOnly`, `secure` (production and any https), `sameSite=strict`. Middleware allows only `/login`, `/api/auth/login`, `/_next/*`, favicon; pages redirect to `/login?next=`, APIs return 401. Rate limit: failures stored in `loginAttempts {key, at}`; TTL index 15 min; 5 failures per key per window then 429, plus a global cap of 30. Key = hashed client IP. No signup, no users collection.
- **Timer (server-authoritative):** sitting lifecycle `prepared -> active -> submitted`.
  1. `POST /api/sittings` freezes the question list (drill selection happens server-side from the `linkedPaperIds` the client sends) and returns it. No clock yet.
  2. Client renders and caches every crop. A progress bar blocks Start until all are cached (placeholders count as failures that block, except in the resume case below).
  3. `POST /api/sittings/:id/start` sets `startedAt = now`, `durationMs`, `deadlineAt` on the server. Idempotent.
  4. Client countdown = `deadlineAt - (Date.now() + offset)`, where offset comes from `serverNow` returned by every sitting response (re-synced on focus and every 60 s, RTT-compensated). Refresh or reopen resumes the same clock. No pause.
  5. Answer writes: `updateOne({_id, status:'active', deadlineAt:{$gt:now}}, {$set:{"answers.<qid>":...}, $inc:{rev:1}})`. After expiry it returns 409.
  6. Expiry: any read of an active sitting past its deadline finalizes it (lazy auto-submit, so reopening after the deadline works without a cron). `GET /api/today` and the dashboard also sweep expired sittings.
  7. Submit: read doc, score it, `updateOne({_id, status:'active', rev})` setting `status:'submitted'`, `result`, `submittedAt`, `submitReason`. If `rev` moved (a late autosave) retry. If already submitted it returns the stored result, so it is idempotent.
  8. Resume on a device where the paper is not linked: the exam screen shows the "Link this paper" panel and a live clock, and the palette still accepts answers.
- **Autosave:** debounced 400 ms, queued in memory and `localStorage` fallback, exponential retry, offline indicator, flush on `visibilitychange`/`beforeunload`. Writes carry a client sequence number so out-of-order retries cannot overwrite newer answers.
- **Rendering:** `regionToPixels(region, viewport)` maps fractions to pixels at any scale. A question is drawn region by region at 2x, stitched vertically with a small gap into one canvas, saved as a PNG/WebP Blob in Dexie under key `paperId:sha256:questionId:regionsHash:scale`. Re-marking or a new hash changes the key, so stale crops are never shown. Unlinked paper means a placeholder with a "Link this paper" action; nothing else blocks.
- **PDF link flow:** drag-drop one or many; `crypto.subtle.digest('SHA-256')`; match by stored hash, else by filename guess on first link (year, set, CS-1/CS-2); store Blob in Dexie; PUT `{sha256, pageCount, filename}` to Mongo. Different hash than stored: warn "regions may not line up", offer Keep stored regions (accept new hash) or Re-mark (clears regions, keeps keys and tags). Call `navigator.storage.persist()`.
- **Mark tool:** pages rendered at 2x. Boundary suggestion scans the text layer for `Q.<n>` (and GA/CS sections for papers up to 2020), draws a box from a label to the next label (clipped to margins), and shows draggable/resizable boxes. Keys: `Enter` confirm and next, `N` next, `P` prev, `R` add a second region, `Del` remove region, arrows nudge, `M/S/T` type, `1/2` marks. Each confirm saves to Mongo immediately, so a paper can be finished later. Defaults come from the paper's layout. If auto-suggest finds nothing for a paper, boxes are drawn by hand.
- **Numbering:** `number` is 1 to 65 in paper order for every paper. Papers up to 2020 also store `label` ("GA 4", "CS 12"). CSV import accepts either `GA 4` or a plain number.
- **Marks defaults:** Q1-Q65 format: 1-5 GA 1 mark, 6-10 GA 2 marks, 11-35 CS 1 mark, 36-65 CS 2 marks (total 100). Up to 2020: GA 1-5 at 1, GA 6-10 at 2, CS 1-25 at 1, CS 26-55 at 2 (total 100). The key's marks override.
- **Scoring:** MCQ wrong costs marks/3 (1/3 or 2/3). MSQ all-or-nothing, no negative. NAT correct if within `[min,max]`, no negative. Key kinds: `mcq {answer}`, `msq {answers[]}`, `nat {min,max}`, plus `mta` (marks to all, for dropped questions). Skipped = 0.
- **Syllabus:** `settings.syllabus` holds the subject/topic tree with `inSyllabus2027` flags. 2027 changes are preset: Networks loses UDP, ARP, DHCP, ICMP, SMTP, FTP, email, flooding; COA loses magnetic disk; Digital logic gains explicit K-maps and tabular method. Out-of-syllabus topics are excluded from drills and from the plan's pickers; question docs carry a denormalized `inSyllabus2027`.
- **UI:** Tailwind, CSS-variable light/dark themes (system default plus toggle), mobile-first, all flows keyboard-reachable, focus rings, ARIA labels on palette and dialogs.

## 2. Data model (MongoDB)

| Collection | Shape (abridged) | Indexes |
|---|---|---|
| `papers` | `_id`(slug e.g. `2024-cs1`), `year`, `set`, `format:'ga-cs'\|'q65'`, `filename`, `sha256`, `pageCount`, `unseenUntil` (date or null), `markedCount` | unique `_id` |
| `questions` | `_id`, `paperId`, `number`, `label?`, `section:'GA'\|'CS'`, `marks`, `type:'MCQ'\|'MSQ'\|'NAT'`, `regions:[{page,x,y,w,h}]`, `key:{kind,...}`, `subject`, `topic`, `inSyllabus2027`, `notes` | `{paperId:1, number:1}` unique; `{subject:1, topic:1}` |
| `planDays` | `_id`(day 1-85), `date`, `originalDate`, `phase`, `block`, `fixed`, `status:'pending'\|'done'\|'skipped'\|'lapsed'`, `study{title,subject,topics,done}`, `sittings[{slot,kind,spec,sittingId,done}]`, `errorLogTask{done}` | `{date:1}` |
| `sittings` | `kind:'full'\|'drill'\|'weekly'\|'sprint'\|'resolve'\|'subject'`, `planDayId?`, `paperId?`, `status`, `qsnap:[{qid,number,type,marks,key}]`, `startedAt`, `durationMs`, `deadlineAt`, `rev`, `answers:{qid:{response,state,timeMs,visits,seq}}`, `result{score,gaScore,csScore,negative,perQuestion[]...}`, `submittedAt`, `submitReason` | `{startedAt:-1}`; `{status:1, deadlineAt:1}` |
| `errorLog` | `questionId`, `sittingId`, `subject`, `topic`, `cause:'concept'\|'calc'\|'misread'\|'time'\|'guess'`, `fix`, `resolvedAt?`, `createdAt` | `{questionId:1}`; `{createdAt:-1}` |
| `settings` | single doc `_id:'app'`: tz, syllabus tree, calculator/theme prefs, selected `weakSubjects` cache | n/a |
| `loginAttempts` | `{key, at}` | TTL on `at`, 900 s |

Documents stay small (the biggest, a sitting, is about 15-20 KB). No binary data, no paper text.

## 3. The 85-day plan (generated by `plan/generate.ts` from these rules)

Legend: 📌 = fixed (full-paper) date, never moved by roll-forward. Drill = N questions / minutes. Every day also has an **error-log task** (log cause and one-line fix for each wrong or skipped question from that day's sittings; on days with no sittings, skim the top error-log fixes). Weekly tests on Sundays draw only from topics covered so far in that week's subject. Sprint rotation in sitting 2: Discrete maths, Linear algebra, Probability, Calculus in order across non-Wednesday days, Aptitude every Wednesday. "Weakest" is resolved when the day opens, from the baseline result first, then the error log (marks lost by subject).

Counts checked by script: 85 days; phases 49 / 14 / 19 / 3; 16 full-paper sittings covering all 15 papers (2026 CS-1 twice); 7 Sunday weekly tests; Phase 3 papers on alternate days ending 2 Feb.

| # | Date | Day | Ph | Study task | Sitting 1 | Sitting 2 |
|--:|---|---|:-:|---|---|---|
| 1 | 2026-11-13 | Fri | 1 | Programming & DS: pointers, recursion | Drill: pointers, recursion 20q/55m | Sprint: Discrete maths 10q/25m |
| 2 | 2026-11-14 | Sat | 1 | Programming & DS: stacks, queues (light, baseline day) | FULL 2026 CS-1 (baseline, 65q/180m) 📌 | – |
| 3 | 2026-11-15 | Sun | 1 | Programming & DS: linked lists | Weekly test Programming & DS (pointers..linked lists) 30q/90m | Sprint: Linear algebra 10q/25m |
| 4 | 2026-11-16 | Mon | 1 | Programming & DS: trees | Drill: trees 20q/55m | Sprint: Probability 10q/25m |
| 5 | 2026-11-17 | Tue | 1 | Programming & DS: BSTs | Drill: BSTs 20q/55m | Sprint: Calculus 10q/25m |
| 6 | 2026-11-18 | Wed | 1 | Programming & DS: heaps | Drill: heaps 20q/55m | Sprint: Aptitude 10q/25m |
| 7 | 2026-11-19 | Thu | 1 | Programming & DS: mixed C and DS revision | Drill: mixed C and DS revision 20q/55m | Sprint: Discrete maths 10q/25m |
| 8 | 2026-11-20 | Fri | 1 | Algorithms: complexity, recurrences | Drill: complexity, recurrences 20q/55m | Sprint: Linear algebra 10q/25m |
| 9 | 2026-11-21 | Sat | 1 | Algorithms: sorting, searching | Drill: sorting, searching 20q/55m | Sprint: Probability 10q/25m |
| 10 | 2026-11-22 | Sun | 1 | Algorithms: hashing | Weekly test Algorithms (complexity..hashing) 30q/90m | Sprint: Calculus 10q/25m |
| 11 | 2026-11-23 | Mon | 1 | Algorithms: greedy | Drill: greedy 20q/55m | Sprint: Discrete maths 10q/25m |
| 12 | 2026-11-24 | Tue | 1 | Algorithms: divide and conquer | Drill: divide and conquer 20q/55m | Sprint: Linear algebra 10q/25m |
| 13 | 2026-11-25 | Wed | 1 | Algorithms: dynamic programming | Drill: dynamic programming 20q/55m | Sprint: Aptitude 10q/25m |
| 14 | 2026-11-26 | Thu | 1 | Algorithms: graph algorithms | Drill: graph algorithms 20q/55m | Sprint: Probability 10q/25m |
| 15 | 2026-11-27 | Fri | 1 | Operating system: processes | Drill: processes 20q/55m | Sprint: Calculus 10q/25m |
| 16 | 2026-11-28 | Sat | 1 | Operating system: scheduling | Drill: scheduling 20q/55m | Sprint: Discrete maths 10q/25m |
| 17 | 2026-11-29 | Sun | 1 | Operating system: synchronization | Weekly test Operating system (processes..synchronization) 30q/90m | Sprint: Linear algebra 10q/25m |
| 18 | 2026-11-30 | Mon | 1 | Operating system: deadlock | Drill: deadlock 20q/55m | Sprint: Probability 10q/25m |
| 19 | 2026-12-01 | Tue | 1 | Operating system: memory management | Drill: memory management 20q/55m | Sprint: Calculus 10q/25m |
| 20 | 2026-12-02 | Wed | 1 | Operating system: virtual memory | Drill: virtual memory 20q/55m | Sprint: Aptitude 10q/25m |
| 21 | 2026-12-03 | Thu | 1 | Operating system: file systems | Drill: file systems 20q/55m | Sprint: Discrete maths 10q/25m |
| 22 | 2026-12-04 | Fri | 1 | Databases: ER, relational model, algebra | Drill: ER, relational model, algebra 20q/55m | Sprint: Linear algebra 10q/25m |
| 23 | 2026-12-05 | Sat | 1 | Databases: SQL, normalization | Drill: SQL, normalization 20q/55m | Sprint: Probability 10q/25m |
| 24 | 2026-12-06 | Sun | 1 | Databases: indexing, transactions | Weekly test Databases (all of Databases) 30q/90m | Sprint: Calculus 10q/25m |
| 25 | 2026-12-07 | Mon | 1 | Digital logic: K-maps and tabular method | Drill: K-maps and tabular method 20q/55m | Sprint: Discrete maths 10q/25m |
| 26 | 2026-12-08 | Tue | 1 | Digital logic: combinational circuits | Drill: combinational circuits 20q/55m | Sprint: Linear algebra 10q/25m |
| 27 | 2026-12-09 | Wed | 1 | Digital logic: sequential circuits | Drill: sequential circuits 20q/55m | Sprint: Aptitude 10q/25m |
| 28 | 2026-12-10 | Thu | 1 | Digital logic: number representation | Drill: number representation 20q/55m | Sprint: Probability 10q/25m |
| 29 | 2026-12-11 | Fri | 1 | Computer organization: addressing modes, ALU | Drill: addressing modes, ALU 20q/55m | Sprint: Calculus 10q/25m |
| 30 | 2026-12-12 | Sat | 1 | Computer organization: control unit, I/O | Drill: control unit, I/O 20q/55m | Sprint: Discrete maths 10q/25m |
| 31 | 2026-12-13 | Sun | 1 | Computer organization: cache and memory hierarchy, pipelining | Weekly test Computer organization (all of COA) 30q/90m | Sprint: Linear algebra 10q/25m |
| 32 | 2026-12-14 | Mon | 1 | Theory of computation: DFA, NFA | Drill: DFA, NFA 20q/55m | Sprint: Probability 10q/25m |
| 33 | 2026-12-15 | Tue | 1 | Theory of computation: minimization, regular expressions | Drill: minimization, regular expressions 20q/55m | Sprint: Calculus 10q/25m |
| 34 | 2026-12-16 | Wed | 1 | Theory of computation: regular-language properties, pumping lemma | Drill: regular-language properties, pumping lemma 20q/55m | Sprint: Aptitude 10q/25m |
| 35 | 2026-12-17 | Thu | 1 | Theory of computation: regular languages: mixed practice | Drill: regular languages: mixed practice 20q/55m | Sprint: Discrete maths 10q/25m |
| 36 | 2026-12-18 | Fri | 1 | Theory of computation: CFG | Drill: CFG 20q/55m | Sprint: Linear algebra 10q/25m |
| 37 | 2026-12-19 | Sat | 1 | Theory of computation: PDA | Drill: PDA 20q/55m | Sprint: Probability 10q/25m |
| 38 | 2026-12-20 | Sun | 1 | Theory of computation: Turing machines, undecidability | Weekly test Theory of computation (all of TOC) 30q/90m | Sprint: Calculus 10q/25m |
| 39 | 2026-12-21 | Mon | 1 | Networks: layering, switching | Drill: layering, switching 20q/55m | Sprint: Discrete maths 10q/25m |
| 40 | 2026-12-22 | Tue | 1 | Networks: data link | Drill: data link 20q/55m | Sprint: Linear algebra 10q/25m |
| 41 | 2026-12-23 | Wed | 1 | Networks: IPv4 and CIDR, routing | Drill: IPv4 and CIDR, routing 20q/55m | Sprint: Aptitude 10q/25m |
| 42 | 2026-12-24 | Thu | 1 | Networks: TCP, DNS, HTTP | Drill: TCP, DNS, HTTP 20q/55m | Sprint: Probability 10q/25m |
| 43 | 2026-12-25 | Fri | 1 | Compilers: lexical analysis | Drill: lexical analysis 20q/55m | Sprint: Calculus 10q/25m |
| 44 | 2026-12-26 | Sat | 1 | Compilers: parsing | Drill: parsing 20q/55m | Sprint: Discrete maths 10q/25m |
| 45 | 2026-12-27 | Sun | 1 | Compilers: syntax-directed translation, intermediate code | Weekly test Compilers (lexical..intermediate code) 30q/90m | Sprint: Linear algebra 10q/25m |
| 46 | 2026-12-28 | Mon | 1 | Compilers: optimization and data flow | Drill: optimization and data flow 20q/55m | Sprint: Probability 10q/25m |
| 47 | 2026-12-29 | Tue | 1 | Compilers: compiler design: mixed practice | Drill: compiler design: mixed practice 20q/55m | Sprint: Calculus 10q/25m |
| 48 | 2026-12-30 | Wed | 1 | Catch-up: weakest subject from error log (resolved at run time) | Drill: weakest subject 20q/55m | Sprint: Aptitude 10q/25m |
| 49 | 2026-12-31 | Thu | 1 | Light: formula sheet skim | FULL 2017 Set 1 (65q/180m) 📌 | – |
| 50 | 2027-01-01 | Fri | 2 | Revise Programming & DS notes and error log | Subject test: Programming & DS 30q/90m | Re-solve 2017 Set 1 mistakes 15q/40m |
| 51 | 2027-01-02 | Sat | 2 | Revise Algorithms notes and error log | Subject test: Algorithms 30q/90m | Sprint: Discrete maths 10q/25m |
| 52 | 2027-01-03 | Sun | 2 | Light: notes skim for weakest topics | FULL 2017 Set 2 (65q/180m) 📌 | – |
| 53 | 2027-01-04 | Mon | 2 | Revise Operating system notes and error log | Subject test: Operating system 30q/90m | Re-solve 2017 Set 2 mistakes 15q/40m |
| 54 | 2027-01-05 | Tue | 2 | Revise Databases notes and error log | Subject test: Databases 30q/90m | Sprint: Aptitude 10q/25m |
| 55 | 2027-01-06 | Wed | 2 | Revise Networks notes and error log | Subject test: Networks 30q/90m | Sprint: Engineering maths 10q/25m |
| 56 | 2027-01-07 | Thu | 2 | Light: notes skim for weakest topics | FULL 2018 (65q/180m) 📌 | – |
| 57 | 2027-01-08 | Fri | 2 | Revise Computer organization notes and error log | Subject test: Computer organization 30q/90m | Re-solve 2018 mistakes 15q/40m |
| 58 | 2027-01-09 | Sat | 2 | Revise Digital logic notes and error log | Subject test: Digital logic 30q/90m | Sprint: Aptitude 10q/25m |
| 59 | 2027-01-10 | Sun | 2 | Light: notes skim for weakest topics | FULL 2019 (65q/180m) 📌 | – |
| 60 | 2027-01-11 | Mon | 2 | Revise Theory of computation notes and error log | Subject test: Theory of computation 30q/90m | Re-solve 2019 mistakes 15q/40m |
| 61 | 2027-01-12 | Tue | 2 | Revise Compilers notes and error log | Subject test: Compilers 30q/90m | Sprint: Discrete + Engg maths 10q/25m |
| 62 | 2027-01-13 | Wed | 2 | Light: notes skim for weakest topics | FULL 2026 CS-1 (2nd attempt) (65q/180m) 📌 | – |
| 63 | 2027-01-14 | Thu | 2 | Review weakest two subjects (error log) | Subject tests: weakest two, 15q/45m each (30q/90m) | Re-solve 2026 CS-1 attempt-2 mistakes 15q/40m |
| 64 | 2027-01-15 | Fri | 3 | Light: formula sheet skim | FULL 2020 (65q/180m) 📌 | – |
| 65 | 2027-01-16 | Sat | 3 | Weakest-subject notes and error log | Re-solve wrong and skipped 15q/40m | Sprint: weakest subject 12q/30m |
| 66 | 2027-01-17 | Sun | 3 | Light: formula sheet skim | FULL 2021 Set 1 (65q/180m) 📌 | – |
| 67 | 2027-01-18 | Mon | 3 | Weakest-subject notes and error log | Re-solve wrong and skipped 15q/40m | Sprint: weakest subject 12q/30m |
| 68 | 2027-01-19 | Tue | 3 | Light: formula sheet skim | FULL 2021 Set 2 (65q/180m) 📌 | – |
| 69 | 2027-01-20 | Wed | 3 | Weakest-subject notes and error log | Re-solve wrong and skipped 15q/40m | Sprint: weakest subject 12q/30m |
| 70 | 2027-01-21 | Thu | 3 | Light: formula sheet skim | FULL 2022 (65q/180m) 📌 | – |
| 71 | 2027-01-22 | Fri | 3 | Weakest-subject notes and error log | Re-solve wrong and skipped 15q/40m | Sprint: weakest subject 12q/30m |
| 72 | 2027-01-23 | Sat | 3 | Light: formula sheet skim | FULL 2023 (65q/180m) 📌 | – |
| 73 | 2027-01-24 | Sun | 3 | Weakest-subject notes and error log | Re-solve wrong and skipped 15q/40m | Sprint: weakest subject 12q/30m |
| 74 | 2027-01-25 | Mon | 3 | Light: formula sheet skim | FULL 2024 CS-1 (65q/180m) 📌 | – |
| 75 | 2027-01-26 | Tue | 3 | Weakest-subject notes and error log | Re-solve wrong and skipped 15q/40m | Sprint: weakest subject 12q/30m |
| 76 | 2027-01-27 | Wed | 3 | Light: formula sheet skim | FULL 2024 CS-2 (65q/180m) 📌 | – |
| 77 | 2027-01-28 | Thu | 3 | Weakest-subject notes and error log | Re-solve wrong and skipped 15q/40m | Sprint: weakest subject 12q/30m |
| 78 | 2027-01-29 | Fri | 3 | Light: formula sheet skim | FULL 2025 CS-1 (65q/180m) 📌 | – |
| 79 | 2027-01-30 | Sat | 3 | Weakest-subject notes and error log | Re-solve wrong and skipped 15q/40m | Sprint: weakest subject 12q/30m |
| 80 | 2027-01-31 | Sun | 3 | Light: formula sheet skim | FULL 2025 CS-2 (65q/180m) 📌 | – |
| 81 | 2027-02-01 | Mon | 3 | Weakest-subject notes and error log | Re-solve wrong and skipped 15q/40m | Sprint: weakest subject 12q/30m |
| 82 | 2027-02-02 | Tue | 3 | Light: formula sheet skim | FULL 2026 CS-2 (65q/180m) 📌 | – |
| 83 | 2027-02-03 | Wed | 4 | Short notes review | Re-solve 2026 CS-2 wrong and skipped 15q/40m | – |
| 84 | 2027-02-04 | Thu | 4 | Light reading (formula sheet, error-log fixes) | Mixed sprint 15q/35m | – |
| 85 | 2027-02-05 | Fri | 4 | Admit card, travel and centre check; sleep early | None 📌 | – |

Notes on choices the rules left open:
- 14 Nov (baseline): the full paper is sitting 1, no sitting 2; study task is light. Its per-subject result seeds the weak-subject ranking.
- Weekly blocks with two subjects: Sunday test covers the subject finished (or in progress) that Sunday, as in the table. Digital logic, Networks and the second halves of two-subject weeks are tested again in Phase 2 subject tests.
- Phase 2 gives nine subject-test days to the nine non-maths subjects; maths and aptitude are covered by sprints. Re-solve sittings are 15 questions, 40 minutes, topped up from the error log if fewer than 15 mistakes.
- 14 Jan: two 15-question, 45-minute subject tests on the weakest two subjects (one 90-minute sitting), then re-solve of the 13 Jan attempt.

## 4. Plan behaviour

- **Roll-forward** (`rollForward(planDays, today)`, pure): a flexible day whose date has passed and is not done/skipped is "missed". Missed content is pushed into the next free flexible slot in the same phase, shifting later flexible days one slot at a time. Fixed days (📌) never move. If a phase runs out of slots, the lowest-priority items lapse (priority: sprint-only parts, then catch-up/revision days, then drills; weekly tests and re-solves last) and their wrong questions fall into the weekly re-solve list. A banner shows "N days behind, X items rolled, Y lapsed".
- **Move / skip / swap:** move content to another date (swaps if occupied), skip (counts as skipped, does not roll), swap two days. Moving a fixed day needs an explicit confirm.
- **Unseen guard:** `drillPicker` excludes locked papers by default. Selecting one in a custom drill shows a warning and a "include anyway" confirm.
- **Preflight on Today:** for each scheduled sitting it checks marked, keyed, tagged and linked on this device, and shows a fix link for each problem (for example "2020 is not linked: Link it").

## 5. Build order (stop for your review after each)

1. **PLAN.md** (this file). Waits for approval.
2. **Auth, Mongo and read-only Today:** scaffold (Next 16, TS, Tailwind, Vitest, Playwright config), `.env.example`, optional `docker-compose.yml`, `lib/db.ts`, indexes, login page, signed cookie, `proxy.ts`, rate limit, plan generator (pure) and a read-only Today/plan screen, tests for session, rate limit and plan generation.
3. **Link papers and the combined Mark-key-tag tool:** Dexie schema, hash/match/link screen, mismatch flow, pdf.js, boundary suggestion with **Accept all suggestions** per paper, one keyboard pass per question (confirm box, type/marks, subject/topic), region maths and stitching with tests. Suggested marking order: 2017 to 2022 first, 2023+ before their dates. **Custom sources:** a paper with `kind:'custom'` (any PDF, drill-only, never scheduled).
3b. **Local extraction (added after reviewing your real PDFs):** `npm run extract -- "<folder>"` reads question papers and official answer-key PDFs on this machine and writes `local-data/<paper>/` (gitignored, never deployed): `paper.json` (regions, keys, auto-tags, file hash; the only file the app imports, no text or images), `text.json` and `crops/*.png` (local only, for checking). The Papers screen imports `paper.json`. Auto-tags are keyword suggestions marked `tagSource: auto`; hand-set tags are never overwritten. Keys support `mta` and alternative answers.
4. **Answer keys and bulk tagging:** key grid and CSV import, topic-by-number CSV, syllabus tree and out-of-syllabus toggle (per-question tagging already happens in step 3).
5. **Exam engine and scoring:** prepare/start/answer/submit routes, timer and expiry, exam screen (palette, shortcuts, calculator, scratchpad), crop pre-render gate, topic drills, drill picker. Vitest: scoring (both formats), timer/expiry, idempotent submit, region maths.
6. **Daily plan:** generator, Mongo seed, Today screen, preflight, banner, move/skip/swap, roll-forward. Vitest: 85 days, full-paper dates, Sundays, roll-forward.
7. **Review, error log, dashboard:** sitting review, error log with causes and weekly re-solve drill, dashboard charts, JSON export/import, Playwright end-to-end test (log in, link PDF, mark two, key, tag, drill, submit, reload, clear IndexedDB, check "not linked").
8. **Deploy:** README (Atlas M0, db user, 0.0.0.0/0 plus long random password, Vercel steps, `vercel.json` region `bom1`, mongodump note), then deploy. I will ask before running `vercel --prod` and before anything that uses your accounts. Env vars are set by you in Vercel (I will not see them).

## 6. Test inventory

Vitest: scoring (1/3 and 2/3 negatives, MSQ, NAT ranges incl. boundaries, MTA, both formats), timer and expiry (offset maths, rejected writes, lazy auto-submit), idempotent submit (double submit, race with late autosave), plan generation, roll-forward, region maths (fractions to pixels at 1x/2x/3x, multi-region stitching height and offsets), login rate limit, CSV parsing, drill picker (locked papers, out-of-syllabus, linked-only). Mongo-touching tests use mongodb-memory-server.
Playwright: one end-to-end flow as specified, against a separate database (`MONGODB_DB=gate_e2e`, dropped in global setup), with a small generated PDF containing `Q.1`, `Q.2` text.

## 7. Risks

- **Data entry is the real bottleneck:** about 8 papers x 65 questions to mark, key and tag before Phase 1 drills work. The mark tool is built for speed (auto-suggest and keyboard), and topic-by-number CSV bulk tagging exists for that reason. Until a paper is marked, the Today screen says so.
- **Auto-suggest accuracy** depends on each PDF's text layer; I will test on a synthetic PDF only, since I do not have your real papers. Manual drawing always works.
- **Atlas M0 limits** (512 MB, shared) are far above what this uses.
- Iterations 2 to 5 should land well before the 31 Dec first full paper that depends on them; the order above puts the exam engine before the plan so that any drill can be run early.
