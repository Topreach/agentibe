# Agentibe — Company summary to API configuration

Updated: 10 November 2026

1. Research the supplier company from its website: business name, activity, goods or services, location and supported search categories.
2. Present a concise company summary. Keep source evidence, domain/security checks and their limitations under an expandable section. Website claims do not establish verified business status.
3. Supplier selects Continue to API configuration. Configure each website independently: commerce system, guided connector or existing API, API base address and search endpoint path. Do not enter credentials in these fields.
4. Save the configuration and show supplier-controlled setup instructions. Preserve the summary, configuration and current step for later continuation.
5. Test and activate only after endpoint mapping, authorization, secure credential setup where required, a successful read-only search test and approval. The current interface prepares a disabled draft; it does not activate a live supplier connection.

Verification: 24 relevant automated tests passed. Chrome fixture test confirmed summary-first flow, collapsed evidence, explicit API step, restored endpoint and research after reopening, autosave, duplicate protection and no page errors. Research was called once.
