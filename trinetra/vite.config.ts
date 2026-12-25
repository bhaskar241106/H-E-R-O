import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import {
  createHoneypotRecorder,
  trinetraHoneypotPlugin,
} from './server/honeypot';

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
}

function sendJson(res: ServerResponse, status: number, body: Record<string, unknown>) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

function trinetraGroqCopilotPlugin(
  groqKeysRaw: string,
  groqModel: string,
  groqBaseUrl: string,
): Plugin {
  const keys = groqKeysRaw
    .split(',')
    .map((k) => k.trim())
    .filter(Boolean);
  const model = groqModel.trim() || 'openai/gpt-oss-20b';
  const baseUrl = (groqBaseUrl.trim() || 'https://api.groq.com/openai/v1').replace(/\/+$/, '');

  const attach = (middlewares: {
    use: (
      path: string,
      handler: (req: IncomingMessage, res: ServerResponse, next: () => void) => void,
    ) => void;
  }) => {
    middlewares.use('/api/copilot/groq', (req, res, next) => {
      if (req.method !== 'POST') {
        next();
        return;
      }
      void (async () => {
        if (keys.length === 0) {
          sendJson(res, 200, {
            status: 'provider_unavailable',
            content: null,
            model_used: 'deterministic_evidence_grounder',
          });
          return;
        }
        try {
          const body = await readJsonBody(req);
          const question = typeof body.question === 'string' ? body.question.trim() : '';
          const intent = typeof body.intent === 'string' ? body.intent : 'incident_discovery';
          const evidenceLines = Array.isArray(body.evidenceLines)
            ? body.evidenceLines.filter((x): x is string => typeof x === 'string')
            : [];

          const systemPrompt = [
            'You are TRINETRA Disaster Response Copilot for the TriNetra Command Centre.',
            'Rules: Be concise, operational, and strictly evidence-grounded.',
            'Never fabricate incidents, observations, or assessments.',
            'Never issue autonomous emergency dispatches or declare structures safe.',
          ].join(' ');

          const evidenceBlock =
            evidenceLines.length > 0
              ? `Retrieved TRINETRA Records:\n${evidenceLines.join('\n')}`
              : 'Retrieved TRINETRA Records: None matching in current database.';

          const userPrompt = `Intent: ${intent}\n${evidenceBlock}\n\nUser Question: ${question}`;

          let lastStatus = 'provider_unavailable';
          for (const key of keys) {
            try {
              const resp = await fetch(`${baseUrl}/chat/completions`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${key}`,
                },
                body: JSON.stringify({
                  model,
                  temperature: 0.1,
                  max_tokens: 800,
                  messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: userPrompt },
                  ],
                }),
              });
              if (resp.status === 429) {
                lastStatus = 'rate_limited';
                continue;
              }
              if (resp.status === 401 || resp.status === 403) {
                lastStatus = 'auth_error';
                continue;
              }
              if (!resp.ok) {
                lastStatus = 'invalid_response';
                continue;
              }
              const data = (await resp.json()) as {
                choices?: Array<{ message?: { content?: string } }>;
              };
              const text = data.choices?.[0]?.message?.content?.trim();
              if (!text) {
                lastStatus = 'invalid_response';
                continue;
              }
              sendJson(res, 200, { status: 'live_llm', content: text, model_used: model });
              return;
            } catch {
              lastStatus = 'timeout';
            }
          }
          sendJson(res, 200, {
            status: lastStatus,
            content: null,
            model_used: 'deterministic_evidence_grounder',
          });
        } catch {
          sendJson(res, 200, {
            status: 'invalid_response',
            content: null,
            model_used: 'deterministic_evidence_grounder',
          });
        }
      })();
    });

    middlewares.use('/api/vision/groq', (req, res, next) => {
      if (req.method !== 'POST') {
        next();
        return;
      }
      void (async () => {
        if (keys.length === 0) {
          sendJson(res, 200, {
            status: 'provider_unavailable',
            content: null,
            model_used: 'unconfigured',
          });
          return;
        }
        try {
          const body = await readJsonBody(req);
          const question = typeof body.question === 'string' ? body.question.trim() : '';
          const imageDataUrl = typeof body.imageDataUrl === 'string' ? body.imageDataUrl.trim() : '';
          if (!imageDataUrl) {
            sendJson(res, 200, { status: 'invalid_image', content: null });
            return;
          }
          const visionModel = 'qwen/qwen3.8-27b';
          const prompt =
            question ||
            'Analyze this disaster field photograph and summarize structural/road damage and safety observations objectively.';
          for (const key of keys) {
            try {
              const resp = await fetch(`${baseUrl}/chat/completions`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
                body: JSON.stringify({
                  model: visionModel,
                  temperature: 0.1,
                  max_tokens: 700,
                  messages: [
                    {
                      role: 'user',
                      content: [
                        { type: 'text', text: prompt },
                        { type: 'image_url', image_url: { url: imageDataUrl } },
                      ],
                    },
                  ],
                }),
              });
              if (!resp.ok) continue;
              const data = (await resp.json()) as {
                choices?: Array<{ message?: { content?: string } }>;
              };
              const text = data.choices?.[0]?.message?.content?.trim();
              if (text) {
                sendJson(res, 200, { status: 'live_llm', content: text, model_used: visionModel });
                return;
              }
            } catch {
              // try next key
            }
          }
          sendJson(res, 200, { status: 'provider_unavailable', content: null, model_used: visionModel });
        } catch {
          sendJson(res, 200, { status: 'invalid_response', content: null, model_used: 'qwen/qwen3.8-27b' });
        }
      })();
    });
  };

  return {
    name: 'trinetra-groq-copilot',
    configureServer(server) {
      attach(server.middlewares);
    },
    configurePreviewServer(server) {
      attach(server.middlewares);
    },
  };
}

export default defineConfig(({ mode }) => {
  const serverEnv = loadEnv(mode, __dirname, '');
  const groqKeys =
    serverEnv.GROQ_API_KEYS || serverEnv.TRINETRA_LLM_API_KEYS || serverEnv.GROQ_API_KEY || '';
  const groqModel = serverEnv.TRINETRA_LLM_MODEL || 'openai/gpt-oss-20b';
  const groqBaseUrl = serverEnv.TRINETRA_LLM_BASE_URL || 'https://api.groq.com/openai/v1';
  const recordHoneypot = createHoneypotRecorder(path.join(__dirname, 'logs/honeypot.log'));

  return {
    plugins: [
      trinetraHoneypotPlugin(recordHoneypot),
      react(),
      tailwindcss(),
      trinetraGroqCopilotPlugin(groqKeys, groqModel, groqBaseUrl),
    ],
    resolve: {
      alias: {
        '@trinetra/api-client': path.resolve(__dirname, 'packages/api-client/src/index.ts'),
        '@trinetra/configuration': path.resolve(__dirname, 'packages/configuration/src/index.ts'),
        '@trinetra/shared-types': path.resolve(__dirname, 'packages/shared-types/src/index.ts'),
        '@trinetra/shared-ui': path.resolve(__dirname, 'packages/shared-ui/src/index.tsx'),
        '@trinetra/validation': path.resolve(__dirname, 'packages/validation/src/index.ts'),
      },
    },
    optimizeDeps: {
      exclude: ['maplibre-gl'],
    },
    server: {
      fs: {
        deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '*.log'],
      },
      proxy: {
        '/bhuvan-wms': {
          target: 'https://bhuvan-vec1.nrsc.gov.in',
          changeOrigin: true,
          rewrite: (p) => p.replace(/^\/bhuvan-wms/, '/bhuvan/gwc/service/wms'),
        },
      },
    },
    preview: {
      proxy: {
        '/bhuvan-wms': {
          target: 'https://bhuvan-vec1.nrsc.gov.in',
          changeOrigin: true,
          rewrite: (p) => p.replace(/^\/bhuvan-wms/, '/bhuvan/gwc/service/wms'),
        },
      },
    },
    build: {
      chunkSizeWarningLimit: 1200,
    },
  };
});
