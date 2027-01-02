// Replace these two functions with YOUR authorised read-only integrations.
// Keep the chatbot provider key on your server, separate from the Agentibe token.
export async function findCandidates({query,offeringType,context,constraints,limit,signal}) {
 // Ask your existing chatbot's catalogue search/retrieval tool for up to 50 IDs.
 // Return {offerIds:['actual-catalogue-id'],hasMore:false}; never model prices.
 // Use an isolated request: do not reuse a customer's private conversation.
 // Honour signal and enforce provider quotas. Enable no write/payment tools.
 throw Error('Map your existing chatbot catalogue search before deploying.');
}
export const catalogue={
 async lookup({offer_id,variant_id},{signal}={}) {
  // Fetch this actual record from your authoritative database/API and map it
  // to Agentibe universal v2. Set connection_id to AGENTIBE_SITE_ID.
  // Return null amounts for unknown/quotation-based prices, source timestamps,
  // approved media and supplier claims. Missing IDs should throw status 404.
  throw Error('Map your authoritative catalogue lookup before deploying.');
 }
};
