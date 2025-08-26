export interface Message {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  timestamp: number
}

export interface Conversation {
  id: string
  title: string
  messages: Message[]
  model: 'grok' | 'mistral'
  lastUpdated: number
  createdAt: number
}

export type ModelType = 'grok' | 'mistral'

export interface ConversationState {
  conversations: Conversation[]
  currentConversationId: string | null
  isLoading: boolean
  error: string | null
}