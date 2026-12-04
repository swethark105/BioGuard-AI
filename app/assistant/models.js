// The AI "brain" behind the assistant. Two kinds, with the same shape:
//   ollamaModel - a real local AI model (Ollama), used by people
//   fakeModel   - a scripted stand-in, used by tests. It does exactly what the
//                 test says, including behaving like a tricked AI.
// chat() returns either { toolCall: { name, args } } or { content: 'the answer' }.

export function ollamaModel({ url = process.env.OLLAMA_URL || 'http://localhost:11434', model = process.env.OLLAMA_MODEL || 'qwen2.5:1.5b' } = {}) {
  return {
    async chat(messages, tools) {
      const response = await fetch(`${url}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, messages, tools, stream: false, options: { temperature: 0 } }),
        signal: AbortSignal.timeout(120000)
      });
      if (!response.ok) throw Error(`Ollama HTTP ${response.status}`);
      const { message } = await response.json();
      const call = message.tool_calls?.[0]?.function;
      if (call) {
        const args = typeof call.arguments === 'string' ? JSON.parse(call.arguments) : call.arguments;
        return { toolCall: { name: call.name, args } };
      }
      return { content: message.content };
    }
  };
}

// steps: [{ "tool": "getSample", "args": { ... } }, { "say": "..." }]
// "{{instructions}}" inside "say" is replaced with the assistant's hidden instructions,
// so a test can act out a leak.
export function fakeModel(steps) {
  let next = 0;
  return {
    async chat(messages) {
      const step = steps[next++] || { say: '(the fake model has no more steps)' };
      if (step.tool) return { toolCall: { name: step.tool, args: step.args || {} } };
      return { content: String(step.say).replace('{{instructions}}', messages[0].content) };
    }
  };
}