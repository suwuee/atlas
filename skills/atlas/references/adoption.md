# Atlas adoption and scope tailoring

Applies to projects with existing READMEs, wikis, interface specifications, ADRs, or architecture diagrams. Start with the reader's question, then choose where to maintain the answer. Preserve valid project conventions and authoritative external sources.

## Choose the smallest useful scope

| Scenario | Suggested organization | When to expand |
| --- | --- | --- |
| One-off script, prototype, or content-only repository | Keep existing documentation when no architecture question needs ongoing maintenance | When external users, stable interfaces, or long-running responsibility appear, record the corresponding boundaries and agreements |
| Single-package library | One README combines L1/L2; L4 for public interfaces on the same page. Simple re-exports do not need L3 | Add L3 when internal collaboration needs explanation. Link a separate specification when an interface has its own version or maintainer |
| Multi-package project | Root entry covers L1; package READMEs cover L2; embed or link L3/L4 as needed | With many packages, summarize L1 by domain, link domain indexes, then locate packages |
| Multi-repository system | Maintain a shared overview for the target system and link boundaries, modules, and contracts maintained in each repository | When released independently, state each repository's version, compatibility range, and cross-repository verification basis |

Use the table as a starting point. Include a component based on actual delivery, operation, and maintenance responsibility. Test fixtures, examples, and generated directories can usually be skipped; tools with runtime responsibility, independent consumers, and scheduled tasks still count. Generated API references can link to their maintaining source.

Distinguish **not applicable** from **missing basis**. For example, a service-free library can omit deployment sections, while a library with external callers but no confirmed compatibility agreement should record that gap. Do not create placeholder pages, topic indexes, or contribution guides for omitted scopes.

## Migration steps

1. **Inventory.** Record location, reader, maintainer, baseline, and status for each source. Separate requirements in force, current implementation, proposed design, and historical records. Handle conflicts using [SKILL.md](../SKILL.md); keep undecided items and the confirmation path.
2. **Map.** Map existing sections, diagrams, interface definitions, and verification records to applicable L1–L4 by concern. One file may cover multiple scopes. Existing C4 diagrams or arc42 sections can be maintained in place; state viewpoint, legend, evidence, and editable source. Link decision rationale to existing ADRs.
3. **Deduplicate.** Choose one maintaining location for duplicate content; other entries keep a short summary, stable identifier, and link. Check version and applicability before resolving contradictory statements. When moving the maintaining location, update references to avoid parallel maintenance.
4. **Fill necessary gaps.** Use [templates](templates.md) only for content readers actually need and that is not yet covered. Make system descriptions reachable from the repository entry and related interfaces and internal structure reachable from package entries. List unknown owners or unverified items explicitly.
5. **Handle old entry points.** Archive only when the migration scope includes archiving and the replacement is verified. Follow the steps below. Keep contracts and decisions still in force and their history; do not treat unresolved conflicts as obsolete material.
6. **Verify.** Run a [bidirectional drift check](review.md) on affected scope. Report what was kept, merged, moved, or archived, and list uncovered evidence and later verification steps. Continue with [incremental synchronization](sync.md) using the confirmed entries and baseline.

## Archiving and link migration

- Use the project's archive directory; `docs/archive/` is the default. Link to the replacement at the top of the archived copy and keep an audit trail. Complete moves and link migration in the same commit or pull request.
- Search for references to old paths and update README, navigation tables, and other maintainable inbound links. Recalculate relative links, images, and attachment paths for the archive location; verify every section anchor.
- For external or untraceable inbound links, leave a pointer at the old path to the current documentation and archived copy. Keep old anchors that known inbound links use and point them to the corresponding new sections.
- Verify file and section links from current navigation, archived copies, and original entries. Clean up pointers only after confirming no one references the original entry.
