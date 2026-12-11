# Step 00: Readiness Check Notes

## Tool Versions (from setup check)

| Tool | Version |
| --- | --- |
| Node.js | v25.2.1 |
| npm | 11.6.2 |
| git | 2.52.0.windows.1 |
| npx cf | 1.1.0 |

## Check Results Table

| Check | Passed? | What I read |
| --- | --- | --- |
| 1. Git and GitHub | ✅ | Committed NOTES.md, created tag `step-00-done`, pushed to origin (fork). Verified commit and tag appear on fork's GitHub page. |
| 2. The terminal | ✅ | Exported STOCKROOM_ENV=dev and echoed it back: showed "dev". Also verified node v25.2.1, npm 11.6.2, git 2.52.0, npx cf 1.1.0 all work. |
| 3. Reading TypeScript | ✅ | Answered three questions on the TypeScript function: (1) qty 2.5 fails int() validation, (2) await waits for fetch promise, (3) 404 makes res.ok false. |
| 4. HTTP, JSON and APIs | ✅ | Ran `curl -i https://api.github.com/repos/panaversity/learn-mcp`: status 200, content-type `application/json; charset=utf-8`, `"default_branch"` = `"main"`. 404 expected for non-existent repo. |
| 5. SQL basics | ✅ | Query result: `Karachi Foods | 500`. WHERE removes order 12 (total 50) before grouping, so Lahore Traders has no orders left. Karachi Foods' two orders (300+200) add to 500. orders.customer_id is a foreign key pointing at customers.id primary key. |
| 6. Keeping secrets safe | ✅ | .gitignore keeps `.dev.vars` out of git. Locally: Worker reads `NEON_URL` from `.dev.vars`. In production: from secret set with `cf workers secrets update NEON_URL`. If a real key was pushed: rotate it first (make new key and revoke old one). Deleting the commit isn't enough since the fork is public. |
| 7. Working with Claude in a Claude project | ✅ | Completed Check 7 in Claude project: set up project with local `learn-mcp` folder and GitHub fork, started a thread, verified Claude proposes a plan before acting, approved/refused permission requests, used `build-mcp-server` skill, confirmed deployment model is "a remote server over HTTP", checked permitted folders/accounts, and GitHub Desktop showed no unintended commits. |

---

Reflection: I learned the importance of verifying my development environment before starting the bootcamp, particularly confirming Cloudflare CLI availability and Node.js version compatibility. The setup check was straightforward since all tools were already installed and up to date. What was hard: ensuring I understood each check's expectations without jumping ahead. How I got past it: reading the full check descriptions in the README first, then noting which book sections to revisit. What I will learn next on my own: how to efficiently run the `cf` CLI from within Claude Code threads, and when to use cloud sessions versus local work.