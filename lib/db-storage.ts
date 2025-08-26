import { PrismaClient } from '@prisma/client'
import { Conversation as PrismaConversation, Message as PrismaMessage } from '@prisma/client'

const prisma = new PrismaClient()

export type ConversationWithMessages = PrismaConversation & {
  messages: PrismaMessage[]
}

export class DatabaseStorage {
  static async getConversations(userId: string): Promise<ConversationWithMessages[]> {
    try {
      const conversations = await prisma.conversation.findMany({
        where: {
          userId: userId
        },
        include: {
          messages: {
            orderBy: {
              timestamp: 'asc'
            }
          }
        },
        orderBy: {
          lastUpdated: 'desc'
        }
      })
      
      return conversations
    } catch (error) {
      console.error('Error loading conversations:', error)
      return []
    }
  }

  static async createConversation(
    userId: string,
    model: 'grok' | 'mistral',
    title?: string
  ): Promise<ConversationWithMessages> {
    const now = new Date()
    
    const conversation = await prisma.conversation.create({
      data: {
        title: title || `RPG Adventure - ${now.toLocaleDateString()}`,
        model,
        userId,
      },
      include: {
        messages: true
      }
    })
    
    return conversation
  }

  static async updateConversation(
    conversationId: string,
    updates: Partial<Pick<PrismaConversation, 'title' | 'model'>>
  ): Promise<void> {
    try {
      await prisma.conversation.update({
        where: {
          id: conversationId
        },
        data: {
          ...updates,
          lastUpdated: new Date()
        }
      })
    } catch (error) {
      console.error('Error updating conversation:', error)
    }
  }

  static async addMessage(
    conversationId: string,
    message: {
      role: 'user' | 'assistant' | 'system'
      content: string
    }
  ): Promise<PrismaMessage | null> {
    try {
      const newMessage = await prisma.message.create({
        data: {
          conversationId,
          role: message.role,
          content: message.content
        }
      })
      
      // Update conversation's lastUpdated
      await prisma.conversation.update({
        where: {
          id: conversationId
        },
        data: {
          lastUpdated: new Date()
        }
      })
      
      return newMessage
    } catch (error) {
      console.error('Error adding message:', error)
      return null
    }
  }

  static async updateMessage(
    messageId: string,
    content: string
  ): Promise<void> {
    try {
      await prisma.message.update({
        where: {
          id: messageId
        },
        data: {
          content
        }
      })
    } catch (error) {
      console.error('Error updating message:', error)
    }
  }

  static async deleteMessage(messageId: string): Promise<void> {
    try {
      await prisma.message.delete({
        where: {
          id: messageId
        }
      })
    } catch (error) {
      console.error('Error deleting message:', error)
    }
  }

  static async deleteConversation(conversationId: string): Promise<void> {
    try {
      await prisma.conversation.delete({
        where: {
          id: conversationId
        }
      })
    } catch (error) {
      console.error('Error deleting conversation:', error)
    }
  }
}