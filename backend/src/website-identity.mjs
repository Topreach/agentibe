import {approvedUrl} from './connections/transport.mjs';
export function websiteIdentity(value){const url=approvedUrl(value);if(url.search)throw Error('Use a website address without query parameters');const host=url.hostname.toLowerCase().replace(/\.$/,'').replace(/^www\./,'');return {key:host,url:url.href};}
