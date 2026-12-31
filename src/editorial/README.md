# Editing the Najd Research website

Add Markdown under projects/, research/ or blog/. Use a lowercase filename with hyphens. Give each file a title, category, summary and numeric order in YAML frontmatter. Smaller order values appear first. Blog and research pages get their own routes. The homepage features the latest blog entry by revision or publication date, followed by the projects. An optional `homepage` block in a post can supply a shorter `title`, `category` and `summary` just for the homepage. A custom post must have its own route, as in the existing Hami font article.

A project also needs link and action. Match its filename to its documentation ID. Local previews route Arena to port 4387. The documentation generator lives in the separate docs checkout.

Run npm run preview:hami-local from website/ to refresh the local site and documentation mirror with the existing local Hami assets. Run npm run rehearse to check the production-style builds without deploying.
