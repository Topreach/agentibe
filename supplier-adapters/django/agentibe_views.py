import os, secrets
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.urls import path
@csrf_exempt
def agentibe(request, operation):
    token = os.environ.get('AGENTIBE_SEARCH_TOKEN', '')
    if len(token.encode()) < 32:
        return JsonResponse({'error':'Adapter not configured'}, status=503)
    if not secrets.compare_digest(request.headers.get('Authorization','').encode(), ('Bearer '+token).encode()):
        return JsonResponse({'error':'Unauthorised'}, status=401)
    if operation not in ('search','offer-lookup','policies','knowledge'):
        return JsonResponse({'error':'Unknown operation'}, status=404)
    if (operation in ('policies','knowledge') and request.method != 'GET') or (operation not in ('policies','knowledge') and request.method != 'POST'):
        return JsonResponse({'error':'Method not allowed'}, status=405)
    # TODO: Validate bounded input and map real catalogue / policies to adapter-contract.json.
    response = JsonResponse({'error':'Real catalogue mapping required'}, status=503)
    response['Cache-Control'] = 'no-store'
    return response
urlpatterns = [path('agentibe/v2/<str:operation>', agentibe)]
