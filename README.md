# DueTrack | PG owner demo

## Windows
Extract the whole ZIP first. Install Python 3.12 and double-click Start-Windows.cmd. It creates a virtual environment and installs packages on first use. Open http://127.0.0.1:8000 and keep the terminal open. Stop with Ctrl+C. The frontend is prebuilt. If the port is busy use the manual command with --port 8001.

Manual setup from the extracted project folder in PowerShell
```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn backend.app:app --port 8000
```

## Two-minute demonstration
1. Start in Overview. Open Rent ledger and search Rohan. Two monthly rent records show ₹6,000 each. Try a reminder before matching and review the inbox warning.
2. Open Payment inbox. An incoming ₹2,500 is separate from collections. In this synthetic exercise assume the tenant confirmed the older month. Match it to Rohan's older record. Check that the preview shows ₹3,500 remaining before you confirm.
3. Open Tenants and Rohan's Statement. Across both months ₹9,500 remains. Use Print or save PDF from your browser. Review Payment history for the original reference.
4. In Rent ledger choose the older row and generate a reminder. Copy it without sending. Demo contacts are blank. WhatsApp opens only with a saved phone number.
5. For a new resident use Add tenant, then Create rent. Use the payment button for a verified payment or Add receipt for a transfer still needing confirmation. Never enter the same transfer twice.

## Deploy a private demo on Render
1. Create an empty GitHub repository. Open PowerShell in the folder containing Dockerfile. Replace YOUR_REPOSITORY_URL below with its HTTPS URL.
```powershell
git init
git add .
git commit -m "Build DueTrack rent reconciliation prototype"
git branch -M main
git remote add origin YOUR_REPOSITORY_URL
git push -u origin main
```
2. Connect the repository to Render as a Blueprint using render.yaml. Review pricing before confirming. This configuration requests a paid starter service and 1 GB disk. Enter a unique random DUETRACK_PASSWORD in the host's secret settings. Never commit credentials.
3. Alternatively create a Docker web service manually with the repository root as build context. Use the included Dockerfile and default command. Set DUETRACK_PASSWORD and DUETRACK_SEED=1. Mount a writable disk at /app/data for persistence. Without it a redeploy can reset the demo. Use a single service instance.
4. Open the resulting HTTPS URL in a private browser window. Check the browser requests credentials. Username owner and the password you set. If there is no prompt, check the secret before sharing. Give the reviewer access separately through an approved channel. Never put the password in the URL.
5. Record a synthetic receipt, refresh, restart and verify it remains. Share the HTTPS link only after verification. No cloud deployment was run here.

## Development
Use Node 24. From frontend run npm ci then npm run build and restart Python. For hot reload run npm run dev while the backend runs on port 8000. API explorer /docs. Run python -m unittest discover -s tests -v. For browser tests install Playwright and its Chromium, launch a separate freshly seeded server on 8765, then run python tests/browser_check.py. Keep DUETRACK_PASSWORD unset for those isolated tests.

## Scope
Single shared owner demo. SQLite file data/duetrack.sqlite3 persists locally. DUETRACK_DB overrides the path. Set DUETRACK_SEED=0 on a fresh database to omit demo records. Workspace labels remain illustrative. Without DUETRACK_PASSWORD access is unrestricted. Use synthetic data only. No bank connection, split across months, reversal, tenant login or automatic messaging. No field interviews or real user acceptance testing. docs/original contains historical assessment material from the earlier build. Current tests and images are in docs. AI assisted with research hypotheses, code, tests and documentation.
