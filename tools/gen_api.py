"""Builds docs/api-reference.md from the route files: path, methods, who may call it, input schema, rate limits."""
import os, re, sys
root = sys.argv[1]; api = os.path.join(root, "src/app/api")
rows = []
for dp, _, fs in os.walk(api):
    if "route.ts" not in fs: continue
    src = open(os.path.join(dp, "route.ts")).read()
    path = "/api/" + os.path.relpath(dp, api).replace(os.sep, "/")
    path = re.sub(r"\[([^\]]+)\]", r":\1", path).replace("/.", "")
    for m in re.finditer(r"export (?:const|async function) (GET|POST|PUT|PATCH|DELETE)\b", src):
        meth = m.group(1)
        # the handler body: from this export to the next export (or end)
        nxt = re.search(r"\nexport (?:const|async function) (GET|POST|PUT|PATCH|DELETE)\b", src[m.end():])
        body = src[m.start(): m.end() + (nxt.start() if nxt else len(src))]
        who = "public"
        r = re.search(r"requireUser\(\s*\{([^}]*)\}", body)
        if r:
            roles = re.findall(r'"(admin|moderator|client|freelancer)"', r.group(1))
            who = ("roles: " + ", ".join(roles)) if roles else "signed in"
            if "verified: true" in r.group(1): who += " (verified email)"
        elif "requireUser()" in body: who = "signed in"
        elif "requireAdmin" in body: who = "admin"
        if "/webhooks/" in path: who = "provider (signed)"
        if "/cron/" in path: who = "cron secret"
        sch = [s for s in re.findall(r"body\(req,\s*([A-Za-z0-9_]+)", body) if s != "z"]
        inline = "inline schema" if re.search(r"body\(req,\s*z\.", body) else ""
        form = "multipart form" if "readForm(" in body else ""
        lim = re.findall(r'limit\(`?([a-z0-9_-]+)[^,]*,\s*(\d+),\s*(\d+)', body)
        lims = "; ".join(f"{n}/{int(w)//60} min" if int(w) < 3600 else f"{n}/{int(w)//3600} h" for _, n, w in lim)
        inp = ", ".join(x for x in [*sch, inline, form] if x)
        rows.append((path, meth, who, inp or "—", lims or "—"))
rows.sort()
groups = {}
for r in rows:
    seg = r[0].split("/")[2]
    groups.setdefault(seg, []).append(r)
out = ["# API reference", "",
 "Generated from the route files in `src/app/api` by `tools/gen_api.py`; regenerate after adding routes.",
 "", "All endpoints return JSON. Errors look like `{\"error\": \"message\", \"details\": {...}}` with the message in the caller's language.",
 "", "Common rules for every endpoint:", "",
 "- **Sessions:** a signed-in user carries the `edh_session` cookie (httpOnly, Secure, SameSite=Lax). There are no API keys.",
 "- **CSRF:** every POST, PUT, PATCH and DELETE must come from the site's own origin (`Origin` header checked); webhooks are exempt because the provider signs them.",
 "- **Validation:** request bodies are checked with Zod schemas in `src/lib/validators.ts` (named below). A failed check returns **422** with field messages.",
 "- **Size limits:** JSON bodies over 1 MB return **413**; multipart uploads over the media limit (25 MB + 1 MB) return **413** before they are read.",
 "- **Rate limits:** stored in Postgres per user or IP; going over returns **429**. The column shows the count allowed per window.",
 "- **Status codes:** 200/201 success · 400 bad JSON · 401 not signed in · 403 not allowed · 404 not found · 409 conflict with current state · 413 too large · 415 wrong file type · 422 invalid fields · 429 too many requests · 500 server error (details only in the server log).",
 "", f"{len(rows)} endpoints in {len(set(r[0] for r in rows))} routes.", ""]
for g in sorted(groups):
    out += [f"## {g}", "", "| Method | Path | Who can call | Input | Rate limit |", "|---|---|---|---|---|"]
    for p, m, w, i, l in groups[g]:
        out.append(f"| {m} | `{p}` | {w} | {i} | {l} |")
    out.append("")
open(os.path.join(root, "docs/api-reference.md"), "w").write("\n".join(out))
print(len(rows), "endpoints")
