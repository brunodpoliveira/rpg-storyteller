import { Conversation, Message } from './types'

const STORAGE_KEY = 'rpg_storyteller_conversations'

export class LocalStorage {
  static getConversations(): Conversation[] {
    try {
      if (typeof window === 'undefined') return []
      const stored = localStorage.getItem(STORAGE_KEY)
      return stored ? JSON.parse(stored) : []
    } catch (error) {
      console.error('Error loading conversations:', error)
      return []
    }
  }

  static saveConversations(conversations: Conversation[]): void {
    try {
      if (typeof window === 'undefined') return
      localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations))
    } catch (error) {
      console.error('Error saving conversations:', error)
    }
  }

  static createConversation(model: 'grok' | 'mistral', title?: string): Conversation {
    const now = Date.now()
    const id = `conv_${now}_${Math.random().toString(36).substr(2, 9)}`
    
    return {
      id,
      title: title || `RPG Adventure - ${new Date(now).toLocaleDateString()}`,
      messages: [],
      model,
      lastUpdated: now,
      createdAt: now
    }
  }

  static updateConversation(conversationId: string, updates: Partial<Conversation>): void {
    const conversations = this.getConversations()
    const index = conversations.findIndex(c => c.id === conversationId)
    
    if (index !== -1) {
      conversations[index] = {
        ...conversations[index],
        ...updates,
        lastUpdated: Date.now()
      }
      this.saveConversations(conversations)
    }
  }

  static addMessage(conversationId: string, message: Omit<Message, 'id' | 'timestamp'>): void {
    const conversations = this.getConversations()
    const conversation = conversations.find(c => c.id === conversationId)
    
    if (conversation) {
      const newMessage: Message = {
        ...message,
        id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        timestamp: Date.now()
      }
      
      conversation.messages.push(newMessage)
      conversation.lastUpdated = Date.now()
      this.saveConversations(conversations)
    }
  }

  static deleteConversation(conversationId: string): void {
    const conversations = this.getConversations()
    const filtered = conversations.filter(c => c.id !== conversationId)
    this.saveConversations(filtered)
  }

  static clearAllConversations(): void {
    if (typeof window !== 'undefined') {
      localStorage.removeItem(STORAGE_KEY)
    }
  }
}