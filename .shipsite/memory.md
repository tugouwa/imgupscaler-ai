# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
- 2026-12-09 · 站长确认「保留收费」：网站保留付费套餐，按市价定价，不做免费版。 — owner's words: "保留收费" — why: 定价方案里同时出现收费与免费两种信号，站长拍板保留收费后方案继续。 (from dijiang:turn_6615aeeaab34413dba5a)

## Never do
_(none yet)_

## Product decisions
- 2026-12-15 · Site launches free first: the pricing page's five paid plans (Pro, Pro yearly, Studio, Studio yearly, 100-credit pack) show "Coming soon" instead of buy buttons until the payment platform is connected. The free tier keep — why: A repair round found leftover buy-button wiring on the pricing page while payments are not connected yet; it failed the launch check until every paid CTA was turned back into a non-clickable "Coming soon" placeholder. Connect payments first, then restore the b (from run_98f15cc4-468)

## Open issues
- 2026-12-18 · 首页草稿遗留的三处 hairline（结果井 1px 边框、More options 上边线、Closing 区 border-top）已在草稿中移除，改用色阶分层；工程阶段所有面板一律用填充色阶而非 1px 描边。 — why: 渲染实测 [design-tell:hairline/outlined-box] 阻断项；契约 prose 已写「无 hairline」，草稿现已一致。 (from run_330e213b-b57-design)
- 2026-12-18 · 设计阶段首页首屏已渲染一次并修完（render 1 不可再画）；渲染暴露的修正（控制线 #8798a3、主按钮实色 hover/active、error 态、无 hairline、手机 done 态隐藏输入列）写在设计契约 prose 的「九、渲染修正记录」，工程阶段必须沿用。 — why: check_design 已通过（0 findings）；后续轮次若再尝试 render_draft 首页会被拒绝，改动应落进文档。 (from run_330e213b-b57-design)
- 2026-12-15 · Paid checkout wiring is complete in the working tree (content/pricing.json 5 ctas action "checkout" → /api/pay/checkout?plan=…, components/native/PricingPage.tsx renders anchors with data-shipsite-checkout/data-product,  — why: Owner request 付费入口 (P25/B1) is blocked only by the platform floor free_first_entry_points, because the owner has not added GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET (sign-in unconnected keeps the site free-first); it ships as soon as the owner adds the sign-in key (from run_2a6e2279-043)
- 2026-12-15 · Paid checkout is enabled in copy but not yet chargeable: Waffo store STO_0xR3ZGJXMwWA9BD950t9ET has 12 wrong-price duplicate products to archive, contract products not yet created, TIER_PRODUCTS in backend/api.mjs still  (from run_7cc000ce-1ea)
- 2026-12-10 · 设计阶段 render_draft 连续两轮被 owner_browser_unavailable:daily_allowance_spent 挡住：首页草稿已通过 self_check_draft（empty/working/done 三态），首屏渲染待浏览器配额恢复后由下一轮（建站前）补渲染。 — why: 站长 Cloudflare 浏览器日配额耗尽，平台限制非设计缺陷；设计契约本身已通过 check_design（0 findings）。 (from run_f6b1981a-38d-design)
- 2026-12-08 · render_draft 与 browse 在本站被 owner_browser_unavailable:daily_allowance_spent 挡住：首页草稿已写入运行记录并通过 self_check_draft，后续轮次先用 self_check_draft，浏览器配额恢复后再补渲染。 — why: 站长 Cloudflare 浏览器日配额耗尽，渲染属平台限制非设计缺陷；设计契约本身已通过 check_design。 (from run_d19e3392-9a4-design)

## Lessons
- 2026-12-14 · A platform post-launch re-check can render pages with no stylesheet and extract raw HTML text (meta description, og/twitter, JSON-LD, Next flight payload counted as paragraphs): its numbers (h1 17px, page 4825px, loop at — why: All 6 findings on ver_36c07782 were artifacts: styled render measured home 4606px/5.1 screens with the tool loop at y=204–689, pricing h1 45.77px text-display, $1.99/$9 stated once in visible copy, the quoted privacy paragraph 31 words over 2 lines at 800px. V (from run_abeebe25-cc7)
- 2026-12-11 · shipsite_contact_messages rows must be (id "msg_"+16 lowercase hex, path, payload JSON {name,email,message}, created_at ISO) — rows in the old shape (randomUUID id, email/message/ip columns) are invisible to the owner's  — why: Post-launch finding on ver_648da3b5: contact POST returned {"stored":true} 200 but no recognizable row; fixed in migrations/0002_contact_inbox.sql + backend/api.mjs contact(), verified by browser submit → msg_472ace300e05d3b9 in preview D1. (from run_36c7bb17-148)
- 2026-12-11 · The upscale sample's download step must be a wait-for "[data-download]" (30s timeout), never a fixed wait: the Wasm model loads on demand, so the download control can appear long after the upscale finishes — a fixed wait — why: route-1:jtbd-e2e-failed on run_d0a21ecc-fdc: the mark existed but the sample's 2000ms wait ended before the model finished loading; fixed by wait-for with 30s timeout in lib/site-config.json. (from run_3b6956d5-23c)
- 2026-12-11 · tool-sample probe needs: native file input with data-tool-input="source", a radiogroup with data-tool-input="scale" for the scale options, data-download="png" next to data-tool-download, data-capability="browser-upscale" — why: run_cbe618d6-f2f build check: /pricing and tool probes failed until BrowserUpscaler.tsx carried these; keep them if the tool is ever rebuilt (from run_d0a21ecc-fdc)
- 2026-12-11 · visual_recipe css must contain no url() except site-own /images/... or url(#id): a data:image/svg+xml select chevron gets stripped by the platform (rendered look loses it). Draw icons like the select chevron as inline SV — why: check_design advice on the Safelight Workbench recipe: 1 data: payload removed before shipping. (from run_9f6aecfa-ca3-design)
- 2026-12-11 · check_design workflow that passes: (1) first call check_design with the whole document as draft (may need replace:true once a document is held); (2) afterwards pass updated prose (text sections only, no JSON fence) and/o — why: Cost several refused rounds on run imgupscaler-ai design: draft/refused-fence/prose-with-json/changes-not-object errors before the right shape was found. (from run_9f6aecfa-ca3-design)
- 2026-12-10 · Home h1 must be the approved headline "Upscale Your Images Free, Right in Your Browser" (or carry the primary keyword "image upscaler"); brand_voice.headline renders as a tagline under it, never as the h1 — render_draft  — why: render_draft refused the first home draft that used the brand_voice line as h1 with no keyword; no render spent. (from run_f6b1981a-38d-design)
- 2026-12-09 · The build check's tool-smoke runs against a fresh local D1 where migrations are not applied, so any /api route the page calls on load or on press must not 500 on "no such table": backend/api.mjs's siteEvent and writeWork — why: run_cbe618d6 quick_check failed /:tool-smoke with D1_ERROR: no such table: shipsite_events → 500 internal_error on the first tool press; the fix (ensureEventsSchema) passed the next full check. (from run_e105f116-f2f)
- 2026-12-08 · Never name a layout class `.container` in this site's CSS: Tailwind ships its own .container utility later in the built CSS and overrides it. Use `.shell` (max-width 1200px + gutter) everywhere. — why: Turn 35: header/footer/sections rendered at Tailwind's 1360px width while page content sat at 1200px, causing three alignment findings until the rule was renamed .shell. (from run_58913b68-373)
- 2026-12-08 · 本站草稿内禁止外部 URL（连 Real-ESRGAN 的 GitHub 署名链接也被 design_comp_external_url 拒收）：草稿用纯文本，署名链接放在冻结文案层由建站实现。 — why: design_comp_external_url 只放行 Google Fonts 与 /images/ 路径，草稿里写外链会被整页拒渲染。 (from run_d19e3392-9a4-design)
