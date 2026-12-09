# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
_(none yet)_

## Open issues
- 2026-12-08 · render_draft 与 browse 在本站被 owner_browser_unavailable:daily_allowance_spent 挡住：首页草稿已写入运行记录并通过 self_check_draft，后续轮次先用 self_check_draft，浏览器配额恢复后再补渲染。 — why: 站长 Cloudflare 浏览器日配额耗尽，渲染属平台限制非设计缺陷；设计契约本身已通过 check_design。 (from run_d19e3392-9a4-design)

## Lessons
- 2026-12-08 · Never name a layout class `.container` in this site's CSS: Tailwind ships its own .container utility later in the built CSS and overrides it. Use `.shell` (max-width 1200px + gutter) everywhere. — why: Turn 35: header/footer/sections rendered at Tailwind's 1360px width while page content sat at 1200px, causing three alignment findings until the rule was renamed .shell. (from run_58913b68-373)
- 2026-12-08 · 本站草稿内禁止外部 URL（连 Real-ESRGAN 的 GitHub 署名链接也被 design_comp_external_url 拒收）：草稿用纯文本，署名链接放在冻结文案层由建站实现。 — why: design_comp_external_url 只放行 Google Fonts 与 /images/ 路径，草稿里写外链会被整页拒渲染。 (from run_d19e3392-9a4-design)
