# Rules for this site

1. Nothing NSFW, ever: no project, image, link, name or passing mention.
2. Only items in `content-policy.json` may appear. Ask Tarun before adding one. Do not add an entry just to make the check pass.
3. Some private projects are strictly off limits. Their names are in `.git/info/private-denylist` on Tarun's PC. Never name them in this repository, including in commits.
4. Private projects may be described only in the "On the bench" section, without links or personal details.
5. Run `node scripts/check-content.mjs` before every commit. The pre-commit hook and CI run it too.
