English | [简体中文](README.zh.md)

# Atlas — Software Architecture Documentation and Synchronization

Atlas helps developers and AI agents document how a system works and keep that description accurate as code evolves. Start from the repository, connect existing sources, and trace changes to the views, diagrams, examples, and links that readers use.

Atlas organizes information into four scopes. L1 is the system overview, L2 covers package boundaries and navigation, L3 describes module architecture, and L4 records interface contracts. Combine, embed, or omit sections according to reader needs and ownership. A small library can usually cover everything in its README. The templates apply software engineering terminology to architecture descriptions, verifiable requirements, and product quality. [ISO/IEC/IEEE 42010:2022](https://www.iso.org/standard/74393.html), [ISO/IEC/IEEE 29148:2018](https://www.iso.org/standard/72089.html), [ISO/IEC 25010:2023](https://www.iso.org/standard/78176.html)

Start with [SKILL.md](skills/atlas/SKILL.md). Consult the [baseline and synchronization guide](skills/atlas/references/sync.md), [examples](skills/atlas/references/templates.md), [adoption guide](skills/atlas/references/adoption.md), or [drift checks and architecture review](skills/atlas/references/review.md).

## Usage

| Example request | Expected result |
| --- | --- |
| Bootstrap architecture documentation with Atlas. | Select useful sections and document structure, public commitments, implementation evidence, and verification gaps. |
| Adopt Atlas while preserving existing entry points. | Map current material, consolidate duplicate statements, and check links and migration scope. |
| Sync the architecture docs with this PR, including callers. | Trace changed facts to the affected views, update them, and verify navigation. A repeat run with identical inputs should leave files unchanged. |
| Check architecture and interface documentation for drift with Atlas. | Compare statements with evidence in both directions and identify outdated descriptions, defects, verification gaps, or unresolved discrepancies. |
| Review the current export flow with Atlas. Can users see a failure and retry? | Trace the client, worker and observable result. Separate confirmed defects from gaps in tests and identify any unchecked branches. |
| Review this PR with Atlas. What should block merging? | Trace callers and dependencies, assess compatibility and quality risks against effective requirements, and recommend how to verify fixes. |

Run a sync after implementation and request a read-only check before merging. Atlas runs when invoked. Installing it does not set up file watchers or CI hooks. When code contradicts an active contract, preserve the commitment and report the deviation.

## Architecture

Developers and AI agents use Atlas to create and synchronize architecture documentation. Maintainers edit the instructions and references once in `skills/atlas/`. The host selects the skill and runs the workflow. The adapters handle discovery and registration.

We maintain `SKILL.md` and the four reference guides in English. Atlas writes documentation and reviews in the language the user requests, falling back to the project's convention.

| Consumer | Entry point and responsibilities |
| --- | --- |
| Codex | Loads [SKILL.md](skills/atlas/SKILL.md) and its references from the installed directory. [agents/openai.yaml](skills/atlas/agents/openai.yaml) supplies display and invocation settings. |
| Claude | The repository's `.claude-plugin/marketplace.json` selects the plugin root. `.claude-plugin/plugin.json` identifies the plugin that distributes the same skill directory. |
| DeepSeek Harness (DSH) | Reads `dsh.bundle.patch` in [package.json](package.json). The root [Cordis patch](cordis.patch.yml) names `@suwuee/atlas`. The loader resolves `exports["."]` relative to the patch directory and calls `apply(ctx)` in [the adapter](dsh/index.js). |

Keep the patch at the package root so the loader and Node resolve the same entry point. Moving it into `dsh/` would make the loader look for `dsh/dsh/index.js` with the current exports.

The DSH adapter uses Node built-ins and the host's `skills` service. Development checks use `yaml` for metadata, `marked` for Markdown links, and `github-slugger` for heading anchors. [package.json](package.json) declares `engines.dsh` = `>=0.3.0-rc.1 <0.4.0-0`. Host verification is specific to the DSH version and package tested.

## Interface contracts

| Boundary | Expected behavior | Verification |
| --- | --- | --- |
| Skill | `atlas` creates and updates documentation on request. Preserve unrelated edits and effective requirements. Drift checks and reviews are read-only by default. | Compare [the workflow](skills/atlas/SKILL.md) with the resulting files. Check affected claims, links, and unchanged files on a repeat run. |
| DSH registration | `inject` includes `skills`. Each `apply(ctx)` calls `ctx.skills.register` once and returns its disposer. The definition supplies `name`, `description`, optional `whenToUse`, `source: 'bundled'`, the Markdown body, and a directory `resourceBase` rooted at the packaged skill. | `checkRegistration` in `scripts/skill-contract.mjs` loads the public package entry and checks the result using a mock registry. |
| Package | `main` and `exports["."]` select the same adapter. `files` includes the root patch, adapter, locales, icon, skill, host plugin manifests, both READMEs, and license. The npm manifest, lockfile, Claude plugin, and Codex plugin agree on the version. | `scripts/check-pack.mjs` checks the extracted archive and compares it with source metadata. |
| DSH marketplace | Format `1` maps each version to a single, nonzero, 40- or 64-character lowercase Git SHA (SHA-1 or SHA-256) at the package's HTTPS repository. The latest entry carries the release version, DSH range, commit timestamp in Unix seconds, and localized metadata. | `scripts/update-marketplace.mjs` rejects attempts to move an indexed version to another SHA. `scripts/check-pack.mjs --release` verifies the indexed commit and its archive. |

Keep `name`, `description`, and optional `whenToUse` as nonempty, single-line YAML strings. Use plain text or matching quotes without escape sequences. Separate a trailing comment with whitespace. Quote values that include a literal space followed by `#`. The smoke and package checks compare the registered strings with parsed YAML and enforce a description length of 41–1024 characters.

## Distribution

| Target | Install |
| --- | --- |
| Claude plugin marketplace | Once the repository is available on GitHub, run `/plugin marketplace add suwuee/atlas`, then `/plugin install atlas@suwuee`. |
| DSH | For local use, select the **repository root** in Plugins > Add plugin or pass its absolute path to `plugin_manager install_bundle`. For a published Git commit, use `git+https://github.com/suwuee/atlas.git#<commit>`. The [raw index URL](https://raw.githubusercontent.com/suwuee/atlas/main/marketplace/index.json) is published, but DSH `0.3.0-rc.2` rejects the repository's 64-character SHA-256 commit; use the local directory or Git installation until that compatibility is resolved. |
| OpenAI Codex | Add the repository marketplace with `codex plugin marketplace add suwuee/atlas`, then install `atlas@suwuee` with `codex plugin add atlas@suwuee`. To vendor only the skill, copy the entire `skills/atlas/` directory to the project's `.agents/skills/atlas/` or the user's `~/.agents/skills/atlas/`. |
| Manual vendoring | Copy `skills/atlas/` into the project's skill directory (`.agents/skills/` or `.claude/skills/`). Record the commit and a hash of the skill directory. |

### Refresh a local DSH registration

Each `apply(ctx)` reads `SKILL.md` and registers a snapshot of the body. If a linked installation still shows older instructions after an edit, check the loaded directory and compare the registered body with the working copy. `node scripts/apply-smoke.mjs` prints three local SHA-256 digests. The body digest excludes frontmatter and preserves line endings. The instructions digest covers the complete `SKILL.md` and all four guides, including their paths and original bytes. The checkers digest covers the scripts that prepare evaluation trials and judge scorecards, with line endings normalized. The command does not query the active profile.

In a development profile, reactivate the bundle to trigger a new registration, then load `atlas` again and compare the text. If the host offers no reload option, reinstall the local bundle in that profile. The version stays fixed during evaluation and cannot identify individual edits.

## Checks

```
npm ci --ignore-scripts
node scripts/check-json.mjs
node scripts/apply-smoke.mjs
node --test scripts/skill-contract.test.mjs scripts/update-marketplace.test.mjs evals/review.test.mjs evals/sync.test.mjs
node scripts/check-pack.mjs
```

These commands mirror `.github/workflows/ci.yml`. Both the working tree and the tarball must include guidance beyond headings and examples, direct links from `SKILL.md` to all four guides, and valid local links and anchors. The package check also compares instruction digests, requires both packaged READMEs to link directly to `SKILL.md`, and checks their DSH ranges against the manifest.

Use a full Git checkout to check marketplace history. CI also compares the index against the pull request base or the previous push tip. The first release starts with an empty index. Development builds can keep the last published index. Regression tests cover package entry points, optional and invalid registration fields, re-registration, broken links, stale compatibility claims, and releases against a temporary Git remote.

Use the CI run for the commit under review to check automation results. For a local build, record the source revision, uncommitted changes, environment, and commands. Keep host registration and live marketplace installation results separate from the isolated release rehearsal.

### Evaluate the skill

In a source checkout, run `node evals/sync.mjs prepare` to evaluate initial documentation, a change with conflicting behavior, and a repeat sync. Run `node evals/sync.mjs workspace` to trace a configuration change to a caller in another package. The harness checks the affected files, navigation, and links. A reviewer checks the descriptions against observed behavior.

Run `node evals/review.mjs prepare` for read-only cases. See `evals/README.md` for the protocols and `evals/results/README.md` for the evaluation archive in the source repository. Match each result to the instructions and checkers digests from `apply-smoke.mjs` and to the inputs tested; change instructions or checkers invalidates the matching record. CI tests the tools. Model behavior requires separate runs.

## Release

Keep Atlas at the current release version throughout evaluation and for each release. Record changes under the unreleased heading in `CHANGELOG.md`. Bump the version only for subsequent releases.

Before release, verify that `package.json`, `package-lock.json`, `.claude-plugin/plugin.json`, and `.codex-plugin/plugin.json` agree on the version. Include all required files in the source commit, including `marketplace/index.json` with an empty `plugins` array for the first release. Verify a clean checkout, then push the source to `main`. Only update the DSH marketplace index when the target DSH version can read the repository's commit format; see the DSH row in Distribution for the current limitation. Pass the source's full SHA to the index generator.

```
node scripts/update-marketplace.mjs <40-or-64-hex-release-sha>
node scripts/check-pack.mjs --release
```

Both commands fetch the full history of `main`. They preserve the order and first valid source commit of each release, and verify its repository, DSH range and timestamp against Git. Only the candidate release may be added at the front of the index. A dangling SHA fails validation until corrected or removed. The package check compares the listing with the latest indexed release's English and Chinese metadata. Release mode packs that commit.

After the release check passes, commit and push the index separately. Verify that the published index resolves to the tested SHA. Record the version, SHA, environment, and verification results. For subsequent changes to published content, issue a new version with a new SHA.
