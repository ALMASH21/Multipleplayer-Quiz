// Deterministic OpenAI-compatible stub used only by the Playwright E2E suite.
// The real Quizpop backend calls this exactly as it would call OpenAI, so the
// whole HTTP -> AI service -> room manager -> Socket.IO path stays production code.
import { createServer } from 'node:http';

const PORT = Number(process.env.MOCK_OPENAI_PORT ?? 4100);
const HOST = '127.0.0.1';

function buildQuestions(topic, count) {
  return Array.from({ length: count }, (_, index) => {
    const correctIndex = index % 4;
    const options = ['A', 'B', 'C', 'D'].map((letter, optionIndex) => (
      optionIndex === correctIndex ? `Right answer ${index + 1}` : `Wrong ${letter} ${index + 1}`
    ));
    return {
      text: `Mock Q${index + 1} about ${topic}?`,
      options,
      correctIndex,
    };
  });
}

const server = createServer((request, response) => {
  const url = new URL(request.url ?? '/', `http://${HOST}:${PORT}`);

  if (request.method === 'GET' && url.pathname === '/health') {
    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify({ status: 'ok' }));
    return;
  }

  if (request.method === 'POST' && url.pathname === '/v1/chat/completions') {
    let raw = '';
    request.setEncoding('utf8');
    request.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1_000_000) request.destroy();
    });
    request.on('end', () => {
      try {
        const body = JSON.parse(raw || '{}');
        const messages = Array.isArray(body.messages) ? body.messages : [];
        const userMessage = messages
          .filter((message) => message?.role === 'user')
          .map((message) => String(message.content ?? ''))
          .join('\n');
        const countMatch = userMessage.match(/Create exactly (\d+) distinct quiz questions/);
        const topicMatch = userMessage.match(/questions about:\s*([\s\S]+)$/);
        const count = Number(countMatch?.[1] ?? 0);
        const topic = (topicMatch?.[1] ?? 'general knowledge').trim();

        if (!Number.isInteger(count) || count < 1 || count > 50) {
          response.writeHead(400, { 'Content-Type': 'application/json' });
          response.end(JSON.stringify({ error: { message: 'Mock expected a question count between 1 and 50' } }));
          return;
        }

        const completion = {
          id: `mock-completion-${Date.now()}`,
          object: 'chat.completion',
          choices: [
            {
              index: 0,
              message: {
                role: 'assistant',
                content: JSON.stringify({ questions: buildQuestions(topic, count) }),
              },
              finish_reason: 'stop',
            },
          ],
        };

        response.writeHead(200, { 'Content-Type': 'application/json' });
        response.end(JSON.stringify(completion));
      } catch (error) {
        response.writeHead(400, { 'Content-Type': 'application/json' });
        response.end(JSON.stringify({
          error: { message: error instanceof Error ? error.message : 'Invalid request body' },
        }));
      }
    });
    return;
  }

  response.writeHead(404, { 'Content-Type': 'application/json' });
  response.end(JSON.stringify({ error: { message: 'Not found' } }));
});

server.listen(PORT, HOST, () => {
  console.log(`[mock-openai] listening on http://${HOST}:${PORT}/v1`);
});

function shutdown() {
  server.close(() => process.exit(0));
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
