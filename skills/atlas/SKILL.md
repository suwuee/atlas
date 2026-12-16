---
name: atlas
description: "Establish software architecture documentation and keep it in sync as code evolves. Use Atlas to document an existing codebase, organize scattered architecture notes, update affected views and interface descriptions from a diff or working tree, or check for drift between documentation, contracts, code, and tests. Also supports architecture reviews of systems and proposed changes. Not for standalone architecture decision record (ADR) authoring or generated API references."
---

# Atlas — Software Architecture Documentation and Synchronization

Build a navigable description of how the system works and keep it accurate across revisions. Readers should be able to find the responsible component, follow a runtime interaction, and distinguish a public commitment from an implementation detail. Use architecture review to resolve discrepancies and assess change impact.

## Choose the task and scope

Identify the requested deliverable, the decision it supports, the system boundary, and the applicable version and environment. When a repository is a test case for evaluating a method, report how the method performed against the evaluation criteria. Write in the language the user requests or follow the repository's convention. Preserve paths, commands, and code identifiers verbatim.

**Create, adopt, and sync requests authorize documentation edits within scope.** Write the requested files when possible. Preserve unrelated edits. A plan, review, or drift check is read-only by default. Keep product code, tests, accepted requirements, repository automation, active profiles, and shared services unchanged unless the user requests work on them. Run checks with side effects in an isolated copy with independent dependencies and state. If isolation is unavailable, explain what remains unverified.

- **Bootstrap.** Follow the [baseline and synchronization guide](references/sync.md). Inventory the system and existing sources, then select the smallest useful set of views. Use the [templates and examples](references/templates.md) selectively.
- **Adopt existing documentation.** Use the [adoption guide](references/adoption.md) to map, consolidate, and connect existing sources. Preserve valid entry points, terminology, and ownership. Fill gaps using the bootstrap workflow.
- **Sync.** Follow the [synchronization guide](references/sync.md). Compare the requested revisions, trace changed facts to their readers and references, and patch only affected documentation. Follow dependencies across packages even when only configuration changed. Report affected files outside the authorized edit scope.
- **Check for drift.** Run the same comparison in both directions without edits. Identify the affected statement or omission, evidence, proposed correction, and verification method. Use the [review guide](references/review.md) for detailed checks.
- **Review a system or change.** Use the review guide to assess caller impact, compatibility, and quality risks. Start with the diff or prioritize journeys by impact and uncertainty. Trace observable outcomes including a relevant failure path. Honor explicit coverage requests and name what remains unchecked.

## Tailor the four scopes

| Scope | Questions to answer | Typical location |
| --- | --- | --- |
| L1 System overview | Who uses the system? What are its boundaries, runtime interactions, and dependencies? How is it deployed? | Root README or `docs/architecture/system-overview.md` linked from the repository entry point |
| L2 Package boundaries and navigation | What is the package responsible for? Which entry points does it expose? Where can readers find details? | Package `README.md` or a `docs/README.md` linked from it |
| L3 Module architecture | How are responsibilities divided? Which modules depend on one another? What constraints and extension points apply? | A section in the package documentation or `docs/architecture.md` |
| L4 Interface contracts | What behavior can callers rely on? How is it verified, and what evidence is available? | An interface section, an existing specification, or `docs/api/<interface>.md` |

L1–L4 describe scopes of information. Reuse existing locations and combine, embed, or omit sections as appropriate. Maintain each fact in one place. Refer to it from other views using a stable identifier, a short summary, and a link.

- For a small, single-package library, default to one root README. Combine L1 and L2, embed L4 for the public interface, and omit L3 unless internal interactions or extension constraints need explanation.
- Split out sections or files when readers or owners differ, interactions become complex, or contracts require independent versioning. Include only relevant terminology, quality requirements, constraints, external systems, cross-cutting concerns, dependency boundaries, and test strategies.
- Start at L1 for system questions. Use L2 to locate package or interface details. Load only the material needed for the task.

## Establish and maintain the baseline

Follow the [baseline and synchronization guide](references/sync.md) for bootstrap, comparison scope, impact mapping, edits, and verification. These invariants apply throughout:

- Start from the repository entry point and trace real callers to observable outcomes. Keep manifest declarations, code paths, deployment settings, and observed runtime behavior distinct, and cite the evidence for each claim.
- Identify the documented scope, target revision, and environment. For a working tree, include staged, unstaged, and relevant untracked files. If the baseline cannot be established, reconcile the current snapshot within scope and report the limit.
- Record the checked scope, date, and source revision as the guide specifies. Keep earlier evidence scoped to its original target; do not rewrite dates, baselines, or formatting on a no-op run unless the user requests a fresh attestation.

Follow existing ADR conventions. Link to applicable decisions and preserve their rationale. A missing standalone ADR is a gap only when required by the project. When a decision is superseded, preserve its history and link the approved successor in the relevant views and existing index.

## Distinguish evidence from requirements

| Category | What to record |
| --- | --- |
| Verified facts | Cite paths, symbols, configuration keys, or runtime records at a specific revision. Distinguish manifest declarations, code paths, deployment settings, and observed runtime behavior. |
| Requirements in force | Cite the requirements, interface contracts, or accepted architecture decision records (ADRs) the project recognizes as authoritative. Check their status, scope, effective version, and whether another decision or requirement supersedes them. |
| Design intent | Mark unapproved designs and acceptance criteria as proposed. State which decisions remain open. |
| Open questions | Identify conflicting claims, missing evidence, and how to resolve the issue. If no authoritative source establishes a guarantee, describe only the observed behavior. Code and test assertions alone cannot establish a public commitment. |

Compare the documentation and implementation independently against the same effective requirements, version, environment, and invocation conditions. If both reflect an obsolete rule, report both deviations together. Separate observations from causal hypotheses and proposed remedies. A successful workaround shows recovery under the observed conditions. Establish the cause and whether the workaround is necessary with independent evidence.

For each claimed violation, cite the binding rule and explain why it applies. Distinguish project requirements from external guidance, maintenance suggestions, and personal preferences. Treat a convention as binding only when the project adopts it. Tailoring the four scopes is valid. Identify the reader's unanswered question and the resulting impact before reporting a documentation gap.

Scope negative claims to the sources actually checked. A missing local record says nothing conclusive about execution elsewhere. Check the authoritative record for the target revision when available. Otherwise mark execution **Unverified** and name the smallest missing evidence. A confirmed missing prerequisite affects only the stage that requires it. Keep optional improvements outside the severity table unless a separate, evidenced problem warrants a finding.

- Report **documentation drift** when a description misstates a verified fact, retains a superseded requirement, or omits information needed for an in-scope decision. Identify the source document and references that need updates.
- Report an **implementation defect** when the implementation violates a requirement still in force. Preserve the contract and ADRs. Identify the behavior to fix and the expected outcome of a regression test.
- Report a **verification gap** when a check misses the relevant path, uses a stale test double or assertion, or cannot establish the claimed result. State what the check actually proves and assess the product separately. A gap can coexist with a confirmed defect.
- Report an **unresolved conflict** when the applicable requirement is unclear or authoritative sources disagree. Preserve the evidence for each claim and identify who needs to confirm what. Never hide a discrepancy by rewriting a contract or weakening acceptance criteria.

Assess each acceptance criterion per environment. Record **Passed** or **Failed** only for a traceable run covering the target revision, method, and environment. Preserve older evidence and mark uncovered targets **Unverified**; report static findings separately. Follow the [review guide](references/review.md) for coverage checks and controlled changes.

## Report results

For documentation work, lead with the entry point, what changed and why, the covered baseline and target, checks performed, and remaining gaps. If no update was needed, explain which claims were checked and why they still hold. Keep task logs out of maintained documentation.

When reporting a completed documentation change, include a suggested pull request description that names Atlas and the checked scope, so a reader of the history can tell a tool wrote the change and that a maintainer still needs to review it. Do not put this attribution in the commit message. See [Review before committing](references/sync.md#review-before-committing).

### Review findings

Lead with the conclusion and scope, including the baseline, target, and environment. For a snapshot, identify the revision, working tree changes, and sampling limits. Group findings by confirmed cause or observed symptom. Keep optional improvements separate.

Apply the evidence-status, severity, and disposition rules in the [review guide](references/review.md). Use these fields or equivalent concise statements; omit inapplicable fields.

| ID and category | Evidence status and basis | Impact and severity | Disposition and verification |
| --- | --- | --- | --- |
| F-01 and finding type | Confirmed, partial, or pending. Cite the applicable rule, facts, and missing links. | Trigger, affected callers, consequences and supported rating | Block, fix, or investigate. Give the next action and observable pass condition. |

Summarize completed changes, checks actually performed, and open issues. A short task may need only a paragraph. Limit conclusions to the evidence available and distinguish drafts, changes written to files, and verified results.
