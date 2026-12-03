import { authorise, mappingRequired } from '../_adapter';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<Response> {
  const denied = authorise(request);
  if (denied) return denied;
  // TODO: Validate bounded input and map real knowledge data to adapter-contract.json.
  // Do not return sample inventory, made-up policies or a success result before mapping.
  return mappingRequired();
}
