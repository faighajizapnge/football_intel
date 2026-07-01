// Serverless function (Vercel). Keeps the Anthropic API key private on the server side.
// The public website calls this endpoint instead of calling Anthropic directly.

const SYSTEM_PROMPT = "You are a football (soccer) research agent. Use web search to find current, accurate information. Respond with ONLY a raw JSON object, no markdown fences, no preamble, matching exactly this shape: {\"kind\":\"club|player|league|match|other\",\"name\":\"string\",\"summary\":\"2-3 sentence plain-language summary, no quoted text\",\"scores\":[{\"label\":\"string e.g. 'vs Chelsea (FT)'\",\"value\":\"string e.g. '2-1'\"}],\"facts\":[{\"label\":\"string\",\"value\":\"string\"}],\"sourceNote\":\"one short string naming general source type, e.g. 'Recent web reports'\"}. Keep facts to at most 6 items and scores to at most 3 items. If something is unknown, omit the field rather than guessing.";

module.exports = async (req, res) => {
  // Allow the browser to call this endpoint
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    res.status(500).json({ error: 'Server is missing ANTHROPIC_API_KEY. Add it in your Vercel project settings.' });
    return;
  }

  const { prompt } = req.body || {};
  if (!prompt || typeof prompt !== 'string') {
    res.status(400).json({ error: 'Missing "prompt" string in request body' });
    return;
  }

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 1000,
        system: SYSTEM_PROMPT,
        messages: [{ role: 'user', content: prompt }],
        tools: [{ type: 'web_search_20250305', name: 'web_search' }]
      })
    });

    const data = await response.json();

    if (!response.ok) {
      res.status(response.status).json({ error: data.error?.message || 'Anthropic API error' });
      return;
    }

    res.status(200).json(data);
  } catch (err) {
    res.status(500).json({ error: 'Server error contacting Anthropic API' });
  }
};
