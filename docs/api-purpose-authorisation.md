# API purpose and supplier authorisation

17 November 2026. Added a concise purpose explanation to the designed API guide, downloadable setup guide and all 14 instruction packs. The stated purpose is read-only retrieval of products, services and business information for buyer comparisons and questions about specifications, addresses, seller contacts, payment terms, delivery, returns and buying conditions.

The website connection form has a separate unchecked API-use authorisation control, distinct from commission acceptance. It confirms the representative's authority and limits use to those buyer-assistance purposes; it does not authorise payments, website changes or unrelated private records. Downloading the guide does not create acceptance.

The authenticated server records the exact server-owned text/scopes, wording version, website, account and timestamp. It checks website ownership and explicit versioned acceptance; repeated acceptance of the same version is idempotent. New configuration saves, configuration-draft changes and credential writes require current website-specific API-use acceptance. Permissions survive draft saves for the same website and histories can preserve changed wording versions. One website cannot grant permission for another. Credential revocation remains available. Existing connections are not silently marked as having accepted the new wording.

Verification: 305 automated tests passed, including separate UI consent, server-owned text, rejected missing consent, ownership isolation and idempotency, alongside all prior routing/search/commission tests. Existing active supplier connections and payment settings were not modified. Browser visual verification remains pending.
