using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
public static class AgentibeRoutes {
 public static void MapAgentibe(this IEndpointRouteBuilder endpoints) {
  endpoints.MapMethods("/agentibe/v2/{operation}",new[]{"GET","POST"},(HttpContext ctx,string operation)=> {
   var token=Environment.GetEnvironmentVariable("AGENTIBE_SEARCH_TOKEN");
   if(token is null||Encoding.UTF8.GetByteCount(token)<32)return Results.Json(new{error="Adapter not configured"},statusCode:503);
   var expected=Encoding.UTF8.GetBytes("Bearer "+token);
   var supplied=Encoding.UTF8.GetBytes(ctx.Request.Headers["Authorization"].ToString());
   if(!CryptographicOperations.FixedTimeEquals(supplied,expected))return Results.Unauthorized();
   if(operation is not ("search" or "offer-lookup" or "policies" or "knowledge"))return Results.NotFound();
   if(((operation=="policies"||operation=="knowledge") && ctx.Request.Method!="GET")||((operation!="policies"&&operation!="knowledge") && ctx.Request.Method!="POST"))return Results.StatusCode(405);
   // TODO: Validate bounded input and map real catalogue / policies to adapter-contract.json.
   ctx.Response.Headers["Cache-Control"]="no-store";
   return Results.Json(new{error="Real catalogue mapping required"},statusCode:503);
  });
 }
}
