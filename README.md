# Najd Research

The public website for [Najd Research](https://najdresearch.com), an independent
research lab in Riyadh building open systems and working in public.

## Development

```sh
pnpm install
pnpm dev
```

Run `pnpm build` for the production build. The static output is written to
`dist/`.

## Editorial workflow

Edit the Markdown in `src/editorial`. Research questions should end with an experiment another person can run. Blog entries include `learned`, `limits` and `reuse` for the research record. Set `updated` to the revision date and add `published` only at publication. Use quoted ISO dates. The homepage, updates page and RSS read this collection. The Hami font study has a custom article layout.

Run `npm run social` from this folder after changing article titles. It uses Node 24, Chrome and playwright-core from the website or sibling slides setup. The generated PNGs live in `public/social`.

## Local release rehearsal

Run `npm run lint` and `npm run build` in a standalone checkout. The default build includes the bilingual recorded example. To enable on-device generation, point `HAMI_ASSETS_DIR` at a separate reviewed directory matching the six relative paths and SHA-256 digests in `launches/hami/assets.json`. The directory must be outside the output. Only those files are copied. Missing or changed files fail the build. Keep weights and generated packages outside Git.

For a full local rehearsal, prepare the model as described in the Hami launch instructions and run `npm run rehearse`. This builds the site and all project docs, checks the local draft extension against the disclosures, compares the Arena snapshots and verifies the output with Python 3. It makes no release. GitHub Pages deployment requires manual dispatch and defaults to the recorded example without a staged bundle.

- Configure `HAMI_CHROME_STORE_ID` with the real listing ID when available. Without it the page offers the demo and labels the extension as coming soon.
- Serve the docs assembly at docs.najdresearch.com and the site on HTTPS. Model files under `/hami/local-qwen3/` are requested on Send. Allow same-origin scripts, WebAssembly and blob workers. Confirm model redistribution rights, notices and hosting limits before uploading any assets.
- Keep the local Chrome listing, private offline kit and evaluation previews out of public output.

## License

MIT.

## Interactive research publications

Use `src/layouts/Publication.astro` for long-form research. Create a blog Markdown entry with `custom: true`, plus a matching route under `src/pages/blog/`. The route supplies the entry, estimated reading minutes, a list of section ID and title pairs, and optional authors and related links. Supply a named `cover` slot for an interactive lead figure. The default author is Najd Research. Only add named researchers and publication dates once confirmed.

Render each section with the ID from the contents list. Use figure captions to specify units, denominators and exclusions. Keep the underlying Markdown findings, limitations and next steps synchronized with the measurements.

### Reproduce the Ali figures

From the website checkout with the local experiment environment available, run

```sh
../experiments/najd-pii/.venv/bin/python -B launches/hami/ali-study.py --check
```

The script checks both font hashes and the fixture hash, reruns the original scoring code, compares the outputs against the frozen study, and verifies the committed figure data. Omit `--check` to regenerate `src/data/ali-study.json`. The static site reads only this extract. The local figure data contains the scores and four synthetic examples. No full test corpus or prior font binary is bundled with the article.

See [release operations](ops/README.md) for the three-site rehearsal, monitoring, release controls and rollback.
