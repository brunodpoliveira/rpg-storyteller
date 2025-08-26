'use client'

import { useState, useEffect, useRef } from 'react'
import { Send, BookOpen, Trash2, Plus, Settings, Scroll, Edit3, RotateCcw, Save, X, Sliders } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { ConversationWithMessages, DatabaseStorage } from '@/lib/db-storage'
import { ModelType } from '@/lib/types'
import { useSession, signOut } from 'next-auth/react'
import { motion, AnimatePresence } from 'framer-motion'
import { LogOut, User, Download, Code } from 'lucide-react'

const DEFAULT_GROK_PROMPT = `You are an AI assistant helping with RPG storytelling. Be creative, engaging, and respond to the user's actions and dialogue naturally.`

const DEFAULT_MISTRAL_PROMPT = `You are the DM of a narrative RPG. Do not make decisions on behalf of the player but incorporate their choices and words into the next scene of the story (e.g. don't just react to them but incorporate them into the narrative). This is very important, if the player says or does something you should write what they said or did into the story because when this is transformed into a readable story only the parts you write down will be used so if you treat player input as if it is written in the script (which it is not) it will create holes in the story. (When integrating their actions or words into the text, fix their spelling and grammar errors.) Do not make decisions on their behalf. Make the story engaging and creative describing both what is happening and what characters are thinking and feeling. Writing Style: Be careful about writing mistakes AIs make frequently like going on about what someone's eyes look like or overly long visual descriptions that add little to the story. Please avoid cheesy writing like "it could do x ... or it just might doom us all" or "This could elevate us beyond the councils' grasp, or drag us into the void we wield." If there are a large number of people in a scene you don't need to go over what every single one is doing or thinking with every response. Remember this is going to be strung together into a book and your goal if flow and hooking the reader it would get boring to keep reading the same people being described or talked about when their reaction is not relevant to the story. Last Paragraphs: Remember that these will be strung together into a single book so don't reintroduce the scene in the first paragraph, the first paragraph of any response should flow naturally from the last paragraph of your previous response. It would be a shitty exprience having to read the same room described 10 times. Just describe things the first time a scene is introduced or where it makes sense. Do not write hokey, "what will you do next," stuff the player knows they are playing a story. Be careful not to write end paragraphs with annoying plot twists that break the narratives flow, self indulgent reflections about the nature of what is going on, or long visual descriptions. And never end in a question. Just write the scene. Final Note: Again, remember the player's actions are for you to write the story around and are to be included into the story.`

const AVAILABLE_MODELS = [
  { 
    id: 'gpt-5', 
    name: 'GPT-5', 
    provider: 'OpenAI', 
    description: 'Most advanced GPT model with superior reasoning' 
  },
  { 
    id: 'gpt-4o', 
    name: 'GPT-4o', 
    provider: 'OpenAI', 
    description: 'Multimodal GPT-4 with enhanced capabilities' 
  },
  { 
    id: 'gpt-4o-mini', 
    name: 'GPT-4o Mini', 
    provider: 'OpenAI', 
    description: 'Faster, efficient version of GPT-4o' 
  },
  { 
    id: 'gpt-4.1-mini', 
    name: 'GPT-4.1 Mini', 
    provider: 'OpenAI', 
    description: 'Improved GPT-4 with better performance' 
  },
  { 
    id: 'claude-3-5-sonnet-20241022', 
    name: 'Claude 3.5 Sonnet', 
    provider: 'Anthropic', 
    description: 'Advanced Claude model, excellent for creative writing' 
  },
  { 
    id: 'claude-3-5-haiku-20241022', 
    name: 'Claude 3.5 Haiku', 
    provider: 'Anthropic', 
    description: 'Fast, efficient Claude model for quick responses' 
  }
]

export default function RPGChat() {
  const { data: session, status } = useSession()
  const [conversations, setConversations] = useState<ConversationWithMessages[]>([])
  const [currentConversationId, setCurrentConversationId] = useState<string | null>(null)
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [selectedModel, setSelectedModel] = useState<ModelType>('grok')
  const [streamingMessage, setStreamingMessage] = useState('')
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null)
  const [editingContent, setEditingContent] = useState('')
  const [customPrompts, setCustomPrompts] = useState({
    grok: DEFAULT_GROK_PROMPT,
    mistral: DEFAULT_MISTRAL_PROMPT
  })
  const [modelSelections, setModelSelections] = useState({
    grok: 'gpt-5',
    mistral: 'claude-3-5-sonnet-20241022'
  })
  const [isPromptEditorOpen, setIsPromptEditorOpen] = useState(false)
  const [editingPromptModel, setEditingPromptModel] = useState<ModelType>('grok')
  const [tempPromptContent, setTempPromptContent] = useState('')
  const [tempModelSelection, setTempModelSelection] = useState('')
  const [isExporting, setIsExporting] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const abortControllerRef = useRef<AbortController | null>(null)

  const currentConversation = conversations.find(c => c.id === currentConversationId)
  const displayMessages = currentConversation?.messages || []

  useEffect(() => {
    if (session?.user?.id) {
      loadConversations()
    }
    
    // Load custom prompts and model selections
    const savedPrompts = loadCustomPrompts()
    if (savedPrompts) {
      setCustomPrompts(savedPrompts)
    }
    
    const savedModels = loadModelSelections()
    if (savedModels) {
      setModelSelections(savedModels)
    }
  }, [session?.user?.id])

  const loadConversations = async () => {
    try {
      const response = await fetch('/api/conversations')
      if (response.ok) {
        const conversations = await response.json()
        setConversations(conversations)
        if (conversations.length > 0) {
          setCurrentConversationId(conversations[0].id)
          setSelectedModel(conversations[0].model)
        }
      }
    } catch (error) {
      console.error('Error loading conversations:', error)
    }
  }
  
  const saveCustomPrompts = (prompts: { grok: string, mistral: string }) => {
    try {
      if (typeof window !== 'undefined') {
        localStorage.setItem('rpg_storyteller_custom_prompts', JSON.stringify(prompts))
      }
    } catch (error) {
      console.error('Error saving custom prompts:', error)
    }
  }
  
  const loadCustomPrompts = (): { grok: string, mistral: string } | null => {
    try {
      if (typeof window === 'undefined') return null
      const stored = localStorage.getItem('rpg_storyteller_custom_prompts')
      return stored ? JSON.parse(stored) : null
    } catch (error) {
      console.error('Error loading custom prompts:', error)
      return null
    }
  }
  
  const saveModelSelections = (models: { grok: string, mistral: string }) => {
    try {
      if (typeof window !== 'undefined') {
        localStorage.setItem('rpg_storyteller_model_selections', JSON.stringify(models))
      }
    } catch (error) {
      console.error('Error saving model selections:', error)
    }
  }
  
  const loadModelSelections = (): { grok: string, mistral: string } | null => {
    try {
      if (typeof window === 'undefined') return null
      const stored = localStorage.getItem('rpg_storyteller_model_selections')
      return stored ? JSON.parse(stored) : null
    } catch (error) {
      console.error('Error loading model selections:', error)
      return null
    }
  }

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [displayMessages, streamingMessage])

  const createNewConversation = async () => {
    try {
      const response = await fetch('/api/conversations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: selectedModel,
          title: `RPG Adventure - ${new Date().toLocaleDateString()}`
        })
      })

      if (response.ok) {
        const newConversation = await response.json()
        const updatedConversations = [newConversation, ...conversations]
        setConversations(updatedConversations)
        setCurrentConversationId(newConversation.id)
      }
    } catch (error) {
      console.error('Error creating conversation:', error)
    }
  }

  const deleteConversation = async (conversationId: string) => {
    try {
      const response = await fetch(`/api/conversations/${conversationId}`, {
        method: 'DELETE'
      })

      if (response.ok) {
        const updated = conversations.filter(c => c.id !== conversationId)
        setConversations(updated)
        
        if (conversationId === currentConversationId) {
          if (updated.length > 0) {
            setCurrentConversationId(updated[0].id)
            setSelectedModel(updated[0].model as ModelType)
          } else {
            setCurrentConversationId(null)
          }
        }
      }
    } catch (error) {
      console.error('Error deleting conversation:', error)
    }
  }

  const switchModel = async (model: ModelType) => {
    setSelectedModel(model)
    if (currentConversationId) {
      try {
        const response = await fetch(`/api/conversations/${currentConversationId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ model })
        })

        if (response.ok) {
          const updated = conversations.map(c =>
            c.id === currentConversationId ? { ...c, model } : c
          )
          setConversations(updated)
        }
      } catch (error) {
        console.error('Error updating conversation:', error)
      }
    }
  }

  const startEditingMessage = (messageId: string, content: string) => {
    setEditingMessageId(messageId)
    setEditingContent(content)
  }

  const saveEditedMessage = async () => {
    if (!editingMessageId || !currentConversationId) return
    
    try {
      const response = await fetch(`/api/messages/${editingMessageId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ content: editingContent })
      })

      if (response.ok) {
        // Update local state
        const updatedConversations = conversations.map(conv => {
          if (conv.id === currentConversationId) {
            const updatedMessages = conv.messages.map(msg => 
              msg.id === editingMessageId ? { ...msg, content: editingContent } : msg
            )
            return { ...conv, messages: updatedMessages }
          }
          return conv
        })
        
        setConversations(updatedConversations)
        setEditingMessageId(null)
        setEditingContent('')
      }
    } catch (error) {
      console.error('Error updating message:', error)
    }
  }

  const cancelEditing = () => {
    setEditingMessageId(null)
    setEditingContent('')
  }

  const deleteMessage = async (messageId: string) => {
    if (!currentConversationId) return
    
    try {
      const response = await fetch(`/api/messages/${messageId}`, {
        method: 'DELETE'
      })

      if (response.ok) {
        const updatedConversations = conversations.map(conv => {
          if (conv.id === currentConversationId) {
            const updatedMessages = conv.messages.filter(msg => msg.id !== messageId)
            return { ...conv, messages: updatedMessages }
          }
          return conv
        })
        
        setConversations(updatedConversations)
      }
    } catch (error) {
      console.error('Error deleting message:', error)
    }
  }

  const rerollLastResponse = async () => {
    if (!currentConversationId || isLoading) return
    
    const conversation = conversations.find(c => c.id === currentConversationId)
    if (!conversation || conversation.messages.length < 2) return
    
    // Find the last user message and AI response
    const messages = conversation.messages
    const lastAIIndex = messages.length - 1
    const lastUserIndex = messages.length - 2
    
    if (messages[lastAIIndex].role !== 'assistant' || messages[lastUserIndex].role !== 'user') return
    
    // Remove the last AI response from database
    try {
      await deleteMessage(messages[lastAIIndex].id)
    } catch (error) {
      console.error('Error deleting last AI message:', error)
      return
    }
    
    // Get updated conversation after deleting the message
    const updatedConversation = conversations.find(c => c.id === currentConversationId)
    if (!updatedConversation) return
    
    // Regenerate response using the conversation history without the last AI message
    const messagesToSend = updatedConversation.messages.slice(0, -1).map(m => ({
      role: m.role,
      content: m.content
    }))
    
    // Add custom system prompt based on selected model
    const systemPrompt = customPrompts[selectedModel]
    const messagesWithSystem = [
      { role: 'system' as const, content: systemPrompt },
      ...messagesToSend
    ]
    
    setIsLoading(true)
    setStreamingMessage('')
    
    // Create abort controller for this request
    abortControllerRef.current = new AbortController()

    try {
      const apiEndpoint = selectedModel === 'grok' ? '/api/grok' : '/api/mistral'
      const selectedModelId = modelSelections[selectedModel]
      
      const response = await fetch(apiEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          messages: messagesWithSystem,
          model: selectedModelId 
        }),
        signal: abortControllerRef.current.signal
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const reader = response.body?.getReader()
      const decoder = new TextDecoder()
      let fullResponse = ''

      if (reader) {
        while (true) {
          const { done, value } = await reader.read()
          if (done) break

          const chunk = decoder.decode(value, { stream: true })
          const lines = chunk.split('\n')

          for (const line of lines) {
            if (line.startsWith('data: ') && line !== 'data: [DONE]') {
              try {
                const data = JSON.parse(line.slice(6))
                const content = data.choices?.[0]?.delta?.content || ''
                if (content) {
                  fullResponse += content
                  setStreamingMessage(fullResponse)
                }
              } catch (e) {
                // Skip invalid JSON
              }
            }
          }
        }
      }

      // Add AI response to conversation
      if (fullResponse) {
        try {
          const response = await fetch('/api/messages', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              conversationId: currentConversationId,
              role: 'assistant',
              content: fullResponse
            })
          })

          if (response.ok) {
            await loadConversations()
          }
        } catch (error) {
          console.error('Error saving rerolled response:', error)
        }
      }

    } catch (error: any) {
      if (error.name !== 'AbortError') {
        console.error('Error rerolling response:', error)
        try {
          const response = await fetch('/api/messages', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              conversationId: currentConversationId,
              role: 'assistant',
              content: 'Sorry, there was an error processing your request. Please try again.'
            })
          })

          if (response.ok) {
            await loadConversations()
          }
        } catch (dbError) {
          console.error('Error saving error message:', dbError)
        }
      }
    } finally {
      setIsLoading(false)
      setStreamingMessage('')
      abortControllerRef.current = null
    }
  }

  const openPromptEditor = (model: ModelType) => {
    setEditingPromptModel(model)
    setTempPromptContent(customPrompts[model])
    setTempModelSelection(modelSelections[model])
    setIsPromptEditorOpen(true)
  }
  
  const saveCustomPrompt = () => {
    const updatedPrompts = {
      ...customPrompts,
      [editingPromptModel]: tempPromptContent
    }
    const updatedModels = {
      ...modelSelections,
      [editingPromptModel]: tempModelSelection
    }
    setCustomPrompts(updatedPrompts)
    setModelSelections(updatedModels)
    saveCustomPrompts(updatedPrompts)
    saveModelSelections(updatedModels)
    setIsPromptEditorOpen(false)
    setTempPromptContent('')
    setTempModelSelection('')
  }
  
  const cancelPromptEdit = () => {
    setIsPromptEditorOpen(false)
    setTempPromptContent('')
    setTempModelSelection('')
  }
  
  const resetToDefault = () => {
    const defaultPrompt = editingPromptModel === 'grok' ? DEFAULT_GROK_PROMPT : DEFAULT_MISTRAL_PROMPT
    const defaultModel = editingPromptModel === 'grok' ? 'gpt-5' : 'claude-3-5-sonnet-20241022'
    setTempPromptContent(defaultPrompt)
    setTempModelSelection(defaultModel)
  }

  const exportProject = async () => {
    if (isExporting) return
    
    setIsExporting(true)
    try {
      const response = await fetch('/api/export')
      
      if (!response.ok) {
        throw new Error('Failed to export project')
      }
      
      // Get the blob from the response
      const blob = await response.blob()
      
      // Create a download link
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'rpg-storyteller-project.zip'
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      window.URL.revokeObjectURL(url)
      
    } catch (error) {
      console.error('Export failed:', error)
      alert('Failed to export project. Please try again.')
    } finally {
      setIsExporting(false)
    }
  }

  const sendMessage = async () => {
    if (!input.trim() || isLoading) return
    if (!currentConversationId) await createNewConversation()

    // Add user message to conversation
    try {
      const response = await fetch('/api/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          conversationId: currentConversationId,
          role: 'user',
          content: input.trim()
        })
      })

      if (!response.ok) {
        throw new Error('Failed to add user message')
      }

      // Update local state
      await loadConversations()
      
      const conversation = conversations.find(c => c.id === currentConversationId)
      const messages = conversation?.messages.map(m => ({
        role: m.role,
        content: m.content
      })) || []
    
    // Add custom system prompt based on selected model
    const systemPrompt = customPrompts[selectedModel]
    const messagesWithSystem = [
      { role: 'system' as const, content: systemPrompt },
      ...messages
    ]

    setInput('')
    setIsLoading(true)
    setStreamingMessage('')

    // Create abort controller for this request
    abortControllerRef.current = new AbortController()

    try {
      const apiEndpoint = selectedModel === 'grok' ? '/api/grok' : '/api/mistral'
      const selectedModelId = modelSelections[selectedModel]
      
      const response = await fetch(apiEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          messages: messagesWithSystem,
          model: selectedModelId 
        }),
        signal: abortControllerRef.current.signal
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const reader = response.body?.getReader()
      const decoder = new TextDecoder()
      let fullResponse = ''

      if (reader) {
        while (true) {
          const { done, value } = await reader.read()
          if (done) break

          const chunk = decoder.decode(value, { stream: true })
          const lines = chunk.split('\n')

          for (const line of lines) {
            if (line.startsWith('data: ') && line !== 'data: [DONE]') {
              try {
                const data = JSON.parse(line.slice(6))
                const content = data.choices?.[0]?.delta?.content || ''
                if (content) {
                  fullResponse += content
                  setStreamingMessage(fullResponse)
                }
              } catch (e) {
                // Skip invalid JSON
              }
            }
          }
        }
      }

      // Add AI response to conversation
      if (fullResponse) {
        try {
          const response = await fetch('/api/messages', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              conversationId: currentConversationId,
              role: 'assistant',
              content: fullResponse
            })
          })

          if (response.ok) {
            await loadConversations()
          }
        } catch (error) {
          console.error('Error saving AI response:', error)
        }
      }

    } catch (error: any) {
      if (error.name !== 'AbortError') {
        console.error('Error sending message:', error)
        try {
          const response = await fetch('/api/messages', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              conversationId: currentConversationId,
              role: 'assistant',
              content: 'Sorry, there was an error processing your request. Please try again.'
            })
          })

          if (response.ok) {
            await loadConversations()
          }
        } catch (dbError) {
          console.error('Error saving error message:', dbError)
        }
      }
    } finally {
      setIsLoading(false)
      setStreamingMessage('')
      abortControllerRef.current = null
    }
  } catch (error) {
    console.error('Error in sendMessage:', error)
    setIsLoading(false)
  }
}

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  // Loading state while checking authentication
  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center">
        <div className="text-white">Loading...</div>
      </div>
    )
  }

  // Redirect to login if not authenticated
  if (!session) {
    if (typeof window !== 'undefined') {
      window.location.href = '/login'
    }
    return null
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 text-white">
      <div className="container mx-auto max-w-6xl h-screen flex flex-col p-4">
        
        {/* Header */}
        <motion.div 
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between mb-6"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-r from-amber-400 to-orange-500 rounded-lg flex items-center justify-center">
              <Scroll className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold bg-gradient-to-r from-amber-400 to-orange-500 bg-clip-text text-transparent">
                RPG Storyteller
              </h1>
              <p className="text-sm text-slate-400">Interactive AI-powered adventures</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Select value={selectedModel} onValueChange={(value: ModelType) => switchModel(value)}>
              <SelectTrigger className="w-40 bg-slate-800 border-slate-700">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-slate-800 border-slate-700">
                <SelectItem value="grok">Grok 4</SelectItem>
                <SelectItem value="mistral">Mistral Large</SelectItem>
              </SelectContent>
            </Select>
            
            <Dialog open={isPromptEditorOpen} onOpenChange={setIsPromptEditorOpen}>
              <DialogTrigger asChild>
                <Button
                  onClick={() => openPromptEditor(selectedModel)}
                  size="sm"
                  variant="outline"
                  className="bg-slate-800 border-slate-700 hover:bg-slate-700"
                >
                  <Sliders className="w-4 h-4 mr-1" />
                  Edit Prompt
                </Button>
              </DialogTrigger>
              <DialogContent className="bg-slate-800 border-slate-700 text-white max-w-4xl max-h-[80vh] overflow-hidden">
                <DialogHeader>
                  <DialogTitle className="text-xl">
                    Edit {editingPromptModel === 'grok' ? 'Grok 4' : 'Mistral Large'} System Prompt
                  </DialogTitle>
                </DialogHeader>
                <div className="space-y-4 flex-1 overflow-hidden flex flex-col">
                  <div className="text-sm text-slate-400">
                    Customize how the AI behaves in this mode. The system prompt defines the AI's personality, role, and instructions.
                  </div>
                  
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-slate-300">AI Model</label>
                    <Select value={tempModelSelection} onValueChange={setTempModelSelection}>
                      <SelectTrigger className="bg-slate-900 border-slate-600 text-white">
                        <SelectValue placeholder="Select an AI model..." />
                      </SelectTrigger>
                      <SelectContent className="bg-slate-800 border-slate-700">
                        {AVAILABLE_MODELS.map((model) => (
                          <SelectItem key={model.id} value={model.id}>
                            <div className="flex flex-col">
                              <div className="flex items-center gap-2">
                                <span className="font-medium">{model.name}</span>
                                <span className="text-xs text-slate-400">({model.provider})</span>
                              </div>
                              <span className="text-xs text-slate-500">{model.description}</span>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div className="flex-1 min-h-0">
                    <label className="text-sm font-medium text-slate-300 block mb-2">System Prompt</label>
                    <Textarea
                      value={tempPromptContent}
                      onChange={(e) => setTempPromptContent(e.target.value)}
                      className="bg-slate-900 border-slate-600 text-white resize-none h-full min-h-[300px]"
                      placeholder="Enter your custom system prompt..."
                    />
                  </div>
                  <div className="flex gap-2 justify-between">
                    <Button
                      onClick={resetToDefault}
                      size="sm"
                      variant="outline"
                      className="border-slate-600 hover:bg-slate-700"
                    >
                      Reset to Default
                    </Button>
                    <div className="flex gap-2">
                      <Button
                        onClick={cancelPromptEdit}
                        size="sm"
                        variant="outline"
                        className="border-slate-600 hover:bg-slate-700"
                      >
                        Cancel
                      </Button>
                      <Button
                        onClick={saveCustomPrompt}
                        size="sm"
                        className="bg-green-600 hover:bg-green-700 text-white"
                      >
                        Save Prompt
                      </Button>
                    </div>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
            
            <Button
              onClick={createNewConversation}
              size="sm"
              className="bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700"
            >
              <Plus className="w-4 h-4 mr-1" />
              New Adventure
            </Button>
            
            <div className="flex items-center gap-3 ml-4 pl-4 border-l border-slate-600">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-gradient-to-r from-purple-500 to-pink-500 rounded-full flex items-center justify-center">
                  <User className="w-4 h-4 text-white" />
                </div>
                <div className="hidden sm:block">
                  <p className="text-sm font-medium text-white">{session?.user?.name}</p>
                  <p className="text-xs text-slate-400">{session?.user?.email}</p>
                </div>
              </div>
              <Button
                onClick={() => signOut()}
                size="sm"
                variant="ghost"
                className="text-slate-400 hover:text-red-400 hover:bg-red-500/20"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline ml-1">Logout</span>
              </Button>
            </div>
          </div>
        </motion.div>

        <div className="flex gap-6 flex-1 min-h-0">
          {/* Sidebar */}
          <motion.div 
            initial={{ x: -20, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            className="w-80 hidden lg:block"
          >
            <Card className="bg-slate-800/50 border-slate-700 h-full">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <BookOpen className="w-5 h-5" />
                  Adventures
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 overflow-y-auto max-h-[calc(100vh-200px)]">
                <AnimatePresence>
                  {conversations.map((conv) => (
                    <motion.div
                      key={conv.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className={`p-3 rounded-lg cursor-pointer transition-all group hover:bg-slate-700/50 ${
                        conv.id === currentConversationId ? 'bg-slate-700/70 ring-1 ring-amber-500/30' : 'bg-slate-800/30'
                      }`}
                      onClick={() => {
                        setCurrentConversationId(conv.id)
                        setSelectedModel(conv.model as ModelType)
                      }}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <p className="font-medium truncate">{conv.title}</p>
                          <p className="text-xs text-slate-400 mt-1">
                            {new Date(conv.lastUpdated).toLocaleDateString()}
                          </p>
                          <Badge 
                            variant="secondary" 
                            className={`mt-1 text-xs ${
                              conv.model === 'grok' 
                                ? 'bg-blue-500/20 text-blue-400' 
                                : 'bg-purple-500/20 text-purple-400'
                            }`}
                          >
                            {conv.model === 'grok' ? 'Grok 4' : 'Mistral Large'}
                          </Badge>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation()
                            deleteConversation(conv.id)
                          }}
                          className="opacity-0 group-hover:opacity-100 transition-opacity w-8 h-8 p-0 hover:bg-red-500/20 hover:text-red-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
                
                {conversations.length === 0 && (
                  <div className="text-center py-8 text-slate-400">
                    <Scroll className="w-12 h-12 mx-auto mb-3 opacity-50" />
                    <p>No adventures yet</p>
                    <p className="text-sm">Start a new RPG story!</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>

          {/* Main Chat Area */}
          <div className="flex-1 flex flex-col min-w-0">
            <Card className="flex-1 bg-slate-800/30 border-slate-700 backdrop-blur-sm">
              <CardContent className="h-full flex flex-col p-0">
                
                {/* Messages */}
                <div className="flex-1 overflow-y-auto p-6 space-y-4">
                  <AnimatePresence>
                    {displayMessages.map((message, index) => (
                      <motion.div
                        key={message.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.1 }}
                        className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                      >
                        <div className={`max-w-[85%] ${message.role === 'user' ? 'ml-4' : 'mr-4'}`}>
                          <div
                            className={`p-4 rounded-lg ${
                              message.role === 'user'
                                ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white'
                                : 'bg-slate-700/50 text-slate-100 border border-slate-600/30'
                            }`}
                          >
                            {message.role === 'assistant' && (
                              <div className="flex items-center gap-2 mb-2 text-xs text-slate-400">
                                <div className="w-2 h-2 bg-gradient-to-r from-purple-400 to-pink-400 rounded-full"></div>
                                Dungeon Master
                              </div>
                            )}
                            
                            {editingMessageId === message.id ? (
                              <div className="space-y-3">
                                <Textarea
                                  value={editingContent}
                                  onChange={(e) => setEditingContent(e.target.value)}
                                  className="bg-slate-800 border-slate-600 text-white resize-none min-h-[100px]"
                                  placeholder="Edit message..."
                                />
                                <div className="flex gap-2 justify-end">
                                  <Button
                                    onClick={saveEditedMessage}
                                    size="sm"
                                    className="bg-green-600 hover:bg-green-700 text-white"
                                  >
                                    <Save className="w-3 h-3 mr-1" />
                                    Save
                                  </Button>
                                  <Button
                                    onClick={cancelEditing}
                                    size="sm"
                                    variant="outline"
                                    className="border-slate-600 hover:bg-slate-700"
                                  >
                                    <X className="w-3 h-3 mr-1" />
                                    Cancel
                                  </Button>
                                </div>
                              </div>
                            ) : (
                              <div className="whitespace-pre-wrap leading-relaxed">
                                {message.content}
                              </div>
                            )}
                          </div>
                          
                          {/* Action buttons for AI messages */}
                          {message.role === 'assistant' && editingMessageId !== message.id && (
                            <div className="flex gap-1 mt-2 justify-end">
                              <Button
                                onClick={() => startEditingMessage(message.id, message.content)}
                                size="sm"
                                variant="ghost"
                                className="h-7 px-2 text-xs text-slate-400 hover:text-white hover:bg-slate-700/50"
                              >
                                <Edit3 className="w-3 h-3 mr-1" />
                                Edit
                              </Button>
                              <Button
                                onClick={() => deleteMessage(message.id)}
                                size="sm"
                                variant="ghost"
                                className="h-7 px-2 text-xs text-slate-400 hover:text-red-400 hover:bg-red-500/20"
                              >
                                <Trash2 className="w-3 h-3 mr-1" />
                                Delete
                              </Button>
                              {/* Show reroll button only for the last AI message */}
                              {index === displayMessages.length - 1 && (
                                <Button
                                  onClick={rerollLastResponse}
                                  disabled={isLoading}
                                  size="sm"
                                  variant="ghost"
                                  className="h-7 px-2 text-xs text-slate-400 hover:text-blue-400 hover:bg-blue-500/20 disabled:opacity-50"
                                >
                                  <RotateCcw className="w-3 h-3 mr-1" />
                                  Reroll
                                </Button>
                              )}
                            </div>
                          )}
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>

                  {/* Streaming message */}
                  {isLoading && streamingMessage && (
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex justify-start"
                    >
                      <div className="max-w-[85%] p-4 rounded-lg bg-slate-700/50 text-slate-100 mr-4 border border-slate-600/30">
                        <div className="flex items-center gap-2 mb-2 text-xs text-slate-400">
                          <div className="w-2 h-2 bg-gradient-to-r from-purple-400 to-pink-400 rounded-full animate-pulse"></div>
                          Dungeon Master
                        </div>
                        <div className="whitespace-pre-wrap leading-relaxed">
                          {streamingMessage}
                          <span className="inline-block w-2 h-5 bg-slate-400 animate-pulse ml-1"></span>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {/* Loading indicator */}
                  {isLoading && !streamingMessage && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="flex justify-start"
                    >
                      <div className="bg-slate-700/50 p-4 rounded-lg mr-4 border border-slate-600/30">
                        <div className="flex items-center gap-2 text-slate-400">
                          <div className="w-2 h-2 bg-purple-400 rounded-full animate-pulse"></div>
                          <div className="w-2 h-2 bg-purple-400 rounded-full animate-pulse" style={{ animationDelay: '0.2s' }}></div>
                          <div className="w-2 h-2 bg-purple-400 rounded-full animate-pulse" style={{ animationDelay: '0.4s' }}></div>
                          <span className="ml-2 text-sm">Dungeon Master is thinking...</span>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {displayMessages.length === 0 && !isLoading && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="text-center py-12"
                    >
                      <div className="w-20 h-20 bg-gradient-to-r from-amber-400 to-orange-500 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Scroll className="w-10 h-10 text-white" />
                      </div>
                      <h3 className="text-xl font-semibold mb-2 text-slate-200">Begin Your Adventure</h3>
                      <p className="text-slate-400 max-w-md mx-auto">
                        Welcome, brave adventurer! Describe your character, setting, or the type of story you'd like to experience.
                        The AI Dungeon Master will guide you through an epic tale.
                      </p>
                      <div className="mt-4">
                        <Badge 
                          className={`${
                            selectedModel === 'grok' 
                              ? 'bg-blue-500/20 text-blue-400 border-blue-500/30' 
                              : 'bg-purple-500/20 text-purple-400 border-purple-500/30'
                          }`}
                        >
                          Using {selectedModel === 'grok' ? 'Grok 4' : 'Mistral Large DM'}
                        </Badge>
                      </div>
                    </motion.div>
                  )}
                  
                  <div ref={messagesEndRef} />
                </div>

                {/* Input Area */}
                <div className="border-t border-slate-700 p-6 bg-slate-800/20">
                  <div className="flex gap-3">
                    <div className="flex-1">
                      <Textarea
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyPress={handleKeyPress}
                        placeholder={
                          displayMessages.length === 0 
                            ? "Describe your character and the adventure you seek..." 
                            : "What do you do next?"
                        }
                        className="bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-400 resize-none min-h-[60px] focus:border-amber-500/50 focus:ring-amber-500/20"
                        disabled={isLoading}
                      />
                    </div>
                    <Button
                      onClick={sendMessage}
                      disabled={!input.trim() || isLoading}
                      size="lg"
                      className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 disabled:opacity-50 disabled:cursor-not-allowed px-6"
                    >
                      <Send className="w-5 h-5" />
                    </Button>
                  </div>
                  
                  <div className="flex items-center justify-between mt-3 text-xs text-slate-400">
                    <div className="flex items-center gap-4">
                      <span>Press Enter to send, Shift+Enter for new line</span>
                    </div>
                    <Badge 
                      variant="outline" 
                      className={`${
                        selectedModel === 'grok' 
                          ? 'border-blue-500/30 text-blue-400' 
                          : 'border-purple-500/30 text-purple-400'
                      }`}
                    >
                      {selectedModel === 'grok' ? 'Grok 4' : 'Mistral Large'}
                    </Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
        
        {/* Code Access Buttons - Fixed Bottom Left */}
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="fixed bottom-4 left-4 z-50 flex gap-2"
        >
          <Button
            onClick={exportProject}
            disabled={isExporting}
            size="sm"
            className="bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 shadow-lg backdrop-blur-sm border border-green-500/20"
            title="Export complete project source code as ZIP"
          >
            <Download className={`w-4 h-4 mr-2 ${isExporting ? 'animate-spin' : ''}`} />
            {isExporting ? 'Exporting...' : 'Export ZIP'}
          </Button>
          
          <Button
            onClick={() => window.open('/code', '_blank')}
            size="sm"
            className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 shadow-lg backdrop-blur-sm border border-purple-500/20"
            title="View complete source code in browser"
          >
            <Code className="w-4 h-4 mr-2" />
            View Code
          </Button>
        </motion.div>
      </div>
    </div>
  )
}