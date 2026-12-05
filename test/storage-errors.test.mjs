import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createPreviewServer } from "../scripts/dev-server.mjs";

test("account driver failures return an unavailable response without database details", async () => {
  const service = {
    session: async () => null,
    enter: async () => {
      throw Object.assign(Error("private-host-and-database-details"), {
        code: "ECONNREFUSED",
      });
    },
  };
  const server = createPreviewServer({ buyerService: service });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const origin = "http://127.0.0.1:" + server.address().port;
    const response = await fetch(origin + "/api/buyer-login", {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "fixture@example.com",
        password: "fixture",
      }),
    });
    assert.equal(response.status, 503);
    assert.ok(!(await response.text()).includes("private-host"));
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("mobile driver failures return an unavailable response without PostgreSQL details", async () => {
  const service = {
    start: async () => {
      throw Object.assign(Error("private-database-credential-details"), {
        code: "28P01",
      });
    },
  };
  const server = createPreviewServer({ mobileAccessService: service });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const origin = "http://127.0.0.1:" + server.address().port;
    const response = await fetch(origin + "/api/mobile-access", {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify({ action: "start", role: "buyer" }),
    });
    assert.equal(response.status, 503);
    assert.ok(!(await response.text()).includes("private-database"));
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("Google sign-in failures do not put database details in the redirect URL", async () => {
  const buyers = {
    google: async () => {
      throw Object.assign(Error("private-google-database-details"), {
        code: "28P01",
      });
    },
  };
  const googleService = {
    complete: async () => ({ role: "buyer", profile: {}, context: {} }),
  };
  const server = createPreviewServer({ buyerService: buyers, googleService });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const origin = "http://127.0.0.1:" + server.address().port;
    const response = await fetch(
      origin + "/api/auth/google/callback?state=fixture&code=fixture",
      { redirect: "manual", headers: { Cookie: "agentibe_oauth_role=buyer" } },
    );
    assert.equal(response.status, 303);
    assert.ok(!response.headers.get("location").includes("private-google"));
    assert.ok(
      decodeURIComponent(response.headers.get("location")).includes(
        "temporarily unavailable",
      ),
    );
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('search storage failures return 503 without leaking the PostgreSQL connection address',async()=>{
  const buyerService={session:async()=>null,guestUsed:async()=>false,recordSearch:async()=>{}};
  const commerceService={search:async()=>{throw Object.assign(Error('private-search-db-address'),{code:'ECONNREFUSED'});}};
  const server=createPreviewServer({buyerService,commerceService,accountService:{}});server.listen(0,'127.0.0.1');await once(server,'listening');
  try{
    const origin='http://127.0.0.1:'+server.address().port;
    const response=await fetch(origin+'/api/search',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({category:'goods',transaction:'buy',scope:'foreign',buyerCountry:'BH',supplierCountry:'NG',quantity:1,mode:'Retail',searchPhrase:'chair'})});
    assert.equal(response.status,503);assert.ok(!(await response.text()).includes('private-search'));
  }finally{await new Promise(resolve=>server.close(resolve));}
});

test('handoff storage failures return 503 without exposing database details',async()=>{
  const buyerService={session:async()=>({id:'fixture-buyer'})},commerceService={handoff:async()=>{throw Object.assign(Error('private-referral-table-details'),{code:'42P01'});}};
  const server=createPreviewServer({buyerService,commerceService,accountService:{}});server.listen(0,'127.0.0.1');await once(server,'listening');
  try{
    const origin='http://127.0.0.1:'+server.address().port;
    const response=await fetch(origin+'/api/handoff',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({offerToken:'fixture',confirm:true})});
    assert.equal(response.status,503);assert.ok(!(await response.text()).includes('private-referral'));
  }finally{await new Promise(resolve=>server.close(resolve));}
});
