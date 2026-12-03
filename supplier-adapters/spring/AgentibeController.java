import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Map;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
// Spring Boot 3+ example: put this in your application's scanned package.
@RestController
public class AgentibeController {
 @RequestMapping(value="/agentibe/v2/{operation}",method={RequestMethod.GET,RequestMethod.POST})
 public ResponseEntity<?> handle(@PathVariable String operation, HttpServletRequest request) {
  String token=System.getenv("AGENTIBE_SEARCH_TOKEN");
  if(token==null||token.getBytes(StandardCharsets.UTF_8).length<32)return ResponseEntity.status(503).body(Map.of("error","Adapter not configured"));
  String supplied=request.getHeader("Authorization");
  if(supplied==null||!MessageDigest.isEqual(supplied.getBytes(StandardCharsets.UTF_8),("Bearer "+token).getBytes(StandardCharsets.UTF_8)))return ResponseEntity.status(401).build();
  if(!java.util.Set.of("search","offer-lookup","policies","knowledge").contains(operation))return ResponseEntity.notFound().build();
  if(((operation.equals("policies")||operation.equals("knowledge"))&&!request.getMethod().equals("GET"))||(!(operation.equals("policies")||operation.equals("knowledge"))&&!request.getMethod().equals("POST")))return ResponseEntity.status(405).build();
  // TODO: Validate bounded input and map your real catalogue / policies to adapter-contract.json.
  return ResponseEntity.status(503).header("Cache-Control","no-store").body(Map.of("error","Real catalogue mapping required"));
 }
}
