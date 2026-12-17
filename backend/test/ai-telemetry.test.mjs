import test from 'node:test';import assert from 'node:assert/strict';
import {AiTelemetry,classifyAiOutcome,aiOutcomeCategories,aiOutcomeSurfaces} from '../src/ai-telemetry.mjs';

test('contract rejections map to bounded categories carrying schema field names only',()=>{
 assert.equal(classifyAiOutcome(Error('AI inferred an unstated quantity. Please clarify your request.')),'rejected:inferred:quantity');
 assert.equal(classifyAiOutcome(Error('AI inferred an unstated budgetBasis. Please clarify your request.')),'rejected:inferred:budgetBasis');
 assert.equal(classifyAiOutcome(Error('Invalid AI category')),'rejected:invalid:category');
 assert.equal(classifyAiOutcome(Error('AI inferred an unstated hacker.')),null);
 assert.equal(classifyAiOutcome(Error('Invalid AI hacker')),null);
 assert.equal(classifyAiOutcome(Error('AI brief could not be validated. Please try again.')),'rejected:summary');
 assert.equal(classifyAiOutcome(Error('AI evidence does not match your request. Please try again.')),'rejected:evidence');
 assert.equal(classifyAiOutcome(Error('Supplier answer evidence could not be validated.')),'rejected:evidence');
 assert.equal(classifyAiOutcome(Error('Invalid clarification questions')),'rejected:questions');
 assert.equal(classifyAiOutcome(Error('Image observations could not be validated.')),'rejected:observations');
 assert.equal(classifyAiOutcome(Error('Invalid country code')),'rejected:code');
 assert.equal(classifyAiOutcome(Error('Invalid currency')),'rejected:code');
 assert.equal(classifyAiOutcome(Error('Quantity needs buyer clarification')),'rejected:amount');
 assert.equal(classifyAiOutcome(Error('Invalid budget')),'rejected:amount');
});

test('provider, refusal, rate-limit and storage failures classify without leaking internals',()=>{
 assert.equal(classifyAiOutcome(Error('Buyer AI request limit reached. Please retry later.')),'rate_limited');
 assert.equal(classifyAiOutcome(Error('Buyer AI is busy. Please retry shortly.')),'rate_limited');
 assert.equal(classifyAiOutcome(Error('Request reading is busy or its hourly limit has been reached.')),'rate_limited');
 assert.equal(classifyAiOutcome(Error('Buyer AI is not configured for the shared service. Configure its existing OpenAI credential.')),'ai_unavailable');
 assert.equal(classifyAiOutcome(Error('AI request reading is unavailable (HTTP 503). Retry or edit the brief yourself.')),'ai_unavailable');
 assert.equal(classifyAiOutcome(Error('Supplier answers are temporarily unavailable. Please retry.')),'ai_unavailable');
 assert.equal(classifyAiOutcome(Error('Agentibe could not assist with that request. Please describe the goods or services you need.')),'refused');
 assert.equal(classifyAiOutcome(Error('AI could not organise this request. Try describing the goods or services you need.')),'refused');
 assert.equal(classifyAiOutcome(Error('The reply was incomplete. Please retry.')),'ai_incomplete');
 assert.equal(classifyAiOutcome(Error('AI reading was incomplete. Please retry.')),'ai_incomplete');
 assert.equal(classifyAiOutcome(Error('The reply could not be read. Please retry.')),'ai_incomplete');
 assert.equal(classifyAiOutcome(Object.assign(Error('connect failed'),{code:'ECONNREFUSED'})),'storage_unavailable');
 assert.equal(classifyAiOutcome(Object.assign(Error('database is busy'),{code:'ERR_SQLITE_BUSY'})),'storage_unavailable');
});

test('non-contract request failures are not counted',()=>{
 for(const message of ['Sign in to continue after your first guest search.','Same-origin request required.','Use POST.','JSON content type required','Describe your request in 1–2,000 characters.','Use up to 16 conversation messages, then start a new request.','Ask a question of 1–1,000 characters.','The selected offer changed. Review the selection and resend your question.','Search and select a current offer first.','Provide a JSON request object.'])assert.equal(classifyAiOutcome(Error(message)),null,message);
 assert.equal(classifyAiOutcome(null),null);assert.equal(classifyAiOutcome(Error()),null);
});

test('sqlite telemetry increments bounded counters and stores no request content',()=>{
 const telemetry=new AiTelemetry({file:':memory:'});
 telemetry.record('brief','accepted');telemetry.record('brief','accepted');telemetry.record('conversation','rejected:evidence');telemetry.record('answer','rate_limited');
 assert.throws(()=>telemetry.record('brief','made-up'),/Unknown AI outcome/);assert.throws(()=>telemetry.record('window','accepted'),/Unknown AI outcome/);
 const {days,totals}=telemetry.summary();assert.equal(totals['brief:accepted'],2);assert.equal(totals['conversation:rejected:evidence'],1);assert.equal(totals['answer:rate_limited'],1);
 assert.equal(days.length,3);
 for(const row of days){assert.deepEqual(Object.keys(row),['day','surface','category','count']);assert.match(row.day,/^\d{4}-\d{2}-\d{2}$/);assert.ok(aiOutcomeSurfaces.has(row.surface));assert.ok(aiOutcomeCategories.has(row.category));}
 telemetry.close();
});
