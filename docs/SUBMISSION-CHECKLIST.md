# ClearAir AI Submission Checklist

Use this final pre-portal checklist before locking your submission attempt:

- [ ] **Public Repository:** Confirm `https://github.com/harshchavan009/ClearAir-AI` clones cleanly in an incognito session (`git clone https://github.com/harshchavan009/ClearAir-AI.git`).
- [ ] **Single Branch (`main`):** Confirm only `main` exists under branches on GitHub.
- [ ] **Size Under Limit:** Confirm `git count-objects -vH` packed size is `< 8 MiB` and run `make check-submission` (also verify GitHub repo size field after async GC).
- [ ] **Chosen Vertical (`README.md`):** Replace the pending note under `## Chosen Vertical` in `README.md` with the exact vertical name copied from the PromptWars event portal.
- [ ] **Demo Video Link (`README.md`):** Upload your 2 to 3 minute walkthrough following [docs/VIDEO-SCRIPT.md](VIDEO-SCRIPT.md) as **Unlisted** on YouTube (or Google Drive with "Anyone with link can view"), paste the URL into `README.md`, and verify the link opens in an incognito browser window.
- [ ] **Zero Uncommitted Changes:** After updating `README.md`, commit (`docs: finalize vertical and demo video URL`) and re-run `make check-submission`.
- [ ] **Submit Early:** Keep spare submission attempts (maximum 3) for live URL verification if deployed to Vercel + Render.
