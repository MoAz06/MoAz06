### Mohamed Azahrioui

Backend and systems developer, CS student at Leiden University, based in The Hague.

[moaz06.com](https://moaz06.com) · [LinkedIn](https://www.linkedin.com/in/mohamed-azahrioui/) · [Writing](https://moaz06.com/writing) · [CV](https://moaz06.com/Mohamed-Azahrioui-CV.pdf) · [Email](mailto:mohamedazahrioui2006@gmail.com)

Databases shaped by messy real-world data, integrations that can fail halfway through, jobs that must recover without losing work. Building production backends made me curious about what happens underneath them, so I focus on systems and performance: memory layout, allocations, CPU caches, and tail latency. I like testing assumptions and measuring *why* a system behaves the way it does.

*Open to Summer 2027 backend or systems engineering internships.*

---

### Selected open-source work

| Project | Summary |
| --- | --- |
| [**git-dig**](https://github.com/MoAz06/git-dig) | Indexed search for removed and added lines in Git history. Searches Linux in under a second instead of minutes with `git log -S`. |
| [**P99KV**](https://github.com/MoAz06/P99KV) | C++ key-value store focused on tail latency. Achieved +59% throughput by removing a single copy on the hot path. |
| [**HeyJoost**](https://github.com/MoAz06/HeyJoost) | Live Dutch open data for AI assistants across 21 tools. |
| [**internradar**](https://github.com/MoAz06/internradar) | Tech internships across Europe, tracking 238 companies in 16 countries. |
| [**ReachGate**](https://github.com/MoAz06/ReachGate) | Vulnerability reachability analysis that returns an explicit `UNKNOWN` verdict when evidence is missing. |
| [**FetchGate**](https://github.com/MoAz06/FetchGate) | Verifies web retrieval beyond HTTP `200` status codes. |
| [**TrustGate**](https://github.com/MoAz06/TrustGate) | Fixed-policy execution gate deciding what an AI agent is allowed to run. |

---

### Production work

Most of my professional work lives in private client repositories:

- **Operations & data platform.** Sole developer of a production platform that replaced a spreadsheet-based order process. 22-table PostgreSQL model, FastAPI/React, external API integrations, Azure. CI verifies that every migration can be applied, rolled back, and reapplied.
- **Engineering knowledge platform.** Bilingual search and retrieval with FastAPI, PostgreSQL/pgvector, and React, plus a resumable Linux indexing worker for 11 document formats. 475 automated tests.
- **Medical AI software.** Review and recording workflows with transcript-grounded notes, immutable note versions, recoverable audio uploads, and concurrency fixes for data-loss cases.

---

### Writing

- [A Timer Is Not a Measurement](https://moaz06.com/writing/a-timer-is-not-a-measurement)
- [The most dangerous AI error is the one nobody has to notice](https://moaz06.com/writing/the-most-dangerous-ai-error-is-the-one-nobody-has-to-notice)
- [A 200 Is Not a Read](https://moaz06.com/writing/a-200-is-not-a-read)
- [Most of your critical vulnerabilities cannot be reached](https://moaz06.com/writing/reachgate-reachability-deterministic-verdicts)

---

**Stack:** Python · C++ · TypeScript · SQL · FastAPI · PostgreSQL · pgvector · Linux · Docker · Azure · Google Cloud
