# Editing the Najd Research website

Add Markdown under projects/, research/ or blog/. Use a lowercase filename with hyphens. Give each file a title, category, summary and numeric order in YAML frontmatter. Smaller order values appear first. Blog and research pages get their own routes. The homepage features the first two posts and projects. A custom post must have its own route, as in the existing Hami font article.

A project also needs link and action. Match its filename to its documentation ID. Local previews route Arena to port 4387. The documentation generator lives in the separate docs checkout.

Run npm run preview:hami-local from website/ to refresh the local site and documentation mirror with the existing local Hami assets. Run npm run rehearse to check the production-style builds without deploying.
