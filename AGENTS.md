<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Keep it simple

Build the simplest correct solution. Make the smallest change that achieves the requested outcome.

- No files, components, hooks, utilities, services, abstractions or dependencies unless the feature genuinely needs them. Before adding one, check whether existing code already does the job.
- No features, options or "future-proofing" that weren't asked for. Don't rewrite working code just to improve its architecture.
- No error handling for impossible cases, no comments that restate the code, no generic components for one-time use.
- Build in steps: working UI first, then the main feature, then persistence; extras only when requested.
- After coding: remove unused code and dependencies, verify it works, report the files changed and any limitations.

Simple never means skipping what this app genuinely needs: RLS and tenant isolation, input validation, auth checks in actions, and tests for those.
