# Bootstrap and incremental synchronization

Confirm the task with [Atlas](../SKILL.md) and apply its evidence rules. The first pass establishes verifiable current state; later syncs maintain changed facts and their references. When only verification is requested, run the same comparison and report differences, leaving the working tree untouched.

## Bootstrap from the existing system

Apply the invariants in [SKILL.md](../SKILL.md). The following guidance covers the choices those invariants leave open.

- **Reader questions.** For example: how does a new maintainer locate the handling path for a request, how does an API caller judge compatibility, how does an operator confirm which storage a process uses? Look for answers at the repository entry point first. Use the [adoption guide](adoption.md) to decide whether to keep, link, or extend existing material.
- **System boundaries.** Cross-check workspace manifests, build entries, deployment units, process entries, exports, and external dependencies. Distinguish build units from runtime elements. For a single library, start from public exports. For a multi-package project, map business domains and cross-domain dependencies before key packages. State what remains uncovered.
- **Real paths.** Follow caller input to output, persistence, or a message consumer. Verify call direction, ownership, and failure behavior that affects readers. Keep static call paths, effective deployment configuration, and runtime evidence separate. Mark architecture supported only by design material as proposed.
- **Entry points.** Make the system overview and package responsibilities reachable from the repository root, and key modules and interfaces reachable from package entries. A small library may fit on one page. Select [templates](templates.md) as needed and prefer links to existing specifications, decisions, and generated sources. Preserve existing usage, relative links, and hand-written notes.
- **Evidence for the next check.** Give statements that change often or cross boundaries stable identifiers, evidence locations, and the checked scope and revision; see [Record verifiable versions](#record-verifiable-versions). Do not generate a per-file inventory or a new status directory.

Readers should be able to reach a responsibility, its implementation evidence, and the applicable contract from the entry point, and see which conclusions remain unverified. A bare directory tree, a page with only headings, or a diagram with no traceable source does not meet this goal.

## Choose the comparison target

| Task | Method |
| --- | --- |
| Named version or pull request | Use the scope the user gives. To assess changes introduced by a branch, compare its merge base with the target commit. Separate branch changes from deviations already present on the baseline. |
| Working-tree sync | Record the current commit and check staged, unstaged, and untracked files; preserve notes the user is editing. If the last verification predates the current commit, revisit relevant merged changes in between. |
| Snapshot only or missing history | Compare current entry points, manifests, and references against existing descriptions. Fix verified differences and state which history cannot be determined. |
| Sections or repositories that evolve independently | Identify each source revision and effective condition separately. Update only what was actually verified; leave unavailable repositories or configuration pending. |

Confirm the previously verified version, this comparison target, and the documentation actually written. The merge base of a pull request bounds its changes. If verification scopes differ, check that range separately. When a named commit and the local working tree differ, verify behavior at the named version and preserve unrelated local edits. On a conflicting section, keep the disputed content, note what needs confirmation, and continue with the rest.

### Record verifiable versions

- Prefer a commit, build, or snapshot that covers the tested inputs. Note relevant uncommitted content for a working tree. If no reproducible revision exists, state the checked scope and its limits instead of inventing a commit identifier.
- When a digest distinguishes revisions of the same version, its scope must cover inputs that can change the conclusion, including unchanged callers, implementation, selection logic, and effective configuration. A single configuration file digest identifies only that file. Reuse an existing manifest or record relative paths and content digests in a stable order, state how to recompute them, and avoid including the document that stores them.
- The document modification date, the verified revision of structural facts, and an acceptance run are independent. When only one entry point was verified, record that in its section and preserve the basis of the other sections. Environments lacking evidence remain unverified.

## Trace a change to affected descriptions

For each item, answer: which verifiable fact changed, which readers depend on it, and where is it maintained or referenced? Record this while working. Consider additions, removals, moves, and changes that only touch configuration or specifications.

| Change clue | Check | Possibly affected locations |
| --- | --- | --- |
| Service split, queue changed to routing, deployment switch | Producers and consumers, synchronous or asynchronous, data ownership, environment differences | L1 runtime diagram and deployment notes, L2 responsibilities and cross-package entries |
| Package moved, public export or module responsibility changed | Old and new names, actual resolution entry, dependency direction, external callers | L2 navigation, L3 collaboration, descriptions and evidence that reference old paths |
| Interface input, errors, retries, or side effects changed | Contract in force, compatibility range, observable caller results, acceptance criteria | L4 behavior and verification status, dependent examples and upper-level flows |
| Requirements, specifications, decisions, or tests changed | Approval status, effective version, implementation path, whether old evidence still applies | Corresponding views, constraint basis, affected verification records |
| Internal refactor or formatting | Whether recorded responsibilities, interactions, entries, constraints, and evidence paths still hold | Keep text when all still hold; fix only references when evidence locations moved |

Search old and new identifiers, old paths, and back-references; check diagram sources, examples, upper-level summaries, and other language versions. Use the [review guide](review.md) to check from documentation to implementation and from the change back to omissions. Follow dependencies until they no longer affect recorded facts. List suggestions outside the authorized scope.

A configuration change needs verification along the read path, including priority. For example, a library changes its default cache policy, the command line keeps the default value, and the service process explicitly sets the old policy. Inspect library defaults, command-line usage, the runtime interaction diagram, and the service override. If the service description remains accurate, keep it. Deployment samples prove behavior only for those inputs; judging production configuration requires actual deployment evidence.

## Decide what to change

Use the categories in [SKILL.md](../SKILL.md). For example, an exported interface changes to asynchronous handling:

- The new contract is approved and in force, and the code already returns a task identifier. Revise statements that still promise immediate file results, trace how clients obtain the result, and check the runtime diagram, error branches, and supported old versions. Cite the formal contract.
- The behavior appears only in a proposal while the current contract still requires synchronous results. Keep the commitment and report the implementation deviation with re-verification criteria. If current-state documentation is also inaccurate, state the deviation in a separate implementation description.
- Only a test assertion now waits for a task. Verify the applicable requirement and actual implementation before changing any public guarantee. Keep older acceptance results scoped to their version.

Judge descriptions, implementation, and verification evidence separately for the same difference. Fix undisputed parts only; follow [SKILL.md](../SKILL.md) for unresolved conflicts.

Update the maintained description first, then affected summaries, diagrams, examples, and navigation in the same change. Preserve valid contracts, historical decisions, and unresolved questions. Avoid copying generated references or maintaining parallel specifications.

## Review before committing

- Walk links from the repository entry to each affected description and evidence source, then from every new or moved page back to the entry. Cross-linked orphan pages are still unreachable. Check relative paths, anchors, diagram legends, renamed inbound links, and deleted entries. Keep historical context in historical records.
- Recheck each changed key statement and affected back-reference. Keep executed checks, existing records, and unverified behavior separate; old evidence does not prove a new version passed.
- Review the final diff and preserve unrelated sections and manual edits. A repeat sync with identical inputs should leave files unchanged; changed dates, digests, or file order alone do not justify edits.
- Deliver related descriptions in the same change and report checked scope, unresolved deviations, and how to verify them. A documentation-only request does not require code changes, new ADRs, or hooks.

**Mark the pull request as tool-written.** Maintained documents stay free of tool attribution, so the pull request description is where a reader learns that a tool produced the change and a human still needs to review it. When Atlas writes or syncs files, include a suggested pull request description that names Atlas and the scope it covered, for example `Written by Atlas; checked scope: <paths or views>; maintainer review required.` Follow the project's convention when it defines its own place for this; if the project has no pull request workflow, use its designated review record. Keep commit messages focused on the change and do not add tool attribution to them. Do not write "reviewed by" before the review happens; after it occurs, record the reviewer in the project's review flow. Naming the tool does not replace the review: the user confirms the diff, and the report still lists what was checked and what remains unverified.

Request sync after implementation and a read-only check in the pull request. Where the project has CI, deterministic checks can validate links, exports, or generated files; semantic consistency needs separate assessment. Modify project rules or pipelines only when explicitly requested.
