# 30 review questions and concise answers
1. **What is the root problem?** Incoming money may not identify the right tenant or obligation.
2. **Why not a reminder app?** Reminding from an inaccurate ledger makes mistakes worse.
3. **Who is the user?** A small PG owner or caretaker who manually reconciles rental payments.
4. **What evidence supports this?** Only scenario hypotheses and synthetic tests so far; real conversations are necessary.
5. **Why PG instead of kirana?** Recurring monthly obligations give a bounded allocation model.
6. **Why not a clinic?** Sensitive patient information and existing billing integration increase complexity.
7. **What is the unique feature?** Keep unallocated money visible separately until the owner confirms its obligation.
8. **What is business value?** Potentially fewer incorrect balances, duplicate entries, and wrong reminders; not measured yet.
9. **What does the product not do?** It neither moves money nor queries banks nor verifies a transfer itself.
10. **What is the tech stack?** React, TypeScript, Tailwind, FastAPI and SQLite.
11. **Why SQLite?** Small single-owner demo, simple deployment, transactional persistence.
12. **Why FastAPI?** Typed validation and automatically generated API documentation.
13. **Why separate rent and payment records?** Each obligation can have many partial payments; keep original history.
14. **Why separate receipts?** They capture money before the correct obligation is known.
15. **How do you calculate outstanding?** Rent amount less the sum of confirmed allocated payments.
16. **How do you represent money?** Integer paise; avoid accumulated floating-point error in the ledger.
17. **When is rent overdue?** A nonzero balance and due date strictly before today's IST date.
18. **How do you handle duplicates?** Case-insensitive unique references and cross-table checks inside a transaction.
19. **How do you prevent overpayment?** Reject allocations above the remaining balance.
20. **What about concurrent writes?** BEGIN IMMEDIATE locks the write transaction while checking and recording allocation.
21. **What if one transfer covers several months?** Leave unmatched if over balance; split-allocation design is future work.
22. **Why manual verification?** Screenshots and payer names do not prove the actual credit or intended obligation.
23. **What's in a reminder?** Tenant, rent month, remaining amount, due date; user reviews before manually sharing.
24. **How does history work?** Payments reference rent records and preserve method, date and reference.
25. **How do you handle errors?** Validation errors 422, missing records 404, duplicates/conflicts 409; display error in UI.
26. **What security exists?** Parameterized SQL, validation, unique refs and escaped CSV formula prefixes; no production auth yet.
27. **What did tests prove?** Synthetic functional rules and persistence, not product demand or bank validity.
28. **How did AI help?** Scenario hypotheses, implementation, tests and docs; actual conversation is submitted as disclosure.
29. **How would you validate?** Observe three consented workflows, test owner tasks and measure wrong allocations/time.
30. **What would you build next?** Based on findings: multi-month allocation lines, reversal/audit, authentication and a backup strategy.
31. **What if cash has no UPI ID?** Assign unique cash receipt identifier manually.
32. **Why is it not production ready?** No auth, bank integration, access control, offline sync, reversals or user acceptance testing.
