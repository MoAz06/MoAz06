### Mohamed Azahrioui

Computer Science student at Leiden University (GPA 8.9/10), based in The Hague. C++20, Linux, performance engineering, and production backends.

[moaz06.com](https://moaz06.com) · [LinkedIn](https://www.linkedin.com/in/mohamed-azahrioui/) · [Writing](https://moaz06.com/writing) · [CV](https://moaz06.com/Mohamed-Azahrioui-CV.pdf) · [Email](mailto:mohamedazahrioui2006@gmail.com)

Databases shaped by messy real-world data, integrations that can fail halfway through, jobs that must recover without losing work. Building production backends made me curious about what happens underneath them, so I focus on systems and performance: memory layout, allocations, CPU caches, SIMD, and tail latency. I like testing assumptions and measuring *why* a system behaves the way it does.

*EU citizen. Available full-time late June to early September 2027 for backend or systems engineering internships.*

---

### Selected open-source work

| Project | Summary |
| --- | --- |
| [**git-dig**](https://github.com/MoAz06/git-dig) | C++20 Git history search engine with AVX2/NEON SIMD scanning and multithreaded packfile indexing. Matches `git log -S` in 0.02 s on CPython (vs 30 s) and 0.2 s on Linux (vs 7 minutes). |
| [**P99KV**](https://github.com/MoAz06/P99KV) | C++20 in-memory key-value store performance lab. +59% throughput from removing one allocating copy on GET, plus batched-timestamp latency benchmarking. |
| [**internradar**](https://github.com/MoAz06/internradar) | Tracks 1,100+ tech internships and graduate roles across 16 European countries, refreshed nightly. |
| [**FailSafe**](https://github.com/MoAz06/FailSafe) | Safety hook for AI coding agents on PyPI with 315 test cases. |
| [**HeyJoost**](https://github.com/MoAz06/HeyJoost) | Live Dutch open data for AI assistants across 21 tools. |
| [**ReachGate**](https://github.com/MoAz06/ReachGate) | Vulnerability reachability analysis that returns an explicit `UNKNOWN` verdict when evidence is missing. |
| [**FetchGate**](https://github.com/MoAz06/FetchGate) | Verifies web retrieval beyond HTTP `200` status codes. |
| [**TrustGate**](https://github.com/MoAz06/TrustGate) | Fixed-policy execution gate deciding what an AI agent is allowed to run. |

---

### Production work

Most of my professional work lives in private client repositories:

- **Operations & data platform (CodeHive).** Sole developer of the core of a production data platform for an energy-metering company, from first commit to live: 26 PostgreSQL tables, four system integrations, 75 merged pull requests, and 909 automated tests. Serialised single-use OAuth2 token rotation with row locks.
- **Medical AI software (CodeHive).** Fixed concurrency and data-loss bugs in a live medical application (atomic conditional update, deadlock removal, multi-tab recording protection) and made a document-correction step 5.5x faster (10.5 s to 1.9 s, identical output) by running independent work concurrently.
- **Production client backends (Kojac).** Building API endpoints and service logic on existing production codebases behind live client applications alongside senior engineers.
- **Engineering knowledge platform.** Bilingual search and retrieval with FastAPI, PostgreSQL/pgvector, and React, plus a resumable Linux indexing worker for 11 document formats (475 automated tests).

---

### Writing

- [A Timer Is Not a Measurement](https://moaz06.com/writing/a-timer-is-not-a-measurement)
- [The most dangerous AI error is the one nobody has to notice](https://moaz06.com/writing/the-most-dangerous-ai-error-is-the-one-nobody-has-to-notice)
- [A 200 Is Not a Read](https://moaz06.com/writing/a-200-is-not-a-read)
- [Most of your critical vulnerabilities cannot be reached](https://moaz06.com/writing/reachgate-reachability-deterministic-verdicts)

---

**Stack:** C++20 · Python · SQL · TypeScript · Bash · Linux · perf · SIMD (AVX2/NEON) · PostgreSQL · FastAPI · Docker · Azure · GitHub Actions
