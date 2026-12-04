# Releasing

Versions and changelogs are managed with [Changesets](https://github.com/changesets/changesets). The repo is in **pre-release mode** (`rc`): versions look like `1.0.0-rc.1` and are published under the npm dist-tag `rc`. During the release candidate, point `latest` at it too (see step 3), so `npm install wysio` and the npm pages show the RC.

Since 1.0.0-rc.0 the API is frozen (`API.md`): until 1.0.0 only fixes go in, as patch changesets.

## 1. During development

Every PR that changes a package adds a changeset (`npm run changeset`) describing the change for users.

## 2. Prepare a release (version PR)

```sh
git switch -c release/<name>
npm run version-packages   # bumps versions, writes CHANGELOG.md, moves changesets to .changeset/pre
npm install                # refresh package-lock.json
npm run lint && npm run typecheck && npm test && npm run build
```

Review the versions and changelogs, open a PR, and merge it once CI is green.

## 3. Publish (needs npm 2FA)

From an up-to-date `main`:

```sh
git switch main && git pull
npm ci
npm login                  # as everaertcooreman, the owner of wysio and @wysio
npm run release            # builds, then `changeset publish`: asks for your 2FA code
git push --follow-tags     # pushes the tags changeset created (wysio@…, @wysio/vue@…, @wysio/react@…)
```

`changeset publish` publishes only versions that are not on npm yet, in dependency order (`wysio` before `@wysio/vue` and `@wysio/react`), with the `rc` tag. Scoped packages are published with public access (`publishConfig.access`).

During the release candidate, also move `latest`, for each package that was published:

```sh
npm dist-tag add wysio@<version> latest
npm dist-tag add @wysio/vue@<version> latest
npm dist-tag add @wysio/react@<version> latest
```

Check afterwards:

```sh
npm view wysio dist-tags
npm view @wysio/vue dist-tags
npm view @wysio/react dist-tags
```

The CDN files are then available at `https://cdn.jsdelivr.net/npm/wysio@<version>/dist/wysio.iife.js` (and `wysio.full.iife.js`, `style.css`).

## Releasing 1.0.0 (leaving pre-release mode)

```sh
git switch -c release/1.0.0
npx changeset pre exit      # .changeset/pre.json: mode "exit"
npm run version-packages    # every package in an rc version goes to 1.0.0
npm install
npm run lint && npm run typecheck && npm test && npm run build
```

Edit the generated `## 1.0.0` CHANGELOG sections into a short summary for each package, open the PR, merge, then publish as in step 3. A non-pre release gets the `latest` tag by itself. Afterwards, delete `.changeset/pre.json` and `.changeset/pre/` in a follow-up PR (they only drive pre-releases).

Note on switching tags: Changesets 3 carries the pre-release counter over to a new tag (from `0.2.0-alpha.7`, `rc` mode would give `1.0.0-rc.8`). For that reason `1.0.0-rc.0` was versioned by hand (package.json versions, CHANGELOG sections, `pre.json` tag). Within one tag the counter works normally.
