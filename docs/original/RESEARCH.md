# Research assumptions and decision register
All profiles and scores here are synthetic hypotheses, not interview evidence or validated market data.

|Persona|Daily work / records|Failure hypothesis|Frequency hypothesis|Workaround|Adoption constraints|Small improvement|
|---|---|---|---|---|---|---|
|PG owner|Rent, occupancy, maintenance; register, UPI, cash and WhatsApp|Parent pays part of rent; payer/period unknown; duplicate confirmation|Monthly collection cycle, potentially more than once per cycle|Cross-check bank, call tenant, update notebook|Low technical confidence, mobile first, irregular internet, low budget|Unmatched inbox + explicit allocation|
|Kirana proprietor|Checkout, stock, household credit notebook|Repayment linked to wrong household during rush|Daily credit activity; errors unknown|Review notebook, ask customer|Fast checkout, shared accounts, intermittent connectivity, low budget|Single household ledger with repayment reference|
|Clinic receptionist|Queues, visit fees, daily billing close|UPI entry not tied to correct visit|Daily payments; errors unknown|Bank reference and billing record verification|Patient privacy, staff turnover, existing software, downtime|Receipt-to-visit exception list|

## Decision matrix
Subjective scores 1-5 (5 is most desirable; for effort, 5 means easiest). Equal weights; sensitivity: clinic wins on severity/financial risk, PG on implementation scope. No real measured frequency or monetary losses.
|Criterion|PG|Kirana|Clinic|
|---|---:|---:|---:|
|Frequency|4|5|5|
|Severity|4|3|5|
|Time wasted|4|4|4|
|Financial impact|4|3|5|
|Technical feasibility|5|4|3|
|Ease of implementation|5|3|2|
|Expected adoption|4|3|2|
|Total / 35|30|25|26|

## Hypothesis register
- H1: third-party payer labels lead to uncertainty. Ask for the last example; check anonymized transaction and actual register.
- H2: partial and multi-month obligations trigger inaccurate paid flags. Walk through actual allocation.
- H3: manual duplicate reference protection prevents repeat credits. Observe if reliable references exist for cash and UPI.
- H4: exception-first handling is faster than cross-checking chats/register. Time matched tasks with an owner; compare errors and corrections.
- H5: owner accepts manual verification instead of automatic bank access. Ask willingness, mobile preference and connectivity constraints.
- H6: reminders based on confirmed balances reduce inappropriate chasing. Review reminder accuracy, avoid sending without explicit permission.
- H7: one receipt per obligation is sufficient for most exceptions. If not, implement allocation lines and balance invariants.
Pass criteria need real baseline: aim for fewer wrong allocations and no material increase in completion time; no invented time savings.
