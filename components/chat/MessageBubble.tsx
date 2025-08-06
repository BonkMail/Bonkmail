"use client"

import React from "react"
import {CheckCircle, Clock, Loader2, AlertTriangle} from "lucide-react"
import { Button } from "@/components/ui/button"

interface Message {
    id: string
    from: string
    to: string
    content: string
    timestamp: number
    status?: "sending" | "sent" | "delivered" | "failed"
    replyToMessageId?: string
}

export const MessageBubble = React.memo(function MessageBubble({
                                                                   message,
                                                                   walletAddress,
                                                                   onReply,
                                                                   messages
                                                               }: {

    message: Message
    walletAddress: string
    onReply?: () => void
    messages?: Message[]
}) {

    


    const isOwnMessage = message.from === walletAddress
    const messageStatus = message.status || "sent"

   

    const formatTimestamp = (timestamp: number) => {
        const date = new Date(timestamp)
        const now = new Date()
        const diff = now.getTime() - date.getTime()

        if (diff < 60000) return "Just now"
        if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`
        if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`
        return date.toLocaleString()
    }

    return (
        <div className={`flex ${isOwnMessage ? "justify-end" : "justify-start"}`}>
            <div className="max-w-[70%] lg:max-w-[60%] space-y-1">

                <div
                    className={`message-bubble ${isOwnMessage ? "message-sent" : "message-received"} max-w-xs lg:max-w-md px-4 py-2 rounded-lg`}>
                    {/* БЛОК ЦИТАТЫ — если есть reply */}
                    {message.replyToMessageId && messages && (
                        <div className="mb-1 px-3 py-1 bg-gray-900/60 rounded border-l-4 border-amber-400/40 text-xs text-gray-300">
                    <span className="italic">
                      {messages.find(m => m.id === message.replyToMessageId)?.content || "Original message deleted"}
                    </span>
                        </div>
                    )}
                    {/* Основной текст */}
                    <div className="break-words text-sm leading-relaxed whitespace-pre-wrap">
                        {message.content}
                    </div>
                </div>

                <div
                    className={`flex items-center gap-2 text-xs text-gray-400 ${
                        isOwnMessage ? "justify-end" : "justify-start"
                    }`}
                >
                    <span>{formatTimestamp(message.timestamp)}</span>
                    {isOwnMessage && (
                        <div className="flex items-center gap-1">
                            {messageStatus === "sending" && <Clock className="w-3 h-3 text-yellow-400"/>}
                            {messageStatus === "sent" && <CheckCircle className="w-3 h-3 text-green-400"/>}
                            {messageStatus === "failed" && <AlertTriangle className="w-3 h-3 text-red-400"/>}
                            {messageStatus === "sending" && <Loader2 className="w-3 h-3 animate-spin"/>}
                        </div>
                    )}
                    {/* Кнопка Reply */}
                    {onReply && (
                        <Button
                            size="xs"
                            variant="ghost"
                            className="ml-2 text-amber-400"
                            onClick={onReply}
                        >
                            Reply
                        </Button>
                    )}
                </div>
            </div>
        </div>
    )

})

