export const categories = Object.freeze({
  goods: { label: 'Products', fields: ['product_type', 'brand', 'model', 'sku', 'variant', 'condition', 'pack_size', 'minimum_order', 'availability', 'stock', 'delivery', 'warranty'], next: 'Review supplier handoff' },
  vehicle: { label: 'Vehicles', fields: ['make', 'model', 'year', 'trim', 'mileage', 'fuel', 'transmission', 'condition', 'history', 'inspection'], next: 'Plan inspection or supplier enquiry' },
  property: { label: 'Property', fields: ['property_type', 'asset_location', 'bedrooms', 'bathrooms', 'floor_area', 'tenure', 'service_charges', 'availability', 'viewing'], next: 'Plan viewing or seller enquiry' },
  services: { label: 'Services', fields: ['service_type','scope','deliverables','pricing_model','billing_period','contract_term','setup_fee','usage_limits','turnaround_time','support','sla','cancellation_terms','coverage','server_region','data_location','data_rights'], next: 'Confirm service scope, billing terms and delivery milestones' },
  land: { label: 'Land', fields: ['asset_location', 'parcel_id', 'area', 'area_unit', 'tenure', 'permitted_use', 'access', 'utilities', 'survey', 'title_evidence'], next: 'Request documents or plan a site visit' }
});
export function categoryProfile(category) {
  const profile = categories[category];
  if (!profile) throw new Error('Unsupported category; clarify the buyer requirement.');
  return profile;
}

export const intentSchema = {
  type: 'object', additionalProperties: false,
  properties: {
    category: { type: 'string', enum: [...Object.keys(categories), 'unknown'] },
    transaction: { type: 'string', enum: ['buy', 'rent', 'lease', 'unknown'] },
    searchPhrase: { type: 'string' },
    quantity: { type: ['number', 'null'] },
    budget: { type: ['number', 'null'] },
    currency: { type: ['string', 'null'] },
    budgetPeriod: { type: 'string', enum: ['one_time', 'per_unit', 'monthly', 'annual', 'per_hour', 'per_project', 'per_request', 'per_gb', 'per_record', 'unknown'] },
    quantityEvidence: { type: ['string', 'null'] },
    budgetEvidence: { type: ['string', 'null'] },
    currencyEvidence: { type: ['string', 'null'] },
    attributes: { type: 'array', items: {
      type: 'object', additionalProperties: false,
      properties: {
        name: { type: 'string' }, value: { type: 'string' }, unit: { type: ['string', 'null'] },
        origin: { type: 'string', enum: ['buyer_text', 'visual_observation'] },
        evidenceQuote: { type: ['string', 'null'] }
      }, required: ['name', 'value', 'unit', 'origin', 'evidenceQuote']
    } },
    questions: { type: 'array', items: { type: 'string' } }
  }, required: ['category', 'transaction', 'searchPhrase', 'quantity', 'budget', 'currency', 'budgetPeriod', 'quantityEvidence', 'budgetEvidence', 'currencyEvidence', 'attributes', 'questions']
};

export function validateIntent(intent, text, { imageCount = 0 } = {}) {
  if (!intent || ![...Object.keys(categories), 'unknown'].includes(intent.category)) throw new Error('Invalid AI category');
  if (!['buy', 'rent', 'lease', 'unknown'].includes(intent.transaction)) throw new Error('Invalid transaction');
  if (typeof intent.searchPhrase !== 'string' || intent.searchPhrase.length > 1000) throw new Error('Invalid search phrase');
  for (const field of ['quantity', 'budget']) {
    if (intent[field] !== null && (typeof intent[field] !== 'number' || !Number.isFinite(intent[field]) || intent[field] <= 0)) throw new Error(`Invalid ${field}`);
  }
  if (intent.currency !== null && !/^[A-Z]{3}$/.test(intent.currency)) throw new Error('Invalid currency');
  if (!['one_time', 'per_unit', 'monthly', 'annual', 'unknown'].includes(intent.budgetPeriod)) throw new Error('Budget period must remain explicit.');
  for (const key of ['quantity', 'budget', 'currency']) {
    const evidence = intent[`${key}Evidence`];
    if (intent[key] !== null && (typeof evidence !== 'string' || !evidence.trim() || !text.includes(evidence))) throw new Error(`Missing buyer-text evidence for ${key}`);
  }
  if (!Array.isArray(intent.attributes) || intent.attributes.length > 40 || !Array.isArray(intent.questions) || intent.questions.some(q => typeof q !== 'string')) throw new Error('Invalid intent fields');
  for (const attr of intent.attributes) {
    if (!attr || typeof attr.name !== 'string' || typeof attr.value !== 'string' || !['buyer_text', 'visual_observation'].includes(attr.origin)) throw new Error('Invalid attribute');
    if (attr.origin === 'buyer_text' && (!attr.evidenceQuote || !text.includes(attr.evidenceQuote))) throw new Error('Unsupported buyer requirement: evidence quote is missing from the input');
    if (attr.origin === 'visual_observation' && !imageCount) throw new Error('Visual observation without an image');
  }
  return { ...intent, needsBuyerReview: true, attributes: intent.attributes.map(attr => ({ ...attr, requiresBuyerConfirmation: attr.origin === 'visual_observation' })) };
}
