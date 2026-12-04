# Releasing

Versions and changelogs are managed with [Changesets](https://github.com/changesets/changesets). The repo is in **pre-release mode** (`alpha`): versions look like `0.2.0-alpha.0` and are published under the npm dist-tag `alpha`, so `npm install wysio` (tag `latest`) does not pick them up.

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

`changeset publish` publishes only versions that are not on npm yet, in dependency order (`wysio` before `@wysio/vue` and `@wysio/react`), with the `alpha` tag. Scoped packages are published with public access (`publishConfig.access`).

Check afterwards:

```sh
npm view wysio dist-tags
npm view @wysio/vue dist-tags
```

The CDN files are then available at `https://cdn.jsdelivr.net/npm/wysio@<version>/dist/wysio.iife.js` (and `wysio.full.iife.js`, `style.css`).

## Leaving pre-release mode

When the first stable version is due: `npx changeset pre exit`, then version and publish as above. That release gets the `latest` tag.
