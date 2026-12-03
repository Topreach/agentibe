import os, secrets
from fastapi import APIRouter, Request, HTTPException
router = APIRouter()
@router.api_route('/agentibe/v2/{operation}', methods=['GET', 'POST'])
async def agentibe(operation: str, request: Request):
    token = os.environ.get('AGENTIBE_SEARCH_TOKEN', '')
    if len(token.encode()) < 32:
        raise HTTPException(503, 'Adapter not configured')
    if not secrets.compare_digest(request.headers.get('authorization', '').encode(), ('Bearer ' + token).encode()):
        raise HTTPException(401, 'Unauthorised')
    if operation not in ('search', 'offer-lookup', 'policies', 'knowledge'):
        raise HTTPException(404, 'Unknown operation')
    if (operation in ('policies','knowledge')) != (request.method == 'GET'):
        raise HTTPException(405, 'Method not allowed')
    # TODO: Validate bounded input and map real catalogue / policies to adapter-contract.json.
    raise HTTPException(503, 'Real catalogue mapping required')
