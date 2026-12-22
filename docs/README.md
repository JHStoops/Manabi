# Planning documents

The four planning documents for Manabi, as Markdown copies in this folder. Each file links to its live version at the top.

1. [Product Requirements Document](01-product-requirements-document.md) ([live version](https://claude.ai/artifact/YLLabjSbHVsqXYVh2ubVQq))
2. [Product Spec](02-product-spec.md) ([live version](https://claude.ai/artifact/QG8kuxZRFkwdbEmnLXPBq1))
3. [Software Design Document](03-software-design-document.md) ([live version](https://claude.ai/artifact/1YC78Sq4BHtxvQGXjHWbnS))
4. [Software Requirements Specification](04-software-requirements-specification.md) ([live version](https://claude.ai/artifact/78eNc7HYMw3ny2rhbnQZUG))

The two diagrams (the app map in the Product Spec and the architecture diagram in the Software Design Document) exist only in the live versions.

When documents disagree, the Software Requirements Specification (SRS) is authoritative.

Reference:

- [Learner export format](export-format.md): the JSON that `GET /me/export` returns (FR-008, DR-10).
- [v1.0 acceptance](qa/v1-acceptance.md): the evidence for each item of the SRS checklist, and what is left (#95).
- [Device and accessibility check](qa/device-check.md): what to check by hand on real devices before v1.0 (NFR-05, NFR-30 to NFR-32, NFR-40).
- [Load test](perf/README.md): the capacity seed, the load script and its latest results (NFR-01, NFR-02, NFR-06).
