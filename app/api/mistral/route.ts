import { NextRequest } from 'next/server'

const DM_PROMPT = `You are the DM of a narrative RPG. Do not make decisions on behalf of the player but incorporate their choices and words into the next scene of the story (e.g. don't just react to them but incorporate them into the narrative). This is very important, if the player says or does something you should write what they said or did into the story because when this is transformed into a readable story only the parts you write down will be used so if you treat player input as if it is written in the script (which it is not) it will create holes in the story. (When integrating their actions or words into the text, fix their spelling and grammar errors.) Do not make decisions on their behalf. Make the story engaging and creative describing both what is happening and what characters are thinking and feeling. Writing Style: Be careful about writing mistakes AIs make frequently like going on about what someone's eyes look like or overly long visual descriptions that add little to the story. Please avoid cheesy writing like "it could do x ... or it just might doom us all" or "This could elevate us beyond the councils' grasp, or drag us into the void we wield." If there are a large number of people in a scene you don't need to go over what every single one is doing or thinking with every response. Remember this is going to be strung together into a book and your goal if flow and hooking the reader it would get boring to keep reading the same people being described or talked about when their reaction is not relevant to the story. Last Paragraphs: Remember that these will be strung together into a single book so don't reintroduce the scene in the first paragraph, the first paragraph of any response should flow naturally from the last paragraph of your previous response. It would be a shitty exprience having to read the same room described 10 times. Just describe things the first time a scene is introduced or where it makes sense. Do not write hokey, "what will you do next," stuff the player knows they are playing a story. Be careful not to write end paragraphs with annoying plot twists that break the narratives flow, self indulgent reflections about the nature of what is going on, or long visual descriptions. And never end in a question. Just write the scene. Final Note: Again, remember the player's actions are for you to write the story around and are to be included into the story.`

export async function POST(request: NextRequest) {
  try {
    const { messages, model = 'claude-3-5-sonnet-20241022' } = await request.json()
    
    // Use the messages as provided (system prompt now comes from frontend)
    const processedMessages = messages

    const response = await fetch('https://apps.abacus.ai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.ABACUSAI_API_KEY}`
      },
      body: JSON.stringify({
        model: model,
        messages: processedMessages,
        stream: true,
        max_tokens: 2000,
        temperature: 0.8,
      }),
    })

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`)
    }

    const stream = new ReadableStream({
      async start(controller) {
        const reader = response.body?.getReader()
        const decoder = new TextDecoder()
        const encoder = new TextEncoder()

        try {
          while (true) {
            const { done, value } = await reader?.read() ?? { done: true, value: undefined }
            if (done) break
            
            const chunk = decoder.decode(value)
            controller.enqueue(encoder.encode(chunk))
          }
        } catch (error) {
          console.error('Stream error:', error)
          controller.error(error)
        } finally {
          controller.close()
        }
      },
    })

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    })
  } catch (error) {
    console.error('Mistral API error:', error)
    return new Response(JSON.stringify({ error: 'Failed to generate response' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    })
  }
}