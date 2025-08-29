import { NextRequest, NextResponse } from 'next/server'
import OpenAI from 'openai'
import Anthropic from '@anthropic-ai/sdk'
import { YoutubeTranscript } from 'youtube-transcript'

type Provider = 'openai' | 'anthropic'

type SummarizeRequest = {
  url?: string
  videoId?: string
  transcript?: string
  provider?: Provider
  model?: string
  language?: string
  style?: 'bullets' | 'tldr' | 'detailed'
  maxOutputTokens?: number
}

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders })
}

function extractYouTubeVideoId(input?: string): string | undefined {
  if (!input) return undefined
  try {
    const url = new URL(input)
    if (url.hostname.includes('youtube.com')) {
      return url.searchParams.get('v') ?? undefined
    }
    if (url.hostname === 'youtu.be') {
      return url.pathname.replace(/^\//, '') || undefined
    }
  } catch {
    // Not a URL, maybe it's already an ID
    if (/^[a-zA-Z0-9_-]{11}$/.test(input)) return input
  }
  return undefined
}

async function getTranscriptText(params: { url?: string; videoId?: string; transcript?: string; language?: string }): Promise<{ text: string; videoId?: string }> {
  if (params.transcript && params.transcript.trim().length > 0) {
    return { text: params.transcript.trim(), videoId: params.videoId }
  }

  const videoId = params.videoId || extractYouTubeVideoId(params.url)
  if (!videoId) {
    throw new Error('Missing transcript and could not determine YouTube videoId from url/videoId')
  }

  const lang = params.language || 'en'
  try {
    const items = await YoutubeTranscript.fetchTranscript(videoId, { lang })
    const text = items.map((i) => i.text).join(' ').trim()
    if (!text) throw new Error('Transcript is empty')
    return { text, videoId }
  } catch (err) {
    throw new Error(`Failed to fetch YouTube transcript for ${videoId}: ${(err as Error).message}`)
  }
}

function buildPrompt(transcript: string, opts: { language?: string; style?: SummarizeRequest['style'] }) {
  const language = opts.language || 'English'
  const style = opts.style || 'bullets'
  const instructionsByStyle: Record<string, string> = {
    bullets: `Return a concise multi-level bullet summary with key takeaways, numbered steps if applicable, and timestamps when explicit in the text. Include a very short TL;DR at the end. Respond in ${language}.`,
    tldr: `Return a 3-6 sentence TL;DR covering the main points, trade-offs, and any calls to action. Respond in ${language}.`,
    detailed: `Return a detailed structured summary with sections: Overview, Main Points, Evidence/Examples, Counterpoints, Actionable Steps, and TL;DR. Respond in ${language}.`,
  }
  const instructions = instructionsByStyle[style] || instructionsByStyle['bullets']
  return `You are a precise YouTube video summarizer. ${instructions}\n\nTranscript:\n"""\n${transcript}\n"""`
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as SummarizeRequest
    const provider: Provider = (body.provider || 'openai') as Provider
    const model = body.model || (provider === 'openai' ? 'gpt-4o-mini' : 'claude-3-5-sonnet-20240620')
    const maxOutputTokens = body.maxOutputTokens ?? 800

    const { text: transcript, videoId } = await getTranscriptText({
      url: body.url,
      videoId: body.videoId,
      transcript: body.transcript,
      language: body.language,
    })

    const prompt = buildPrompt(transcript, { language: body.language, style: body.style })

    let summary = ''
    if (provider === 'openai') {
      if (!process.env.OPENAI_API_KEY) {
        throw new Error('OPENAI_API_KEY is not set')
      }
      const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
      const completion = await openai.chat.completions.create({
        model,
        temperature: 0.2,
        messages: [
          { role: 'system', content: 'You summarize videos accurately and concisely.' },
          { role: 'user', content: prompt },
        ],
        max_tokens: Math.min(4096, maxOutputTokens),
      })
      summary = completion.choices?.[0]?.message?.content?.trim() || ''
    } else if (provider === 'anthropic') {
      if (!process.env.ANTHROPIC_API_KEY) {
        throw new Error('ANTHROPIC_API_KEY is not set')
      }
      const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
      const message = await anthropic.messages.create({
        model,
        max_tokens: Math.min(4096, maxOutputTokens),
        temperature: 0.2,
        messages: [
          { role: 'user', content: prompt },
        ],
      })
      summary = message.content
        .map((c) => (c.type === 'text' ? c.text : ''))
        .join('')
        .trim()
    } else {
      throw new Error(`Unsupported provider: ${provider}`)
    }

    if (!summary) {
      throw new Error('Provider returned empty summary')
    }

    return NextResponse.json(
      {
        summary,
        provider,
        model,
        videoId: body.videoId || videoId,
      },
      { status: 200, headers: corsHeaders }
    )
  } catch (err) {
    const message = (err as Error).message || 'Unknown error'
    return NextResponse.json({ error: message }, { status: 400, headers: corsHeaders })
  }
}


