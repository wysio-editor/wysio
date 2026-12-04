# Releasing

Versions and changelogs are managed with [Changesets](https://github.com/changesets/changesets). Releases follow semver as described in `API.md`: a breaking change to anything listed there needs a major version, so check that file when you pick the bump in a changeset.

## 1. During development

Every PR that changes a package adds a changeset (`npm run changeset`) describing the change for users.

## 2. Prepare a release (version PR)

```sh
git switch -c release/<name>
npm run version-packages   # bumps versions, writes CHANGELOG.md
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

`changeset publish` publishes only versions that are not on npm yet, in dependency order (`wysio` before `@wysio/vue` and `@wysio/react`), with the `latest` tag. Scoped packages are published with public access (`publishConfig.access`).

Check afterwards:

```sh
npm view wysio dist-tags
npm view @wysio/vue dist-tags
npm view @wysio/react dist-tags
```

The CDN files are then available at `https://cdn.jsdelivr.net/npm/wysio@<version>/dist/wysio.iife.js` (and `wysio.full.iife.js`, `style.css`).

## Pre-releases

For a pre-release (for example a 2.0 release candidate): `npx changeset pre enter rc`, version and publish as above (they go out under the `rc` tag), and `npx changeset pre exit` before the final release. Changesets 3 carries the pre-release counter over when the tag changes: if the packages are already in a pre-release version, set the first version of the new tag by hand (package.json versions, CHANGELOG sections, `.changeset/pre.json`), as was done for `1.0.0-rc.0`.
