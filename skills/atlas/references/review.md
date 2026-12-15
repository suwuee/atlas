# Atlas architecture review and drift checks

A drift check answers "which descriptions, contracts, implementation, or verification records need attention"; an architecture review answers "can the current system or proposed change meet requirements, and are its risks acceptable". Both apply the evidence rules in [SKILL.md](../SKILL.md). When documentation changes are requested, implement verified corrections through the [incremental synchronization guide](sync.md).

## Establish the comparison scope

Record the baseline and target (commit, pull request, working tree, or design version), applicable environment, reader concerns, and available material. Use project requirements, interface definitions, and decision records to determine requirements in force. A document's `last-verified` records only the scope, date, and version of the last check; do not infer from it that tests passed or when a change occurred.

- With a diff, inspect additions, modifications, deletions, and renames across code, configuration, interface definitions, dependencies, migrations, tests, and documentation. Separate problems introduced by the change from pre-existing ones. For a working tree, include tracked changes and untracked files in scope, and name exclusions.
- With only a snapshot, rebuild the checked scope from current entry points and manifests. Point out current inconsistencies; do not assert when they were introduced or by which commit. State uncovered parts when sampling or when material is excerpted.
- With only a proposal, compare current state with the proposed design and list assumptions to verify. Keep future versions distinct from the current version.

Before running checks, confirm which directories commands write, which service they connect to, and which configuration they use. Use a temporary copy with independent runtime state for anything that installs, reloads, migrates, or writes data. Copying source may still connect to the original service; verify the actual target first. If isolation is impossible, preserve the environment, continue read-only checks, and list skipped steps and what each would verify.

### Snapshot review of a large system

Write down the decision this review supports. Locate relevant boundaries from system entry points and package manifests, then choose paths by failure impact, recovery difficulty, and evidence gaps. Explain why paths were selected and what was excluded. If the user explicitly requests complete coverage, account for each manifest item and what remains unfinished.

For each path, check caller input, effective configuration and branches, state changes, and external results. Pick a normal scenario and the abnormal scenarios most likely to change the judgement. For cross-process or asynchronous calls, verify who initiates, queries, retries, and ends each operation, and what callers can actually observe. Prove internal state changes and externally observable results separately.

Expand sampling only when new evidence could change the conclusion, scope, or fix location. For example, when several entry points share one failure branch, continue through the other callers. When evidence is sufficient, stop at the current boundary and list sampling limits. When key material is missing, identify the smallest check that would distinguish possible explanations.

## Basis and applicability

| Basis | How to use it |
| --- | --- |
| Requirements in force | Cite the contract, decision, or standard clause the project has adopted, and verify its subject, version, and effective status. When claiming a violation, state the specific condition violated. |
| Engineering practice | Explain the applicable scenario, benefit, cost, and whether the project adopted it. Describe an observed, reproducible failure and its consequence directly. |
| Maintenance advice | Explain the reduced maintenance cost or error probability. Distinguish an observed behavioral deviation from a future risk. |
| Personal preference | List naming, wording, or formatting preferences only when the user asks or the project explicitly requires them. |

To test documentation completeness, first look for the answer in existing entry points. When reporting a gap, state which reader cannot make which judgement. If existing descriptions explain constraints and reasons and the project does not require a separate file, do not report a missing file as a defect. Check separately where facts are maintained in the description, implementation, and independent tests.

### Distinguish missing records from non-execution

Verify separately where records are stored, whether the activity ran, and whether the result met requirements. Name the version, environment, and source actually checked. When the project's accepted record is accessible, check its coverage, retention period, and tested target. When access is unavailable or the record is incomplete, state the limit and the smallest way to obtain evidence.

| What can be confirmed | Conclusion |
| --- | --- |
| A repository has only test tooling; execution records may live elsewhere | No result was found in the repository. Execution for the target version is pending verification; do not claim it never ran. |
| Only an old snapshot has a pass record and instructions or inputs changed under the same version | Keep the old result, state its scope, and mark criteria without a matching record for the new snapshot unverified. |
| The target stage explicitly requires registration and the authoritative register has been checked and lacks it | The stage's registration condition is unmet. Whether execution happened and whether behavior is acceptable still need separate evidence. |
| The project allows external archives; the reviewer suggests keeping a summary in the repository | State the benefit and maintenance cost as an optional suggestion. If a reader truly cannot perform a required task, prove that impact separately. |

Apply the negative-claim rule in [SKILL.md](../SKILL.md): only an explicit non-execution record, or a complete record covering all execution paths and relevant periods, supports a conclusion that execution did not occur. Avoid assigning defect IDs, severity, or release gates to preferences.

For causal claims, look first for evidence that would overturn the explanation. For example, configuration taking effect after a restart only confirms that this operation restored the expected behavior. Claiming "a restart is required" also requires checking the effective contract and testing the reload path separately under the same version and configuration. Record the observed symptom, the unverified cause, and possible actions instead of presenting a workaround as a fix.

## Architecture review

1. **Identify key scenarios.** Check relevant requirements, architecture constraints, ADR status, and supersession. With a change, state the motivation and compare call order, data ownership, and failure paths before and after.
2. **Trace impact.** From the selected boundary or change point, follow callers and consumers upward and dependencies, storage, messages, and deployment units downward. Identify affected interfaces, data, views, and ownership boundaries. Cite the code or configuration that proves the impact.
3. **Check compatibility.** Compare signatures, inputs, outputs, errors, side effects, and ordering. Check combinations of old and new clients, message producers and consumers, data formats, and rolling upgrades as needed. For incompatible changes, verify version policy, migration order, rollback conditions, and external notification.
4. **Assess quality risk.** Select quality attributes relevant to the change, such as reliability, performance efficiency, or maintainability. State trigger conditions, observable consequences, and existing controls. Compare thresholds and evidence against project goals; separate inference from measurement. When state changes, trace data consistency under concurrency, retries, and mid-operation failure.
5. **Conclude.** Order findings by impact and occurrence conditions, with evidence, fix location, and re-verifiable pass conditions. Separate issues that must be resolved before merge from later improvements. Prefer the project's own risk levels and merge rules.

| Recommendation | Basis |
| --- | --- |
| Request changes | Give fixes and re-verification for confirmed deviations. Blocking a merge or release still requires the checks in the next section. |
| Pending confirmation | Missing key requirements or evidence prevent a conclusion. List the smallest additional material or verification step. |
| No blocking issue found in the checked scope | Key scenarios have evidence and no blocking risk was found. State residual risk and uncovered scope; keep the project's approval process. |

Report an explicit blocker first and list other pending items separately. An approved change still needs its impact on existing consumers assessed.

### Evidence status, severity, and disposition

**Evidence status applies to a specific judgement.** A conclusion derivable from applicable contracts and a complete static path can be marked confirmed while the runtime result remains unverified. When only part of a path is visible, state which segment is confirmed and mark conclusions that depend on the missing link as pending. The absence of a control from the material only means it has not been checked. Separate insufficient material from a conflict between authoritative requirements.

**Severity applies to consequences with a basis.** Use the project's classification. When the project defines none, use the table below based on trigger, affected scope, recoverability, and existing mitigation. Give findings stable IDs such as `F-01`. When impact is pending confirmation, describe possible consequences and defer the rating. List optional suggestions separately.

| Severity | Basis |
| --- | --- |
| Critical | A credible trigger path can cause unrecoverable data loss, widespread service outage, or equivalent harm, and no effective mitigation exists. |
| High | A core operation within the supported scope fails, or a change breaks a key contract, data consistency, or compatibility for major consumers, with high recovery cost. |
| Medium | A localized function is impaired with a workable alternative, or a key verification gap is proven to miss an error with real impact. |
| Low | Local unclear wording or increased maintenance cost, with limited, easily corrected impact. |

For example, a currently broken package entry that prevents all callers from starting can be High. Breaking the entry temporarily and seeing checks still pass can be a Medium verification gap. Both conclusions need separate evidence.

**Disposition applies to a specific decision.** When recommending a block, state the stage, basis, and clearing condition, and verify that one of the following holds:

- The change violates an explicit project admission rule, or an unacceptable consequence has been traced. State the rule in force or trigger path, and check upstream guards, alternatives, and recovery measures that could change the conclusion. If a key link is unknown, mark it pending first; severity alone never establishes a blocker.
- The project explicitly requires an acceptance record for that stage and the condition is confirmed unmet. Block only that stage; assess product behavior separately from evidence. When the report is absent, check the authoritative record first; do not infer that acceptance did not run.

For example, if a worker throws after a timeout, check whether callers have a usable recovery path before deciding the user operation failed. If the release rule requires a failure-recovery drill record and it is confirmed missing, the release may be withheld on that basis. Recovery capability itself remains unverified.

### Check verification coverage

Separate "did the check run" from "does the target behavior hold". For a failing case, keep the business assertion and locate the earliest point where the real path deviates. Change one suspected condition at a time, rerun, and record the original result, the control result, and behavior not covered.

| Observation | Judgement and next step |
| --- | --- |
| Environment lacks a dependency and the tested path is not reached | Record the blocked run and the missing prerequisite; product behavior is unverified. If the target package promises to bundle that dependency, check the delivered artifact separately. |
| A test double misses initialization; the original assertion passes after fixing it | Record the verification gap in the test double. Verify writes or delivered results separately through the real entry point. |
| The assertion keeps an old behavior | First check the effective version and compatibility requirement. Update the assertion only when the new requirement is in force; keep coverage for still-supported old paths. |
| The test calls only an internal function and bypasses real consumers | Compare the public entry and internal path, and record product deviation and missed detection separately. |

1. For each pass conclusion, trace the actual entry, object under test, assertion or observed value, expected failure condition, and execution record. When a claim says it detects drift at several places, check that the check actually reads and compares each one. Checking only that a file exists cannot establish that content matches.
2. For key commitments, when conditions allow, run a positive control in a temporary copy, then change only one condition and rerun through the same entry. Confirm the failure cause matches the expectation. If an environment fault or unrelated assertion fails, the target criterion remains unverified.
3. If an intentionally introduced error still passes, record the missed condition and risk and state the actual state of the original version. Without isolation, authorization, or a required environment, give an executable counterexample and mark it unverified.
4. When rechecking a fix, confirm valid input passes, invalid input is rejected as expected, and then check affected callers. Record results separately by tested object, version, and environment. Give the command and result from this run, or cite a traceable existing record. When only the version number matches while content may have changed, verify the tested object by commit, file list, or content digest.

For example, judge a clean local checkout, remote CI, and production deployment separately. A changed working tree can still be checked by checking out the candidate snapshot in a temporary repository, verifying file content and working-tree state, and running checks. If only an existing run matching the target was found, keep the result and cite its source. If it covers only an old snapshot, keep the history and mark the current snapshot "Unverified".

## Bidirectional drift check

First verify each description against the evidence per the second column, then traverse the change set or snapshot inventory independently and look for unrecorded content per the third column. Apply the same checks to embedded sections and omit inapplicable scopes.

| Scope | From documentation to evidence | From implementation and changes back to documentation |
| --- | --- | --- |
| L1 System overview | Check package manifests, service entries, call or message code, deployment configuration, and runtime records separately for boundaries, dependencies, data flow, and environments | From added or removed processes, consumers, storage, ports, and dependencies, check system views, deployment tables, and upper-level summaries |
| L2 Package boundaries and navigation | Compare package entries, exports, and actual responsibilities; verify navigation, section anchors, and cross-package links | From added, removed, or renamed packages, public entries, responsibilities, and documentation, check navigation, omissions, and broken inbound links |
| L3 Module architecture | Compare imports, call chains, dependency injection, transactions, and registration entries against internal boundaries, extension points, and constraints | From moved responsibilities, new dependencies, asynchronous branches, or boundary changes, check module descriptions, diagrams, and related ADRs |
| L4 Interface contracts | Compare effective definitions, handling paths, callers, and use cases against normal, exceptional, and boundary behavior; trace criteria to verification results for the matching version | From changes to exports, routes, schemas, error handling, side effects, and tests, check contracts, compatibility, acceptance coverage, and evidence validity |

At the end, check cross-scope references, legends, and existing ADR indexes by stable identifier. A declared dependency does not prove an actual call, and a deployment manifest does not prove a message was delivered. List documentation drift, implementation defects, verification gaps, and pending conflicts separately. Update the checked scope and baseline only with authorization; keep unverified items and historical results.

## Three judgements for the same difference

Suppose a description says a successful return is `200`, while the target version's success path returns `202`. First confirm the same interface, call conditions, and environment, then check the basis in force.

| Basis found | Judgement | Disposition and recheck |
| --- | --- | --- |
| An approved new contract is effective in the target version and explicitly replaces `200` with `202` | Documentation drift | Revise the old description and examples, check consumer compatibility, and verify against the new criteria. |
| `200` is still the effective requirement and `202` appears only in a later proposal | Implementation defect | Keep the contract, fix the target version's response, and verify `200` by regression. |
| Only a description and implementation exist; contract effect cannot be confirmed | Pending conflict | Record both pieces of evidence side by side, ask the interface owner to confirm the effective requirement, and keep the original agreement and historical results. |

Even when documentation and implementation agree, still verify requirements in force. For example, a current contract may require `202` while both the description and implementation still use `200`. Group documentation drift and implementation defect under the same finding, list the revision locations and regression criteria separately, and keep the current contract.
