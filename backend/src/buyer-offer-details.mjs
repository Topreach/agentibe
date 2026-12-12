import {offerEvidence} from './offer-evidence.mjs';

/** Public channel projection. Inputs come from server-held offers and account review service. */
export function buyerOfferDetails(offer, publicReviews, {checkoutAvailable=false}={}) {
 const supplierId=publicReviews.supplierAccountId;
 if(typeof supplierId!=='string'||!supplierId)throw Error('Supplier review identity required');
 const reviews=(publicReviews.reviews||[]).filter(r=>r.verifiedPurchase===true&&Number.isInteger(r.rating)&&r.rating>=1&&r.rating<=5&&typeof r.text==='string');
 const count=reviews.length;
 const evidence=offerEvidence(offer).map(f=>({...f,kind:'supplier_statement'}));
 return {
  schemaVersion:'agentibe.buyer-offer/1',
  identity:{offerId:offer.id,supplierId,connectionId:offer.source?.connectionId||null},
  title:offer.title,category:offer.category,
  price:{amount:offer.price?.amount??null,amountDecimal:offer.price?.amountDecimal??null,currency:offer.price?.currency??null,basis:offer.price?.basis??null,model:offer.price?.model??null},
  comparison:offer.costComparison?structuredClone(offer.costComparison):null,
  evidence,
  unknowns:{fields:[...(offer.missingFields||[])],sourceFields:[...(offer.missingSourceFields||[])],unsupportedFilters:[...(offer.unsupportedFilters||[])]},
  supplierInformationStatus:offer.supplierKnowledgeStatus||'not_configured',
  reviews:{scope:'supplier',count,averageRating:count?reviews.reduce((n,r)=>n+r.rating,0)/count:null,items:reviews.slice(-20).map(r=>({rating:r.rating,text:r.text.slice(0,4000),at:r.at||null,verifiedPurchase:true,kind:'buyer_opinion'})),returned:Math.min(count,20),notice:'Published completed-purchase reviews describe buyer experiences; they do not verify offer specifications or guarantee future fulfilment.'},
  source:{url:offer.source?.url||null,retrievedAt:offer.source?.retrievedAt||null,supplierRetrievedAt:offer.source?.supplierRetrievedAt||null,observedAt:offer.source?.observedAt||null,sourceType:offer.source?.sourceType||null},
  availabilityRequiresConfirmation:offer.availabilityRequiresConfirmation===true||['feed_snapshot','cache'].includes(offer.source?.sourceType),
  checkout:{available:checkoutAvailable===true,location:'supplier_website',requiresBuyerConfirmation:true,requiresPriceRecheck:true},
  notice:'Supplier statements and buyer opinions are separate evidence. Missing charges are not zero. This response does not reserve stock or create a referral.'
 };
}
