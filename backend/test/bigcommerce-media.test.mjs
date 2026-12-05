import test from 'node:test';import assert from 'node:assert/strict';
import {bigcommerceProductMedia} from '../src/bigcommerce-media.mjs';
import {makeDriver} from '../src/connections/drivers.mjs';
const image={url:'https://cdn.example.com/product.jpg',altText:'<b>Product</b>'};
test('BigCommerce galleries retain distinct images and videos, reject unsafe URLs and respect display permission',()=>{
 const item={defaultImage:image,images:{edges:[{node:image},{node:{url:'https://cdn.example.com/side.jpg'}},{node:{url:'http://cdn.example.com/insecure.jpg'}}]},videos:{edges:[{node:{url:'https://www.youtube.com/watch?v=abc',title:'<i>Demo</i>'}},{node:{url:'javascript:alert(1)'}}]}};
 const media=bigcommerceProductMedia(item,true);assert.equal(media.length,3);assert.equal(media[0].caption,'Product');assert.equal(media[2].type,'video');assert.equal(media[2].caption,'Demo');assert.ok(media.every(m=>m.displayRights));assert.ok(bigcommerceProductMedia(item,false).every(m=>!m.displayRights));
 assert.throws(()=>bigcommerceProductMedia({images:{edges:Array(5).fill({node:image})}},true),/bounded/);
 assert.throws(()=>bigcommerceProductMedia({videos:{edges:'invalid'}},true),/bounded/);
});
test('BigCommerce search requests bounded galleries and reports incomplete media without claiming exact prices',async()=>{
 let query;const config={id:'bc',ownerAccountId:'seller',name:'Seller',type:'bigcommerce',supplierCountry:'BH',categories:['goods'],enabled:true,baseUrl:'https://seller.example.com',mediaDisplayApproved:true,authorization:{approved:true,approvedBy:'operator',evidenceRef:'test'}};
 const product={entityId:1,name:'Chair',path:'/chair',images:{pageInfo:{hasNextPage:true},edges:[{node:image}]},videos:{edges:[{node:{url:'https://videos.example.com/demo.mp4',title:'Demo'}}]}};
 const products={edges:[{node:product}]};
 const driver=makeDriver(config,{accountAccess:async()=>({id:'seller',status:'active',connectionAccepted:true}),http:async(_,options)=>{query=options.body.query;return {data:{data:{site:{search:{searchProducts:{products}}}}}};}});
 const result=await driver.search({category:'goods',transaction:'buy',searchPhrase:'chair'});assert.match(query,/images\(first:4\)/);assert.match(query,/videos\(first:4\)/);assert.equal([...query].filter(c=>c==='{').length,[...query].filter(c=>c==='}').length);assert.equal(result.coverage.mediaTruncated,true);assert.equal(result.listings[0].media.length,2);assert.equal(result.listings[0].price.amount,null);
});

