const questionSetSchema = (payload, expectedCount) => {
  if (
    !payload
    || typeof payload !== 'object'
    || Array.isArray(payload)
    || Object.keys(payload).length !== 1
    || !Array.isArray(payload.questions)
    || payload.questions.length !== expectedCount
  ) {
    throw new Error('Response must contain exactly the requested number of questions');
  }

  const questions = payload.questions.map((question) => {
    if (
      !question
      || typeof question !== 'object'
      || Array.isArray(question)
      || Object.keys(question).sort().join(',') !== 'correctIndex,options,text'
      || typeof question.text !== 'string'
      || !question.text.trim()
      || !Array.isArray(question.options)
      || question.options.length !== 4
      || question.options.some((option) => typeof option !== 'string' || !option.trim())
      || !Number.isInteger(question.correctIndex)
      || question.correctIndex < 0
      || question.correctIndex > 3
    ) {
      throw new Error('One or more questions do not match the required JSON schema');
    }

    return {
      text: question.text.trim(),
      options: question.options.map((option) => option.trim()),
      correctIndex: question.correctIndex,
    };
  });

  return { questions };
};

export function createAiQuestionService({ apiKey, model, baseUrl, fetchImpl = fetch }) {
  return {
    async generate({ topic, questionCount }) {
      let lastError;

      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          const response = await fetchImpl(`${baseUrl}/chat/completions`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${apiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              model,
              temperature: 0.4,
              response_format: { type: 'json_object' },
              messages: [
                {
                  role: 'system',
                  content: 'Generate accurate, unambiguous multiple-choice quiz questions. Return only a JSON object with exactly this shape: {"questions":[{"text":"question","options":["A","B","C","D"],"correctIndex":0}]}. Include exactly four non-empty options and a correctIndex from 0 to 3. Do not add any other keys or markdown.',
                },
                {
                  role: 'user',
                  content: `Create exactly ${questionCount} distinct quiz questions about: ${topic}`,
                },
              ],
            }),
            signal: AbortSignal.timeout(30000),
          });

          if (!response.ok) {
            const body = await response.text();
            throw new Error(`Question provider returned HTTP ${response.status}: ${body.slice(0, 300)}`);
          }

          const completion = await response.json();
          const content = completion.choices?.[0]?.message?.content;
          if (typeof content !== 'string') {
            throw new Error('Question provider returned no JSON content');
          }

          return questionSetSchema(JSON.parse(content), questionCount);
        } catch (error) {
          lastError = error;
        }
      }

      throw new Error(`Could not generate valid quiz questions after 2 attempts: ${lastError.message}`, {
        cause: lastError,
      });
    },
  };
}
