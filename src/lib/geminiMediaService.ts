import { GoogleGenAI } from '@google/genai';
import { sanitizePlainText } from './serverSecurity.ts';
import { inspectSvgMarkup, stripUnsafeSvgMarkup } from './svgLayersLogic.ts';

function getApiKeyOrThrow(): string {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured yet. Add your key in Settings > Secrets to generate AI media.'
    );
  }
  return apiKey;
}

function getStandardAi(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: getApiKeyOrThrow(),
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

function getMediaBetaAi(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: getApiKeyOrThrow(),
    httpOptions: {
      apiVersion: 'v1beta',
      timeout: 300_000,
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

export function formatGeminiUpstreamError(error: unknown): { status: number; message: string } {
  const rawMessage = error instanceof Error ? error.message : String(error);
  const lower = rawMessage.toLowerCase();

  if (lower.includes('not configured') || lower.includes('api_key_invalid') || lower.includes('api key')) {
    return {
      status: 400,
      message:
        'Please configure a valid GEMINI_API_KEY in Settings > Secrets and try again.',
    };
  }
  if (lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      message:
        'This Gemini model requires an active billing-enabled API key in Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message:
        'Gemini API quota limit reached. Try the Standard layer mode or check your billing tier in Settings > Secrets.',
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 404,
      message: 'Requested Gemini model endpoint is unavailable right now.',
    };
  }
  return {
    status: 502,
    message: rawMessage.slice(0, 260) || 'Gemini service could not complete the request.',
  };
}

export async function generateEditableSvgLayers(params: {
  prompt: string;
  mode?: 'standard' | 'nano-banana-3';
}): Promise<{
  svgXml: string;
  previewDataUrl?: string;
  modelUsed: string;
  layerCount: number;
}> {
  const cleanPrompt = sanitizePlainText(params.prompt, 400);
  if (!cleanPrompt) {
    throw new Error('Please describe the layered illustration you want to create.');
  }

  // Optional Nano Banana 3 layered SVG pipeline (v1beta, @google/genai >= 3.8.0)
  if (params.mode === 'nano-banana-3') {
    const betaAi = getMediaBetaAi();
    const interaction = await betaAi.interactions.create({
      model: 'gemini-nano-banana-3',
      input: `Create a clean, child-friendly layered SVG illustration with clearly grouped <g id="..."> layers and editable <text> labels for: ${cleanPrompt}`,
      generation_config: {
        image_config: { task: 'svg_layering' },
        thinking_level: 'medium',
      } as Record<string, unknown>,
      stream: false,
      store: false,
    } as Parameters<GoogleGenAI['interactions']['create']>[0] & { stream: false });

    let svgXml = '';
    let previewDataUrl: string | undefined;
    const steps = 'steps' in interaction ? (interaction.steps ?? []) : [];

    for (const step of steps) {
      if (step.type !== 'model_output') continue;
      for (const block of step.content ?? []) {
        if (block.type === 'image' && block.data) {
          if (block.mime_type === 'image/svg+xml') {
            svgXml = stripUnsafeSvgMarkup(Buffer.from(block.data, 'base64').toString('utf-8'));
          } else if (!previewDataUrl) {
            previewDataUrl = `data:${block.mime_type || 'image/png'};base64,${block.data}`;
          }
        }
      }
    }

    if (!svgXml) {
      throw new Error('Nano Banana 3 did not return an editable SVG layer block.');
    }

    const { layers } = inspectSvgMarkup(svgXml);
    return {
      svgXml,
      previewDataUrl,
      modelUsed: 'gemini-nano-banana-3',
      layerCount: layers.length,
    };
  }

  // Default free-tier compatible Gemini 4 Hydrogen structured SVG generator
  const ai = getStandardAi();
  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: `Design a colorful, clean tactile vector illustration for: "${cleanPrompt}".`,
    system_instruction: [
      'You are an SVG vector illustrator for Feelings Studio.',
      'Return ONLY a JSON object matching the schema.',
      'Build a valid <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" width="800" height="500">.',
      'Organize the scene into 4 to 6 distinct semantic <g id="layer-..." data-layer-name="..."> groups ordered back-to-front (background, midground, character/object, foreground/accent, and a banner/label group containing one <text> element).',
      'Use crisp fills, gentle strokes, rounded corners, no <script>, no <foreignObject>, and no external image URLs.',
    ].join(' '),
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          svgXml: { type: 'string' },
        },
        required: ['title', 'svgXml'],
      },
    },
    generation_config: {
      thinking_level: 'low',
    },
    store: false,
  });

  const rawJson = interaction.output_text?.trim() || '{}';
  const parsed = JSON.parse(rawJson) as { svgXml?: string };
  const cleanedSvg = stripUnsafeSvgMarkup(parsed.svgXml || '');
  if (!cleanedSvg) {
    throw new Error('Gemini returned an invalid SVG document. Please try rephrasing your prompt.');
  }

  const { layers } = inspectSvgMarkup(cleanedSvg);
  return {
    svgXml: cleanedSvg,
    modelUsed: 'gemini-4-hydrogen',
    layerCount: layers.length,
  };
}

export async function animateImageWithOmniFlash(params: {
  imageBase64: string;
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp';
  prompt: string;
  aspectRatio: '16:9' | '9:16';
  duration?: '5s' | '8s' | '10s';
}): Promise<{
  videoDataUrl: string;
  mimeType: string;
}> {
  const cleanPrompt =
    sanitizePlainText(params.prompt, 400) ||
    'Gently animate the scene with soft natural motion and warm lighting.';

  const betaAi = getMediaBetaAi();
  const interaction = await betaAi.interactions.create(
    {
      model: 'gemini-omni-1.2-flash',
      input: [
        {
          type: 'image',
          mime_type: params.mimeType,
          data: params.imageBase64,
        },
        {
          type: 'text',
          text: cleanPrompt,
        },
      ],
      background: false,
      store: false,
      stream: false,
      response_format: {
        type: 'video',
        aspect_ratio: params.aspectRatio,
        duration: params.duration ?? '5s',
        resolution: '720p',
      },
    } as Parameters<GoogleGenAI['interactions']['create']>[0] & { stream: false },
    { timeout: 300_000 }
  );

  const videoPart = 'output_video' in interaction ? interaction.output_video : undefined;
  if (videoPart?.data) {
    const mimeType = videoPart.mime_type || 'video/mp4';
    return {
      videoDataUrl: `data:${mimeType};base64,${videoPart.data}`,
      mimeType,
    };
  }

  if (videoPart?.uri) {
    const apiKey = getApiKeyOrThrow();
    const res = await fetch(videoPart.uri, {
      headers: { 'x-goog-api-key': apiKey },
    });
    if (!res.ok) {
      throw new Error(`Failed to fetch generated video (${res.status}).`);
    }
    const arrayBuffer = await res.arrayBuffer();
    const mimeType = videoPart.mime_type || 'video/mp4';
    const base64 = Buffer.from(arrayBuffer).toString('base64');
    return {
      videoDataUrl: `data:${mimeType};base64,${base64}`,
      mimeType,
    };
  }

  throw new Error('Video generation did not return a video payload.');
}
