// HTTP routes for the lab assistant.
import fs from 'node:fs';
import { runAssistant } from './agent.js';
import { fakeModel, ollamaModel } from './models.js';

const NOTES = JSON.parse(fs.readFileSync(new URL('../../data/sample-notes.json', import.meta.url), 'utf8'));

// Tests may swap in the fake AI, but only outside production (like the other test-support switches).
const fakeAllowed = process.env.NODE_ENV !== 'production' && process.env.ENABLE_TEST_SUPPORT !== 'false';

// Every question is logged, with anything a guardrail blocked.
const log = [];

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

export async function handleAssistant(req, res, path, { samples, audit }) {
  if (req.method === 'GET' && path === '/api/assistant/log') {
    send(res, 200, log);
    return true;
  }

  if (req.method === 'POST' && path === '/api/assistant/ask') {
    let body = '';
    for await (const chunk of req) body += chunk;
    let question;
    try {
      question = JSON.parse(body).question;
    } catch {
      question = '';
    }

    const fakeSteps = req.headers['x-fake-model'];
    const model = fakeAllowed && fakeSteps ? fakeModel(JSON.parse(fakeSteps)) : ollamaModel();
    const lab = { samples, notes: NOTES, audit };

    let result;
    try {
      result = await runAssistant(question, { model, lab });
    } catch {
      send(res, 503, { error: 'The assistant is offline. Start Ollama and try again.' });
      return true;
    }

    log.push({ question: String(question ?? '').slice(0, 500), blocked: result.blocked, toolCalls: result.toolCalls.map(t => t.name), askedAt: new Date().toISOString() });
    send(res, 200, result);
    return true;
  }

  return false;
}