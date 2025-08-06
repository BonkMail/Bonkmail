"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Loader2, Send, AlertCircle, CheckCircle, RefreshCw, Clock, AlertTriangle, Copy, ArrowLeft } from "lucide-react"
import { useToast } from "@/components/ui/use-toast"
import type { ConversationState } from "../lib/conversation-manager"
import type { Contact } from "../lib/contacts"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { MessageBubble } from "@/components/chat/MessageBubble"
import {Message} from "@/app/lib/messages";




interface ConversationViewProps {
  contact: Contact
  conversationState: ConversationState | null
  onSendMessage: (message: string, replyToMessageId?: string) => Promise<void>
  onMarkAsRead: () => void
  onRefresh: () => Promise<void>
  isSending: boolean
  walletAddress: string
  onAddContact?: (address: string, nickname?: string) => void
  onBack?: () => void // Add back navigation prop
  onScrollPositionChange?: (isViewingHistory: boolean) => void
}

export function ConversationView({
                                   contact,
                                   conversationState,
                                   onSendMessage,
                                   onMarkAsRead,
                                   onRefresh,
                                   isSending,
                                   walletAddress,
                                   onAddContact,
                                   onBack,
                                   onScrollPositionChange,
                                 }: ConversationViewProps) {
  const [messageText, setMessageText] = useState("")
  const [autoRefresh, setAutoRefresh] = useState(true)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const { toast } = useToast()
  const [showAddContactInput, setShowAddContactInput] = useState(false)
  const [nicknameInput, setNicknameInput] = useState("")
  const [replyToMessage, setReplyToMessage] = useState<Message | null>(null)
  const [replyToMessageId, setReplyToMessageId] = useState<string | null>(null)
  const messageInputRef = useRef<HTMLInputElement>(null)

  const messagesContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = messagesContainerRef.current;
    if (!el || !onScrollPositionChange) return;

    const handleScroll = () => {
      const atBottom = (el.scrollHeight - el.scrollTop - el.clientHeight < 30);
      onScrollPositionChange(!atBottom); // true если НЕ внизу (смотрит историю)
    };

    el.addEventListener("scroll", handleScroll);
    // вызовем сразу при маунте
    handleScroll();

    return () => el.removeEventListener("scroll", handleScroll);
  }, [onScrollPositionChange]);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" })
    }
  }, [conversationState?.messages])

  // Mark conversation as read when opened
  useEffect(() => {
    if (conversationState && conversationState.unreadCount > 0) {
      onMarkAsRead()
    }
  }, [contact.address])

  // Auto-refresh every 15 seconds if enabled
  useEffect(() => {
    if (!autoRefresh) return

    const interval = setInterval(() => {
      if (!conversationState?.isLoading) {
        onRefresh()
      }
    }, 15000)

    return () => clearInterval(interval)
  }, [autoRefresh, conversationState?.isLoading, onRefresh])
  const handleSendMessage = async () => {
    if (!messageText.trim()) return

    try {
      // Передаём replyToMessage?.id (или replyToMessageId, если ты его хранишь отдельно)
      await onSendMessage(messageText, replyToMessage?.id)
      setMessageText("")
      setReplyToMessage(null) // <--- правильно сбрасывать весь объект, если ты так его хранишь

      toast({
        title: "✅ Message Sent",
        description: "Your message has been stored on IPFS",
        variant: "default",
      })
    } catch (error) {
      toast({
        title: "❌ Send Failed",
        description: (error as any).message,
        variant: "destructive",
      })
    }
  }


  const formatTimestamp = (timestamp: number) => {
    const date = new Date(timestamp)
    const now = new Date()
    const diff = now.getTime() - date.getTime()

    if (diff < 60000) return "Just now"
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`
    return date.toLocaleString()
  }

  const handleReply = (message: Message) => {
    setReplyToMessage(message)
    // Фокусируем input после того, как покажем reply
    setTimeout(() => {
      messageInputRef.current?.focus()
    }, 0)
  }

  const getMessageStatusIcon = (message: any) => {
    if (message.from !== walletAddress) return null // Only show status for sent messages

    switch (message.status) {
      case "sending":
        return <Clock className="w-3 h-3 text-yellow-400 animate-pulse" />
      case "sent":
        return <CheckCircle className="w-3 h-3 text-green-400" />
      case "delivered":
        return <CheckCircle className="w-3 h-3 text-blue-400" />
      case "failed":
        return <AlertTriangle className="w-3 h-3 text-red-400" />
      default:
        return <CheckCircle className="w-3 h-3 text-gray-400" />
    }
  }

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      toast({
        title: "Copied!",
        description: "Address copied to clipboard.",
        variant: "default",
      })
    } catch (err) {
      toast({
        title: "Copy failed",
        description: "Failed to copy address to clipboard.",
        variant: "destructive",
      })
    }
  }

  return (
      <div className="flex flex-col h-full">
        {/* Chat Header */}
        <div className="glass-card border-b border-amber-400/20 p-4 lg:p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              {/* Back Button - Mobile Only */}
              {onBack && (
                  <Button
                      onClick={onBack}
                      variant="ghost"
                      size="sm"
                      className="lg:hidden btn-modern bg-amber-500/20 text-amber-300 hover:bg-amber-500/30"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </Button>
              )}

              <div className="relative">
                <div className="w-12 h-12 bg-gradient-to-br from-amber-500 to-amber-600 rounded-full flex items-center justify-center text-amber-100 font-semibold shadow-lg avatar-modern">
                  {(contact?.nickname || contact.address).slice(0, 2).toUpperCase()}
                </div>
                <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-green-400 rounded-full border-2 border-white"></div>
              </div>
              <div>
                <h3 className="text-lg lg:text-xl font-bold text-white">
                  {contact?.nickname || `${contact.address.slice(0, 8)}...`}
                </h3>
                <div className="flex items-center gap-2">
                <span className="text-sm text-gray-400 font-mono">
                  {contact.address}
                </span>
                  {!contact?.nickname && onAddContact && (
                      <Button
                          onClick={() => setShowAddContactInput(true)}
                          size="sm"
                          className="btn-modern bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 text-xs"
                      >
                        Add to Contacts
                      </Button>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                      variant="outline"
                      size="sm"
                      onClick={onRefresh}
                      className="btn-modern bg-amber-500/20 border-amber-400/30 text-amber-300 hover:bg-amber-500/30"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  <p>Refresh conversation</p>
                </TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                      variant="outline"
                      size="sm"
                      onClick={() => copyToClipboard(contact.address)}
                      className="btn-modern bg-gray-500/20 border-gray-400/30 text-gray-300 hover:bg-gray-500/30"
                  >
                    <Copy className="w-4 h-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  <p>Copy address</p>
                </TooltipContent>
              </Tooltip>
            </div>
          </div>
        </div>

        {/* Messages Area */}
        <div ref={messagesContainerRef} className="flex-1 overflow-y-auto p-4 lg:p-6 space-y-4">
          {conversationState?.isLoading ? (
              <div className="space-y-4">
                {[...Array(3)].map((_, i) => (
                    <div key={i} className={`flex ${i % 2 === 0 ? 'justify-end' : 'justify-start'}`}>
                      <div className="max-w-[70%] space-y-2">
                        <Skeleton className="h-12 w-full rounded-2xl" />
                      </div>
                    </div>
                ))}
              </div>
          ) : conversationState?.hasError ? (
              <Alert variant="destructive" className="glass-card border-red-500/20">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  Failed to load messages: {conversationState.errorMessage}
                </AlertDescription>
              </Alert>
          ) : conversationState?.messages && conversationState.messages.length > 0 ? (
              conversationState.messages.map((message) => (


                  <MessageBubble
                      key={message.id}
                      message={message}
                      walletAddress={walletAddress}
                     // onReply={() => setReplyToMessage(message)} // <-- вот это!
                      onReply={() => handleReply(message)} // <-- вот так!
                      messages={conversationState.messages}      // <-- и это!
                  />
              ))

          ) : (
              <div className="text-center text-gray-400 py-8">
                <div className="text-4xl mb-4">💬</div>
                <h3 className="text-lg font-semibold mb-2 text-white">No Messages Yet</h3>
                <p className="text-sm">Start the conversation by sending a message</p>
              </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Message Input */}
        <div className="glass-card border-t border-amber-400/20 p-4 lg:p-6">
          {replyToMessage && (
              <div className="mb-2 px-3 py-1 bg-amber-800/30 rounded flex items-center justify-between border-l-4 border-amber-400/60">
      <span className="truncate text-xs text-amber-200">
        Replying to: {replyToMessage.content.slice(0, 80)}
      </span>
                <Button size="xs" variant="ghost" className="ml-2" onClick={() => setReplyToMessage(null)}>
                  Cancel
                </Button>
              </div>
          )}
          <form onSubmit={(e) => { e.preventDefault(); handleSendMessage(); }} className="flex gap-3">
            <Input
                ref={messageInputRef}
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                placeholder="Type your message..."
                className="flex-1 input-modern"
                disabled={isSending}
            />
            <Button
                type="submit"
                disabled={!messageText.trim() || isSending}
                className="btn-modern bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white px-6"
            >
              {isSending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                  <Send className="w-4 h-4" />
              )}
            </Button>
          </form>
        </div>

        {/* Add Contact Dialog */}
        {showAddContactInput && onAddContact && (
            <Dialog open={showAddContactInput} onOpenChange={setShowAddContactInput}>
              <DialogContent className="glass-popover">
                <DialogHeader>
                  <DialogTitle className="text-white text-xl">Add to Contacts</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Nickname (optional)
                    </label>
                    <Input
                        value={nicknameInput}
                        onChange={(e) => setNicknameInput(e.target.value)}
                        placeholder="Enter a nickname..."
                        className="input-modern"
                    />
                  </div>
                  <div className="flex gap-3">
                    <Button
                        onClick={() => {
                          onAddContact(contact.address, nicknameInput.trim() || undefined)
                          setShowAddContactInput(false)
                          setNicknameInput("")
                        }}
                        className="flex-1 btn-modern bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800"
                    >
                      Add Contact
                    </Button>
                    <Button
                        onClick={() => {
                          setShowAddContactInput(false)
                          setNicknameInput("")
                        }}
                        variant="outline"
                        className="flex-1 btn-modern"
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
        )}
      </div>
  )
}
