"use client"

import { useState, useEffect, useMemo } from "react"
import { useWallet, useConnection } from "@solana/wallet-adapter-react"
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui"
import {
  Home,
  MessageCircle,
  SettingsIcon,
  Plus,
  Search,
  Users,
  Shield,
  AlertCircle,
  CheckCircle,
  Loader2,
  Copy,
  Check,
  Bell,
  BellOff,
  Wifi,
  WifiOff,
  RefreshCw,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { Skeleton } from "@/components/ui/skeleton"
import { useToast } from "@/components/ui/use-toast"

import { EncryptionService } from "../lib/encryption"
import { ContactService, type Contact } from "../lib/contacts"
import { SearchService } from "../lib/search"
import { SolanaService } from "../lib/solana"
import { GroupService, type Group } from "../lib/groups"
import { ConversationManager } from "../lib/conversation-manager"
import { IPFSMessagingService } from "../lib/ipfs-messaging"
import { MessageService } from "../lib/messages"
import { EnhancedLandingPage } from "./EnhancedLandingPage"
import { SettingsView } from "./SettingsView"
import { ConversationView } from "./ConversationView"

export function MainApp() {
  const { publicKey, signMessage, connected, connecting, disconnect } = useWallet()
  const { connection } = useConnection()
  const { toast } = useToast()

  const [currentView, setCurrentView] = useState("home")
  const [contacts, setContacts] = useState<Contact[]>([])
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null)
  const [selectedGroup, setSelectedGroup] = useState<Group | null>(null)
  const [searchQuery, setSearchQuery] = useState("")
  const [showAddContact, setShowAddContact] = useState(false)
  const [newContactAddress, setNewContactAddress] = useState("")
  const [newContactNickname, setNewContactNickname] = useState("")
  const [encryptionKeys, setEncryptionKeys] = useState<any>(null)
  const [groups, setGroups] = useState<Group[]>([])
  const [addressValidation, setAddressValidation] = useState<{
    isValid: boolean | null
    isValidating: boolean
    error?: string
    fromCache?: boolean
    networkIssue?: boolean
  }>({ isValid: null, isValidating: false })
  const [isSending, setIsSending] = useState(false)
  const [isLoadingData, setIsLoadingData] = useState(false)
  const [copiedAddress, setCopiedAddress] = useState<string | null>(null)
  const [walletOperationInProgress, setWalletOperationInProgress] = useState(false)
  const [notificationsEnabled, setNotificationsEnabled] = useState(false)
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true)
  const [conversationManager, setConversationManager] = useState<ConversationManager | null>(null)
  const [conversationStates, setConversationStates] = useState<Map<string, any>>(new Map())
  const [totalUnreadCount, setTotalUnreadCount] = useState(0)
  const [isAddingContact, setIsAddingContact] = useState(false)
  const [syncStatus, setSyncStatus] = useState<"active" | "inactive" | "error">("inactive")
  const [previousUnreadCount, setPreviousUnreadCount] = useState(0)

  // Initialize services
  const encryptionService = new EncryptionService()
  const contactService = new ContactService()
  const searchService = new SearchService()
  const solanaService = new SolanaService(connection)
  const groupService = new GroupService()
  const ipfsService = new IPFSMessagingService()
  const messageService = new MessageService()

  const [isViewingHistory, setIsViewingHistory] = useState(false);


  // Network status monitoring
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true)
      console.log("🌐 Network connection restored")
      toast({
        title: "🌐 Back Online",
        description: "Network connection restored",
        variant: "default",
      })
    }

    const handleOffline = () => {
      setIsOnline(false)
      console.log("📴 Network connection lost")
      toast({
        title: "📴 Offline",
        description: "Network connection lost",
        variant: "destructive",
      })
    }

    window.addEventListener("online", handleOnline)
    window.addEventListener("offline", handleOffline)

    return () => {
      window.removeEventListener("online", handleOnline)
      window.removeEventListener("offline", handleOffline)
    }
  }, [toast])

  // Initialize conversation manager when wallet connects
  useEffect(() => {
    if (publicKey && !conversationManager) {
      const manager = new ConversationManager(publicKey.toString())
      setConversationManager(manager)
      console.log("🔧 ConversationManager initialized")
      
      // Start automatic sync
      const credentials = ipfsService.getPinataCredentials()
      if (credentials) {
        try {
          manager.startSync(credentials)
          console.log("🔄 Started automatic sync")
          setSyncStatus("active")
        } catch (error) {
          console.error("Failed to start sync:", error)
          setSyncStatus("error")
        }
      } else {
        console.log("⚠️ No Pinata credentials - sync disabled")
        setSyncStatus("inactive")
      }
      
      // Wait for discovery to complete and update UI state
      setTimeout(async () => {
        try {
          await manager.refreshAllConversations()
          const allConversations = manager.getAllConversations()
          
          // Update the UI state with discovered conversations
          const newConversationStates = new Map<string, any>()
          allConversations.forEach((conv) => {
            newConversationStates.set(conv.contactAddress, conv)
          })
          setConversationStates(newConversationStates)
          
          console.log(`📱 Updated UI with ${allConversations.length} discovered conversations`)
        } catch (error) {
          console.error("Failed to load discovered conversations:", error)
        }
      }, 1000) // Give time for discovery to complete
    }

    // Cleanup on unmount
    return () => {
      if (conversationManager) {
        conversationManager.stopSync()
      }
    }
  }, [publicKey, conversationManager])



  //Periodic Refresh dynamic 3s or 30s

  useEffect(() => {
    if (!conversationManager) return

    const delay = isViewingHistory ? 30000 : 3000; // 30 сек если смотришь историю, иначе 3 сек

    const refreshInterval = setInterval(async () => {
      try {
        // ======= твоя старая логика внутри таймера =======
        const allConversations = conversationManager.getAllConversations()
        setConversationStates((prevStates) => {
          const newConversationStates = new Map<string, any>()
          allConversations.forEach((conv) => {
            const existingState = prevStates.get(conv.contactAddress)
            if (existingState) {
              const existingMessages = existingState.messages || []
              const convMessages = conv.messages || []
              const messageMap = new Map()
              existingMessages.forEach((msg: any) => messageMap.set(msg.id, msg))
              convMessages.forEach((msg: any) => messageMap.set(msg.id, msg))
              const mergedMessages = Array.from(messageMap.values()).sort((a: any, b: any) => a.timestamp - b.timestamp)
              newConversationStates.set(conv.contactAddress, {
                ...conv,
                messages: mergedMessages,
                unreadCount: Math.max(conv.unreadCount || 0, existingState.unreadCount || 0)
              })
            } else {
              newConversationStates.set(conv.contactAddress, conv)
            }
          })
          prevStates.forEach((state, address) => {
            if (!newConversationStates.has(address)) {
              newConversationStates.set(address, state)
            }
          })
          return newConversationStates
        })

        const total = conversationManager.getTotalUnreadCount()
        if (total > previousUnreadCount && previousUnreadCount > 0) {
          const newMessages = total - previousUnreadCount
          toast({
            title: `📬 ${newMessages} New Message${newMessages > 1 ? 's' : ''}`,
            description: `You have ${newMessages} new unread message${newMessages > 1 ? 's' : ''}`,
            variant: "default",
          })
        }
        setTotalUnreadCount(total)
        setPreviousUnreadCount(total)
        console.log(`🔄 Periodic refresh: ${allConversations.length} conversations, ${total} unread`)
      } catch (error) {
        console.error("Periodic refresh failed:", error)
      }
    }, delay) // <--- теперь delay зависит от isViewingHistory

    return () => clearInterval(refreshInterval)
  }, [conversationManager, previousUnreadCount, toast, isViewingHistory])








  // Subscribe to conversation updates when ConversationManager changes
  useEffect(() => {
    if (!conversationManager) return

    // Subscribe to all existing conversations
    const allConversations = conversationManager.getAllConversations()
    const unsubscribers: (() => void)[] = []

    allConversations.forEach((conv) => {
      const unsubscribe = conversationManager.subscribeToConversation(conv.contactAddress, (state) => {
        setConversationStates((prev) => {
          const newMap = new Map(prev)
          newMap.set(conv.contactAddress, state)
          return newMap
        })
        
        // Update unread count when conversation state changes
        const total = conversationManager.getTotalUnreadCount()
        setTotalUnreadCount(total)
      })
      unsubscribers.push(unsubscribe)
    })

    return () => {
      unsubscribers.forEach(unsubscribe => unsubscribe())
    }
  }, [conversationManager])

  // Subscribe to new conversations as they are discovered
  useEffect(() => {
    if (!conversationManager) return

    const checkForNewConversations = () => {
      const allConversations = conversationManager.getAllConversations()
      const currentAddresses = new Set(Array.from(conversationStates.keys()))
      
      allConversations.forEach((conv) => {
        if (!currentAddresses.has(conv.contactAddress)) {
          // New conversation discovered - subscribe to it
          const unsubscribe = conversationManager.subscribeToConversation(conv.contactAddress, (state) => {
            setConversationStates((prev) => {
              const newMap = new Map(prev)
              newMap.set(conv.contactAddress, state)
              return newMap
            })
            
            // Update unread count immediately
            const total = conversationManager.getTotalUnreadCount()
            setTotalUnreadCount(total)
            
            console.log(`🆕 New conversation discovered: ${conv.contactAddress.slice(0, 8)}... with ${state.unreadCount} unread`)
          })
          
          // Add to conversation states immediately
          setConversationStates((prev) => {
            const newMap = new Map(prev)
            newMap.set(conv.contactAddress, conv)
            return newMap
          })
          
          // Update unread count
          const total = conversationManager.getTotalUnreadCount()
          setTotalUnreadCount(total)
        }
      })
    }

    // Check for new conversations every 2 seconds
    const interval = setInterval(checkForNewConversations, 2000)
    
    return () => clearInterval(interval)
  }, [conversationManager, conversationStates])

  // Load data when wallet connects
  useEffect(() => {
    if (publicKey && connected) {
      loadInitialData()
    }
  }, [publicKey, connected])

  // Update unread counts periodically
  useEffect(() => {
    const updateUnreadCounts = () => {
      if (conversationManager) {
        const total = conversationManager.getTotalUnreadCount()
        
        // Show notification if unread count increased
        if (total > previousUnreadCount && previousUnreadCount > 0) {
          const newMessages = total - previousUnreadCount
          toast({
            title: `📬 ${newMessages} New Message${newMessages > 1 ? 's' : ''}`,
            description: `You have ${newMessages} new unread message${newMessages > 1 ? 's' : ''}`,
            variant: "default",
          })
        }
        
        setTotalUnreadCount(total)
        setPreviousUnreadCount(total)
        console.log(`📊 Total unread: ${total}`)
      }
    }

    updateUnreadCounts()
    const interval = setInterval(updateUnreadCounts, 5000)
    return () => clearInterval(interval)
  }, [conversationManager, previousUnreadCount, toast])

  const loadInitialData = async () => {
    if (!publicKey) return

    setIsLoadingData(true)
    try {
      await Promise.all([loadContacts(), loadGroups(), initializeEncryption()])
      console.log("✅ Initial data loaded")
    } catch (error) {
      console.error("❌ Failed to load initial data:", error)
      toast({
        title: "Error",
        description: "Failed to load initial data",
        variant: "destructive",
      })
    } finally {
      setIsLoadingData(false)
    }
  }

  const validateAddress = async () => {
    if (!newContactAddress.trim()) {
      setAddressValidation({ isValid: null, isValidating: false })
      return
    }

    setAddressValidation({ isValid: null, isValidating: true })

    try {
      const result = await solanaService.validateAddress(newContactAddress.trim())
      setAddressValidation({
        isValid: result.isValid,
        isValidating: false,
        fromCache: result.fromCache,
        networkIssue: result.networkIssue,
      })
    } catch (error) {
      console.error("Address validation error:", error)
      const validationError = error as any
      setAddressValidation({
        isValid: false,
        isValidating: false,
        error: validationError.message || "Invalid address",
        networkIssue: true,
      })
    }
  }

  const initializeEncryption = async () => {
    if (!publicKey || !signMessage) return

    try {
      const keys = await encryptionService.generateOrLoadKeys(publicKey.toString())
      setEncryptionKeys(keys)
      console.log("🔐 Encryption initialized")
    } catch (error) {
      console.error("Failed to initialize encryption:", error)
    }
  }

  const loadContacts = async () => {
    if (!publicKey) return
    const loadedContacts = await contactService.getContacts(publicKey.toString())
    setContacts(loadedContacts)
    console.log(`📇 Loaded ${loadedContacts.length} contacts`)
  }

  const loadGroups = async () => {
    if (!publicKey) return
    const loadedGroups = await groupService.getGroups(publicKey.toString())
    setGroups(loadedGroups)
    console.log(`👥 Loaded ${loadedGroups.length} groups`)
  }

  const addContact = async () => {
    if (!publicKey || !newContactAddress.trim()) return

    setIsAddingContact(true)
    try {
      const contact = {
        address: newContactAddress.trim(),
        nickname: newContactNickname.trim() || undefined,
        addedAt: Date.now(),
        verified: false,
      }

      await contactService.addContact(publicKey.toString(), contact)
      await loadContacts()

      setNewContactAddress("")
      setNewContactNickname("")
      setShowAddContact(false)
      setAddressValidation({ isValid: null, isValidating: false })

      toast({
        title: "✅ Contact Added",
        description: `${contact.address.slice(0, 8)}... has been added to your contacts`,
        variant: "default",
      })
    } catch (error) {
      console.error("Failed to add contact:", error)
      toast({
        title: "❌ Error",
        description: "Failed to add contact",
        variant: "destructive",
      })
    } finally {
      setIsAddingContact(false)
    }
  }

  const sendMessage = async (messageText: string,replyToMessageId?: string) => {
    if (!publicKey || !selectedContact || !encryptionKeys || isSending) return

    setIsSending(true)
    try {
      // Create message
      const message = {
        id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        from: publicKey.toString(),
        to: selectedContact.address,
        content: messageText,
        replyToMessageId: replyToMessageId || undefined,
        timestamp: Date.now(),
        messageType: "text" as const,
        isRead: true, // Mark as read since user sent it
        status: "sending" as const,

      }

      // Encrypt message
      const encryptedContent = await encryptionService.encryptMessage(
        messageText,
        selectedContact.address,
        encryptionKeys.privateKey
      )

      const fullMessage = {
        ...message,
        encryptedContent,
      }

      // Save to local storage
      await messageService.saveSentMessage(publicKey.toString(), fullMessage)

      // IMMEDIATELY update the UI state to show the sent message
      const currentState = conversationStates.get(selectedContact.address) || {
        contactAddress: selectedContact.address,
        messages: [],
        lastMessageTime: 0,
        unreadCount: 0,
        isLoading: false,
        hasError: false,
      }

      const updatedMessages = [...currentState.messages, fullMessage]
      const updatedState = {
        ...currentState,
        messages: updatedMessages,
        lastMessageTime: fullMessage.timestamp,
        unreadCount: currentState.unreadCount, // No change to unread count for sent messages
      }

      // Update conversation states immediately
      setConversationStates((prev) => {
        const newMap = new Map(prev)
        newMap.set(selectedContact.address, updatedState)
        return newMap
      })

      // Also add the message to ConversationManager so it persists
      if (conversationManager) {
        conversationManager.addMessageToConversation(selectedContact.address, fullMessage)
      }

      // Send to IPFS in the background
      try {
        await ipfsService.storeMessage(fullMessage)
        
        // Update message status to sent
        const sentMessage = { ...fullMessage, status: "sent" as const }
        setConversationStates((prev) => {
          const newMap = new Map(prev)
          const currentState = newMap.get(selectedContact.address)
          if (currentState) {
            const updatedMessages = currentState.messages.map((msg: any) => 
              msg.id === fullMessage.id ? sentMessage : msg
            )
            newMap.set(selectedContact.address, {
              ...currentState,
              messages: updatedMessages
            })
          }
          return newMap
        })
      } catch (ipfsError) {
        console.error("Failed to store on IPFS:", ipfsError)
        // Update message status to failed but keep it in UI
        const failedMessage = { ...fullMessage, status: "failed" as const }
        setConversationStates((prev) => {
          const newMap = new Map(prev)
          const currentState = newMap.get(selectedContact.address)
          if (currentState) {
            const updatedMessages = currentState.messages.map((msg: any) => 
              msg.id === fullMessage.id ? failedMessage : msg
            )
            newMap.set(selectedContact.address, {
              ...currentState,
              messages: updatedMessages
            })
          }
          return newMap
        })
      }

      toast({
        title: "✅ Message Sent",
        description: "Your message has been sent and stored on IPFS",
        variant: "default",
      })
    } catch (error) {
      console.error("Failed to send message:", error)
      toast({
        title: "❌ Send Failed",
        description: "Failed to send message",
        variant: "destructive",
      })
    } finally {
      setIsSending(false)
    }
  }

  const handleRefreshConversation = async () => {
    if (!conversationManager || !selectedContact) return

    try {
      await conversationManager.loadConversation(selectedContact.address)
      toast({
        title: "🔄 Refreshed",
        description: "Conversation refreshed",
        variant: "default",
      })
    } catch (error) {
      console.error("Failed to refresh conversation:", error)
      toast({
        title: "❌ Refresh Failed",
        description: "Failed to refresh conversation",
        variant: "destructive",
      })
    }
  }

  const handleMarkConversationAsRead = () => {
    if (!conversationManager || !selectedContact) return
    conversationManager.markConversationAsRead(selectedContact.address)
  }

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedAddress(text)
      toast({
        title: "📋 Copied",
        description: "Address copied to clipboard",
        variant: "default",
      })
      setTimeout(() => setCopiedAddress(null), 2000)
    } catch (error) {
      console.error("Failed to copy:", error)
    }
  }

  const toggleNotifications = async () => {
    try {
      if (!notificationsEnabled) {
        const permission = await Notification.requestPermission()
        if (permission === "granted") {
          setNotificationsEnabled(true)
          toast({
            title: "🔔 Notifications Enabled",
            description: "You'll now receive message notifications",
            variant: "default",
          })
        } else {
          toast({
            title: "❌ Permission Denied",
            description: "Please enable notifications in your browser settings",
            variant: "destructive",
          })
        }
      } else {
        setNotificationsEnabled(false)
        toast({
          title: "🔕 Notifications Disabled",
          description: "Message notifications are now disabled",
          variant: "default",
        })
      }
    } catch (error) {
      console.error("Failed to toggle notifications:", error)
    }
  }

  // Get unread count for a specific contact
  const getUnreadCountForContact = (contactAddress: string): number => {
    if (!conversationManager) return 0
    const state = conversationManager.getConversationState(contactAddress)
    return state?.unreadCount || 0
  }

  // Get all conversations (contacts + non-contacts with messages)
  const allConversations = useMemo(() => {
    const conversations: Array<{ address: string; contact: Contact | null; state: any }> = []

    // Add contacts
    contacts.forEach((contact) => {
      conversations.push({
        address: contact.address,
        contact,
        state: conversationStates.get(contact.address) || null,
      })
    })

    // Add non-contacts with messages from conversationStates
    conversationStates.forEach((state, address) => {
      const existingContact = contacts.find((c) => c.address === address)
      if (!existingContact && state.messages && state.messages.length > 0) {
        conversations.push({
          address,
          contact: null,
          state,
        })
      }
    })

    // Also add conversations from ConversationManager that might not be in conversationStates yet
    if (conversationManager) {
      const managerConversations = conversationManager.getAllConversations()
      managerConversations.forEach((conv) => {
        const existingInUI = conversations.find((c) => c.address === conv.contactAddress)
        if (!existingInUI) {
          const contact = contacts.find((c) => c.address === conv.contactAddress)
          conversations.push({
            address: conv.contactAddress,
            contact: contact || null,
            state: conv,
          })
        }
      })
    }

    return conversations.sort((a, b) => {
      const aTime = a.state?.lastMessageTime || 0
      const bTime = b.state?.lastMessageTime || 0
      return bTime - aTime
    })
  }, [contacts, conversationStates, conversationManager])

  // Handler to add a contact from ConversationView
  const handleAddContact = async (address: string, nickname?: string) => {
    if (!publicKey) return
    // Prevent duplicate
    if (contacts.find((c) => c.address === address)) return
    const contact = {
      address,
      nickname: nickname?.trim() || undefined,
      addedAt: Date.now(),
      verified: false,
    }
    await contactService.addContact(publicKey.toString(), contact)
    await loadContacts()
    toast({ title: "Contact added", description: `${address.slice(0, 8)}... added to contacts`, variant: "default" })
  }

  // Handler to refresh all conversations
  const handleRefreshConversations = async () => {
    if (!conversationManager) return
    
    try {
      await conversationManager.refreshAllConversations()
      
      // Update the UI state with refreshed conversations
      const allConversations = conversationManager.getAllConversations()
      const newConversationStates = new Map<string, any>()
      allConversations.forEach((conv) => {
        newConversationStates.set(conv.contactAddress, conv)
      })
      setConversationStates(newConversationStates)
      
      toast({ 
        title: "Conversations refreshed", 
        description: `Loaded ${allConversations.length} conversations from local storage`, 
        variant: "default" 
      })
    } catch (error) {
      console.error("Failed to refresh conversations:", error)
      toast({ 
        title: "Refresh failed", 
        description: "Failed to refresh conversations", 
        variant: "destructive" 
      })
    }
  }

  // Handler to manually sync messages
  const handleManualSync = async () => {
    if (!conversationManager) return
    
    try {
      const credentials = ipfsService.getPinataCredentials()
      if (credentials) {
        await conversationManager.manualSync(credentials)
        setSyncStatus("active")
        toast({ 
          title: "Sync completed", 
          description: "Messages synced successfully", 
          variant: "default" 
        })
      } else {
        toast({ 
          title: "No credentials", 
          description: "Please configure Pinata credentials in Settings", 
          variant: "destructive" 
        })
      }
    } catch (error) {
      console.error("Manual sync failed:", error)
      setSyncStatus("error")
      toast({ 
        title: "Sync failed", 
        description: "Failed to sync messages", 
        variant: "destructive" 
      })
    }
  }

  // Debug function to check current state
  const debugConversations = () => {
    console.log("🔍 Debugging conversations...")
    
    const allConversations = Array.from(conversationStates.entries()).map(([address, state]) => ({
      address,
      contact: contacts.find(c => c.address === address),
      state
    }))
    
    allConversations.forEach(conv => {
      console.log(`📱 ${conv.address.slice(0, 8)}...`, {
        contact: conv.contact ? "Yes" : "No",
        messages: conv.state?.messages?.length || 0,
        unread: conv.state?.unreadCount || 0
      })
    })
    
    toast({
      title: "Debug Info",
      description: `UI: ${allConversations.length}, Manager: ${conversationManager?.getAllConversations().length || 0}`,
      variant: "default"
    })
  }

  const handleBackToContacts = () => {
    setSelectedContact(null)
  }

  if (!connected) {
    return <EnhancedLandingPage connecting={connecting} />
  }

  return (
    <TooltipProvider>
      <div className="min-h-screen bg-gradient-to-br from-black via-amber-900/20 to-black relative overflow-hidden">
        {/* Background Pattern */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(245,158,11,0.1),transparent_50%)] pointer-events-none"></div>
        
        <div className="flex flex-col h-screen relative z-10">
          {/* Header */}
          <header className="glass-card border-b border-amber-400/20 p-4 lg:p-6">
            <div className="flex items-center justify-between max-w-7xl mx-auto">
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gradient-to-br from-amber-500 to-amber-600 rounded-xl flex items-center justify-center shadow-lg">
                    <span className="text-white font-bold text-lg">B</span>
                  </div>
                  <h1 className="text-2xl lg:text-3xl font-bold bg-gradient-to-r from-amber-400 to-amber-600 bg-clip-text text-transparent">
                    BonkMail
                  </h1>
                </div>
                
                <div className="hidden md:flex items-center gap-3">
                  <div className="flex items-center gap-2 px-3 py-1.5 bg-black/20 rounded-full border border-amber-400/20">
                    {isOnline ? (
                      <div className="status-dot status-online pulse-glow"></div>
                    ) : (
                      <div className="status-dot status-offline"></div>
                    )}
                    <span className="text-sm text-gray-300 font-medium">
                      {isOnline ? "Online" : "Offline"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 lg:gap-4">
                {/* Sync Status - Mobile */}
                <div className="md:hidden flex items-center gap-2">
                  <div className={`status-dot ${
                    syncStatus === "active" ? "status-online" :
                    syncStatus === "error" ? "bg-red-400" : "status-offline"
                  }`}></div>
                </div>

                {/* Sync Status - Desktop */}
                <div className="hidden md:flex items-center gap-3">
                  <div className="flex items-center gap-2 px-3 py-1.5 bg-black/20 rounded-full border border-amber-400/20">
                    <div className={`status-dot ${
                      syncStatus === "active" ? "status-online" :
                      syncStatus === "error" ? "bg-red-400" : "status-offline"
                    }`}></div>
                    <span className="text-sm text-gray-300 font-medium">
                      {syncStatus === "active" ? "Live Sync" : 
                       syncStatus === "error" ? "Sync Error" : "Offline"}
                    </span>
                  </div>
                  
                  <Button
                    onClick={toggleNotifications}
                    variant="outline"
                    size="sm"
                    className="btn-modern bg-amber-500/20 border-amber-400/30 text-amber-300 hover:bg-amber-500/30 hover:border-amber-400/50"
                  >
                    {notificationsEnabled ? <Bell className="w-4 h-4" /> : <BellOff className="w-4 h-4" />}
                  </Button>
                  
                  {totalUnreadCount > 0 && (
                    <Badge variant="destructive" className="animate-pulse bg-red-500 text-white font-semibold">
                      {totalUnreadCount > 99 ? "99+" : totalUnreadCount}
                    </Badge>
                  )}
                </div>
                
                <WalletMultiButton className="btn-modern bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-black font-semibold shadow-lg" />
              </div>
            </div>
          </header>

          <div className="flex flex-1 overflow-hidden">
            {/* Sidebar - Desktop */}
            <nav className="hidden lg:block w-80 glass-card border-r border-amber-400/20 p-6">
              <div className="space-y-3">
                <Button
                  onClick={() => setCurrentView("home")}
                  variant={currentView === "home" ? "default" : "ghost"}
                  className={`w-full justify-start h-12 text-left transition-smooth ${
                    currentView === "home" 
                      ? "bg-gradient-to-r from-amber-500 to-amber-600 text-black shadow-lg" 
                      : "text-white hover:bg-white/10 hover:text-amber-300"
                  }`}
                >
                  <Home className="w-5 h-5 mr-3" />
                  <span className="font-medium">Home</span>
                </Button>

                <Button
                  onClick={() => setCurrentView("chat")}
                  variant={currentView === "chat" ? "default" : "ghost"}
                  className={`w-full justify-start h-12 text-left transition-smooth relative ${
                    currentView === "chat" 
                      ? "bg-gradient-to-r from-amber-500 to-amber-600 text-black shadow-lg" 
                      : "text-white hover:bg-white/10 hover:text-amber-300"
                  }`}
                >
                  <MessageCircle className="w-5 h-5 mr-3" />
                  <span className="font-medium">Chat</span>
                  {totalUnreadCount > 0 && (
                    <Badge variant="destructive" className="ml-auto bg-red-500 text-white font-semibold">
                      {totalUnreadCount > 99 ? "99+" : totalUnreadCount}
                    </Badge>
                  )}
                </Button>

                <Button
                  onClick={() => setCurrentView("groups")}
                  variant={currentView === "groups" ? "default" : "ghost"}
                  className={`w-full justify-start h-12 text-left transition-smooth ${
                    currentView === "groups" 
                      ? "bg-gradient-to-r from-amber-500 to-amber-600 text-black shadow-lg" 
                      : "text-white hover:bg-white/10 hover:text-amber-300"
                  }`}
                >
                  <Users className="w-5 h-5 mr-3" />
                  <span className="font-medium">Groups</span>
                </Button>

                <Button
                  onClick={() => setCurrentView("search")}
                  variant={currentView === "search" ? "default" : "ghost"}
                  className={`w-full justify-start h-12 text-left transition-smooth ${
                    currentView === "search" 
                      ? "bg-gradient-to-r from-amber-500 to-amber-600 text-black shadow-lg" 
                      : "text-white hover:bg-white/10 hover:text-amber-300"
                  }`}
                >
                  <Search className="w-5 h-5 mr-3" />
                  <span className="font-medium">Search</span>
                </Button>

                <Button
                  onClick={() => setCurrentView("settings")}
                  variant={currentView === "settings" ? "default" : "ghost"}
                  className={`w-full justify-start h-12 text-left transition-smooth ${
                    currentView === "settings" 
                      ? "bg-gradient-to-r from-amber-500 to-amber-600 text-black shadow-lg" 
                      : "text-white hover:bg-white/10 hover:text-amber-300"
                  }`}
                >
                  <SettingsIcon className="w-5 h-5 mr-3" />
                  <span className="font-medium">Settings</span>
                </Button>
              </div>

              <div className="mt-8 p-4 bg-black/30 rounded-xl border border-amber-400/20">
                <div className="text-sm text-amber-300 font-semibold mb-3">Wallet Status</div>
                <div className="text-xs text-gray-400 space-y-2">
                  <div className="flex justify-between">
                    <span>Connected:</span>
                    <span className="text-amber-300 font-mono">
                      {publicKey?.toString().slice(0, 8)}...{publicKey?.toString().slice(-8)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Contacts:</span>
                    <span className="text-amber-300">{contacts.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Groups:</span>
                    <span className="text-amber-300">{groups.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Unread:</span>
                    <span className="text-amber-300">{totalUnreadCount}</span>
                  </div>
                </div>
              </div>
            </nav>

            {/* Main Content */}
            <main className="flex-1 overflow-hidden">
              {currentView === "home" && (
                <div className="flex items-center justify-center h-full p-4 lg:p-8">
                  <div className="text-center max-w-4xl space-y-8">
                    <div className="space-y-6">
                      <h2 className="text-4xl lg:text-6xl font-bold bg-gradient-to-r from-amber-400 to-amber-600 bg-clip-text text-transparent drop-shadow-lg">
                        Welcome to BonkMail
                      </h2>
                      <p className="text-lg lg:text-xl text-amber-200 max-w-2xl mx-auto leading-relaxed">
                        A fully decentralized messaging platform with end-to-end encryption, IPFS storage, and real-time
                        synchronization.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
                      {[
                        { title: "Secure", desc: "End-to-end encryption with x25519", icon: "🔐" },
                        { title: "Decentralized", desc: "IPFS storage with individual message CIDs", icon: "🌐" },
                        { title: "Real-time", desc: "Automatic message discovery and sync", icon: "⚡" },
                        { title: "Verified", desc: "Cryptographically signed messages", icon: "✅" },
                      ].map((feature, index) => (
                        <Card
                          key={index}
                          className="p-6 glass-card hover:bg-card/90 transition-smooth hover:scale-105 border-amber-400/20 group"
                        >
                          <div className="text-3xl mb-4 group-hover:scale-110 transition-smooth">{feature.icon}</div>
                          <h3 className="text-xl font-semibold text-white mb-3">{feature.title}</h3>
                          <p className="text-gray-300 text-sm leading-relaxed">{feature.desc}</p>
                        </Card>
                      ))}
                    </div>

                    <div className="space-y-6">
                      <Button
                        onClick={() => setCurrentView("chat")}
                        className="btn-modern bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-black px-8 py-6 rounded-xl font-semibold shadow-xl text-lg"
                        size="lg"
                      >
                        Start Messaging
                      </Button>

                      <div className="flex items-center justify-center gap-3 text-sm text-gray-400">
                        <Shield className="w-4 h-4" />
                        <span className="font-mono">
                          Connected: {publicKey?.toString().slice(0, 8)}...{publicKey?.toString().slice(-8)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {currentView === "chat" && (
                <div className="flex h-full">
                  {/* Contact List */}
                  <div className="w-full lg:w-96 glass-card border-r border-amber-400/20 flex flex-col">
                    <div className="p-4 lg:p-6 border-b border-amber-400/20">
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="text-xl font-bold text-white">Conversations</h3>
                        <div className="flex items-center gap-2">
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={handleRefreshConversations}
                                className="btn-modern bg-amber-500/20 border-amber-400/30 text-amber-300 hover:bg-amber-500/30"
                              >
                                <RefreshCw className="w-4 h-4" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>
                              <p>Refresh conversations</p>
                            </TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={handleManualSync}
                                className="btn-modern bg-green-500/20 border-green-400/30 text-green-300 hover:bg-green-500/30"
                              >
                                <Wifi className="w-4 h-4" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>
                              <p>Manual sync</p>
                            </TooltipContent>
                          </Tooltip>
                          <Dialog open={showAddContact} onOpenChange={setShowAddContact}>
                                                          <Tooltip>
                                <TooltipTrigger asChild>
                                  <DialogTrigger asChild>
                                    <Button
                                      variant="default"
                                      size="icon"
                                      className="btn-modern bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 transition-all duration-200"
                                      disabled={isAddingContact}
                                    >
                                      {isAddingContact ? (
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                      ) : (
                                        <Plus className="w-4 h-4" />
                                      )}
                                    </Button>
                                  </DialogTrigger>
                                </TooltipTrigger>
                                <TooltipContent>
                                  <p>Add new contact</p>
                                </TooltipContent>
                              </Tooltip>
                            <DialogContent className="glass-popover">
                              <DialogHeader>
                                <DialogTitle className="text-white text-xl">Add Contact</DialogTitle>
                              </DialogHeader>
                              <form onSubmit={(e) => { e.preventDefault(); addContact(); }} className="space-y-4">
                                <div>
                                  <label className="block text-sm font-medium text-gray-300 mb-2">
                                    Solana Wallet Address
                                  </label>
                                  <Input
                                    value={newContactAddress}
                                    onChange={(e) => setNewContactAddress(e.target.value)}
                                    placeholder="Enter valid Solana address..."
                                    className="input-modern"
                                    disabled={isAddingContact}
                                  />
                                </div>
                                <Input
                                  value={newContactNickname}
                                  onChange={(e) => setNewContactNickname(e.target.value)}
                                  placeholder="Nickname (optional)..."
                                  className="input-modern"
                                  disabled={isAddingContact}
                                />
                                <div className="flex gap-3">
                                  <Button
                                    type="submit"
                                    className="flex-1 btn-modern bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800"
                                    disabled={!newContactAddress.trim() || isAddingContact}
                                  >
                                    {isAddingContact ? (
                                      <Loader2 className="w-4 h-4 animate-spin mr-2" />
                                    ) : (
                                      <Plus className="w-4 h-4 mr-2" />
                                    )}
                                    {isAddingContact ? "Adding..." : "Add Contact"}
                                  </Button>
                                  <Button
                                    type="button"
                                    onClick={() => setShowAddContact(false)}
                                    variant="outline"
                                    className="flex-1 btn-modern"
                                    disabled={isAddingContact}
                                  >
                                    Cancel
                                  </Button>
                                </div>
                              </form>
                            </DialogContent>
                          </Dialog>
                        </div>
                      </div>
                    </div>

                    <div className="flex-1 overflow-y-auto">
                      {isLoadingData ? (
                        <div className="p-4 space-y-4">
                          {[...Array(3)].map((_, i) => (
                            <div key={i} className="flex items-center gap-3">
                              <Skeleton className="w-12 h-12 rounded-full" />
                              <div className="flex-1 space-y-2">
                                <Skeleton className="h-4 w-3/4" />
                                <Skeleton className="h-3 w-1/2" />
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="space-y-1">
                          {/* Contacts Section */}
                          {contacts.length > 0 && (
                            <div>
                              <div className="px-4 py-3 bg-amber-500/10 border-b border-amber-400/20">
                                <h4 className="text-sm font-semibold text-amber-300">Contacts</h4>
                              </div>
                                                           {allConversations
                               .filter(({ contact }) => contact)
                               .map(({ address, contact, state }: any) => {
                                  const unreadCount = getUnreadCountForContact(address)
                                  return (
                                    <div key={address} className="relative group">
                                      <button
                                        onClick={() => {
                                          setSelectedContact(contact || { address, nickname: undefined, addedAt: 0, verified: false })
                                          setSelectedGroup(null)
                                        }}
                                        className={`w-full p-4 text-left hover:bg-white/5 border-b border-white/5 transition-smooth ${
                                          selectedContact?.address === address ? "bg-white/10 shadow-lg" : ""
                                        } ${unreadCount > 0 ? "bg-amber-500/10 border-amber-400/20" : ""}`}
                                      >
                                        <div className="flex items-center gap-3">
                                          <div className="relative">
                                            <div className="w-12 h-12 bg-gradient-to-br from-amber-500 to-amber-600 rounded-full flex items-center justify-center text-amber-100 font-semibold shadow-lg avatar-modern">
                                              {(contact?.nickname || address).slice(0, 2).toUpperCase()}
                                            </div>
                                            {unreadCount > 0 && (
                                              <div className="absolute -top-1 -right-1 w-6 h-6 bg-red-500 rounded-full flex items-center justify-center text-xs text-white font-bold animate-pulse">
                                                {unreadCount > 9 ? "9+" : unreadCount}
                                              </div>
                                            )}
                                          </div>
                                          <div className="flex-1 min-w-0">
                                            <div className="flex items-center justify-between">
                                              <div className="flex items-center gap-2">
                                                <h4
                                                  className={`font-semibold truncate ${unreadCount > 0 ? "text-white font-bold" : "text-white"}`}
                                                >
                                                  {contact?.nickname || `${address.slice(0, 8)}...`}
                                                </h4>
                                                {contact?.verified && (
                                                  <Tooltip>
                                                    <TooltipTrigger>
                                                      <Shield className="w-4 h-4 text-green-400" />
                                                    </TooltipTrigger>
                                                    <TooltipContent>
                                                      <p>Verified contact</p>
                                                    </TooltipContent>
                                                  </Tooltip>
                                                )}
                                              </div>
                                              <div className="flex items-center gap-1">
                                                <Tooltip>
                                                  <TooltipTrigger asChild>
                                                    <Button
                                                      variant="ghost"
                                                      size="sm"
                                                      onClick={(e) => {
                                                        e.stopPropagation()
                                                        copyToClipboard(address)
                                                      }}
                                                      className="h-8 w-8 p-0 text-gray-400 hover:text-white btn-modern"
                                                    >
                                                      {copiedAddress === address ? (
                                                        <Check className="w-4 h-4" />
                                                      ) : (
                                                        <Copy className="w-4 h-4" />
                                                      )}
                                                    </Button>
                                                  </TooltipTrigger>
                                                  <TooltipContent>
                                                    <p>Copy address</p>
                                                  </TooltipContent>
                                                </Tooltip>
                                              </div>
                                            </div>
                                            <div className="text-xs text-gray-400 mt-1 font-mono">
                                              {address}
                                            </div>
                                          </div>
                                        </div>
                                      </button>
                                    </div>
                                  )
                                })}
                            </div>
                          )}

                          {/* Non-Contacts Section */}
                          {allConversations.filter(({ contact }) => !contact).length > 0 && (
                            <div>
                              <div className="px-4 py-3 bg-gray-500/10 border-b border-gray-400/20">
                                <h4 className="text-sm font-semibold text-gray-300">Non-Contacts</h4>
                              </div>
                                                           {allConversations
                               .filter(({ contact }) => !contact)
                               .map(({ address, contact, state }: any) => {
                                  const unreadCount = getUnreadCountForContact(address)
                                  return (
                                    <div key={address} className="relative group">
                                      <button
                                        onClick={() => {
                                          setSelectedContact({ address, nickname: undefined, addedAt: 0, verified: false })
                                          setSelectedGroup(null)
                                        }}
                                        className={`w-full p-4 text-left hover:bg-white/5 border-b border-white/5 transition-smooth ${
                                          selectedContact?.address === address ? "bg-white/10 shadow-lg" : ""
                                        } ${unreadCount > 0 ? "bg-amber-500/10 border-amber-400/20" : ""}`}
                                      >
                                        <div className="flex items-center gap-3">
                                          <div className="relative">
                                            <div className="w-12 h-12 bg-gradient-to-br from-gray-500 to-gray-600 rounded-full flex items-center justify-center text-gray-100 font-semibold shadow-lg avatar-modern">
                                              {address.slice(0, 2).toUpperCase()}
                                            </div>
                                            {unreadCount > 0 && (
                                              <div className="absolute -top-1 -right-1 w-6 h-6 bg-red-500 rounded-full flex items-center justify-center text-xs text-white font-bold animate-pulse">
                                                {unreadCount > 9 ? "9+" : unreadCount}
                                              </div>
                                            )}
                                          </div>
                                          <div className="flex-1 min-w-0">
                                            <div className="flex items-center justify-between">
                                              <div className="flex items-center gap-2">
                                                <h4
                                                  className={`font-semibold truncate ${unreadCount > 0 ? "text-white font-bold" : "text-white"}`}
                                                >
                                                  {`${address.slice(0, 8)}...`}
                                                </h4>
                                                <Badge variant="secondary" className="text-xs bg-amber-900/60 text-amber-300">
                                                  Not in contacts
                                                </Badge>
                                              </div>
                                              <div className="flex items-center gap-1">
                                                <Tooltip>
                                                  <TooltipTrigger asChild>
                                                    <Button
                                                      variant="ghost"
                                                      size="sm"
                                                      onClick={(e) => {
                                                        e.stopPropagation()
                                                        copyToClipboard(address)
                                                      }}
                                                      className="h-8 w-8 p-0 text-gray-400 hover:text-white btn-modern"
                                                    >
                                                      {copiedAddress === address ? (
                                                        <Check className="w-4 h-4" />
                                                      ) : (
                                                        <Copy className="w-4 h-4" />
                                                      )}
                                                    </Button>
                                                  </TooltipTrigger>
                                                  <TooltipContent>
                                                    <p>Copy address</p>
                                                  </TooltipContent>
                                                </Tooltip>
                                              </div>
                                            </div>
                                            <div className="text-xs text-gray-400 mt-1 font-mono">
                                              {address}
                                            </div>
                                          </div>
                                        </div>
                                      </button>
                                    </div>
                                  )
                                })}
                            </div>
                          )}

                          {/* Empty State */}
                          {allConversations.length === 0 && (
                            <div className="p-8 text-center text-gray-400">
                              <div className="text-6xl mb-4">💬</div>
                              <h3 className="text-xl font-semibold mb-2 text-white">No Conversations</h3>
                              <p className="text-sm">Start messaging to see conversations here</p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Message Area - Desktop */}
                  <div className="hidden lg:flex flex-1 flex-col">
                    {selectedContact ? (
                      <ConversationView
                        contact={selectedContact}
                        conversationState={conversationStates.get(selectedContact.address) || null}
                        onSendMessage={sendMessage}
                        onMarkAsRead={handleMarkConversationAsRead}
                        onRefresh={handleRefreshConversation}
                        isSending={isSending}
                        walletAddress={publicKey?.toString() || ""}
                        onAddContact={handleAddContact}
                        onBack={handleBackToContacts}
                        onScrollPositionChange={setIsViewingHistory}

                      />
                    ) : (
                      <div className="flex items-center justify-center h-full text-white">
                        <div className="text-center space-y-6">
                          <div className="text-8xl">💬</div>
                          <h3 className="text-3xl font-bold">Select a Contact</h3>
                          <p className="text-gray-400 text-lg">Choose someone to start messaging</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Mobile Chat View */}
              {currentView === "chat" && selectedContact && (
                <div className="lg:hidden flex flex-col h-full">
                  <ConversationView
                    contact={selectedContact}
                    conversationState={conversationStates.get(selectedContact.address) || null}
                    onSendMessage={sendMessage}
                    onMarkAsRead={handleMarkConversationAsRead}
                    onRefresh={handleRefreshConversation}
                    isSending={isSending}
                    walletAddress={publicKey?.toString() || ""}
                    onAddContact={handleAddContact}
                    onBack={handleBackToContacts}
                    onScrollPositionChange={setIsViewingHistory}

                  />
                </div>
              )}

              {/* Mobile Contact List View */}
              {currentView === "chat" && !selectedContact && (
                <div className="lg:hidden flex flex-col h-full">
                  <div className="glass-card border-b border-amber-400/20 p-4">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-xl font-bold text-white">Conversations</h3>
                      <div className="flex items-center gap-2">
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={handleRefreshConversations}
                              className="btn-modern bg-amber-500/20 border-amber-400/30 text-amber-300 hover:bg-amber-500/30"
                            >
                              <RefreshCw className="w-4 h-4" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>
                            <p>Refresh conversations</p>
                          </TooltipContent>
                        </Tooltip>
                        <Dialog open={showAddContact} onOpenChange={setShowAddContact}>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <DialogTrigger asChild>
                                <Button
                                  variant="default"
                                  size="icon"
                                  className="btn-modern bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 transition-all duration-200"
                                  disabled={isAddingContact}
                                >
                                  {isAddingContact ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                  ) : (
                                    <Plus className="w-4 h-4" />
                                  )}
                                </Button>
                              </DialogTrigger>
                            </TooltipTrigger>
                            <TooltipContent>
                              <p>Add new contact</p>
                            </TooltipContent>
                          </Tooltip>
                          <DialogContent className="glass-popover">
                            <DialogHeader>
                              <DialogTitle className="text-white text-xl">Add Contact</DialogTitle>
                            </DialogHeader>
                            <form onSubmit={(e) => { e.preventDefault(); addContact(); }} className="space-y-4">
                              <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">
                                  Solana Wallet Address
                                </label>
                                <Input
                                  value={newContactAddress}
                                  onChange={(e) => setNewContactAddress(e.target.value)}
                                  placeholder="Enter valid Solana address..."
                                  className="input-modern"
                                  disabled={isAddingContact}
                                />
                              </div>
                              <Input
                                value={newContactNickname}
                                onChange={(e) => setNewContactNickname(e.target.value)}
                                placeholder="Nickname (optional)..."
                                className="input-modern"
                                disabled={isAddingContact}
                              />
                              <div className="flex gap-3">
                                <Button
                                  type="submit"
                                  className="flex-1 btn-modern bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800"
                                  disabled={!newContactAddress.trim() || isAddingContact}
                                >
                                  {isAddingContact ? (
                                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                                  ) : (
                                    <Plus className="w-4 h-4 mr-2" />
                                  )}
                                  {isAddingContact ? "Adding..." : "Add Contact"}
                                </Button>
                                <Button
                                  type="button"
                                  onClick={() => setShowAddContact(false)}
                                  variant="outline"
                                  className="flex-1 btn-modern"
                                  disabled={isAddingContact}
                                >
                                  Cancel
                                </Button>
                              </div>
                            </form>
                          </DialogContent>
                        </Dialog>
                      </div>
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto">
                    {isLoadingData ? (
                      <div className="p-4 space-y-4">
                        {[...Array(3)].map((_, i) => (
                          <div key={i} className="flex items-center gap-3">
                            <Skeleton className="w-12 h-12 rounded-full" />
                            <div className="flex-1 space-y-2">
                              <Skeleton className="h-4 w-3/4" />
                              <Skeleton className="h-3 w-1/2" />
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="space-y-1">
                        {/* Contacts Section */}
                        {contacts.length > 0 && (
                          <div>
                            <div className="px-4 py-3 bg-amber-500/10 border-b border-amber-400/20">
                              <h4 className="text-sm font-semibold text-amber-300">Contacts</h4>
                            </div>
                            {allConversations
                              .filter(({ contact }) => contact)
                              .map(({ address, contact, state }) => {
                                const unreadCount = getUnreadCountForContact(address)
                                return (
                                  <div key={address} className="relative group">
                                    <button
                                      onClick={() => {
                                        setSelectedContact(contact || { address, nickname: undefined, addedAt: 0, verified: false })
                                        setSelectedGroup(null)
                                      }}
                                      className={`w-full p-4 text-left hover:bg-white/5 border-b border-white/5 transition-smooth ${
                                        selectedContact?.address === address ? "bg-white/10 shadow-lg" : ""
                                      } ${unreadCount > 0 ? "bg-amber-500/10 border-amber-400/20" : ""}`}
                                    >
                                      <div className="flex items-center gap-3">
                                        <div className="relative">
                                          <div className="w-12 h-12 bg-gradient-to-br from-amber-500 to-amber-600 rounded-full flex items-center justify-center text-amber-100 font-semibold shadow-lg avatar-modern">
                                            {(contact?.nickname || address).slice(0, 2).toUpperCase()}
                                          </div>
                                          {unreadCount > 0 && (
                                            <div className="absolute -top-1 -right-1 w-6 h-6 bg-red-500 rounded-full flex items-center justify-center text-xs text-white font-bold animate-pulse">
                                              {unreadCount > 9 ? "9+" : unreadCount}
                                            </div>
                                          )}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                          <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-2">
                                              <h4
                                                className={`font-semibold truncate ${unreadCount > 0 ? "text-white font-bold" : "text-white"}`}
                                              >
                                                {contact?.nickname || `${address.slice(0, 8)}...`}
                                              </h4>
                                              {contact?.verified && (
                                                <Tooltip>
                                                  <TooltipTrigger>
                                                    <Shield className="w-4 h-4 text-green-400" />
                                                  </TooltipTrigger>
                                                  <TooltipContent>
                                                    <p>Verified contact</p>
                                                  </TooltipContent>
                                                </Tooltip>
                                              )}
                                            </div>
                                            <div className="flex items-center gap-1">
                                              <Tooltip>
                                                <TooltipTrigger asChild>
                                                  <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={(e) => {
                                                      e.stopPropagation()
                                                      copyToClipboard(address)
                                                    }}
                                                    className="h-8 w-8 p-0 text-gray-400 hover:text-white btn-modern"
                                                  >
                                                    {copiedAddress === address ? (
                                                      <Check className="w-4 h-4" />
                                                    ) : (
                                                      <Copy className="w-4 h-4" />
                                                    )}
                                                  </Button>
                                                </TooltipTrigger>
                                                <TooltipContent>
                                                  <p>Copy address</p>
                                                </TooltipContent>
                                              </Tooltip>
                                            </div>
                                          </div>
                                          <div className="text-xs text-gray-400 mt-1 font-mono">
                                            {address}
                                          </div>
                                        </div>
                                      </div>
                                    </button>
                                  </div>
                                )
                              })}
                          </div>
                        )}

                        {/* Non-Contacts Section */}
                        {allConversations.filter(({ contact }) => !contact).length > 0 && (
                          <div>
                            <div className="px-4 py-3 bg-gray-500/10 border-b border-gray-400/20">
                              <h4 className="text-sm font-semibold text-gray-300">Non-Contacts</h4>
                            </div>
                            {allConversations
                              .filter(({ contact }) => !contact)
                              .map(({ address, contact, state }) => {
                                const unreadCount = getUnreadCountForContact(address)
                                return (
                                  <div key={address} className="relative group">
                                    <button
                                      onClick={() => {
                                        setSelectedContact({ address, nickname: undefined, addedAt: 0, verified: false })
                                        setSelectedGroup(null)
                                      }}
                                      className={`w-full p-4 text-left hover:bg-white/5 border-b border-white/5 transition-smooth ${
                                        selectedContact?.address === address ? "bg-white/10 shadow-lg" : ""
                                      } ${unreadCount > 0 ? "bg-amber-500/10 border-amber-400/20" : ""}`}
                                    >
                                      <div className="flex items-center gap-3">
                                        <div className="relative">
                                          <div className="w-12 h-12 bg-gradient-to-br from-gray-500 to-gray-600 rounded-full flex items-center justify-center text-gray-100 font-semibold shadow-lg avatar-modern">
                                            {address.slice(0, 2).toUpperCase()}
                                          </div>
                                          {unreadCount > 0 && (
                                            <div className="absolute -top-1 -right-1 w-6 h-6 bg-red-500 rounded-full flex items-center justify-center text-xs text-white font-bold animate-pulse">
                                              {unreadCount > 9 ? "9+" : unreadCount}
                                            </div>
                                          )}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                          <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-2">
                                              <h4
                                                className={`font-semibold truncate ${unreadCount > 0 ? "text-white font-bold" : "text-white"}`}
                                              >
                                                {`${address.slice(0, 8)}...`}
                                              </h4>
                                              <Badge variant="secondary" className="text-xs bg-amber-900/60 text-amber-300">
                                                Not in contacts
                                              </Badge>
                                            </div>
                                            <div className="flex items-center gap-1">
                                              <Tooltip>
                                                <TooltipTrigger asChild>
                                                  <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={(e) => {
                                                      e.stopPropagation()
                                                      copyToClipboard(address)
                                                    }}
                                                    className="h-8 w-8 p-0 text-gray-400 hover:text-white btn-modern"
                                                  >
                                                    {copiedAddress === address ? (
                                                      <Check className="w-4 h-4" />
                                                    ) : (
                                                      <Copy className="w-4 h-4" />
                                                    )}
                                                  </Button>
                                                </TooltipTrigger>
                                                <TooltipContent>
                                                  <p>Copy address</p>
                                                </TooltipContent>
                                              </Tooltip>
                                            </div>
                                          </div>
                                          <div className="text-xs text-gray-400 mt-1 font-mono">
                                            {address}
                                          </div>
                                        </div>
                                      </div>
                                    </button>
                                  </div>
                                )
                              })}
                          </div>
                        )}

                        {/* Empty State */}
                        {allConversations.length === 0 && (
                          <div className="p-8 text-center text-gray-400">
                            <div className="text-6xl mb-4">💬</div>
                            <h3 className="text-xl font-semibold mb-2 text-white">No Conversations</h3>
                            <p className="text-sm">Start messaging to see conversations here</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {currentView === "settings" && (
                <SettingsView
                  currentStorage="ipfs"
                  onStorageChange={() => {}}
                  notificationsEnabled={notificationsEnabled}
                  toggleNotifications={toggleNotifications}
                  publicKey={publicKey?.toString() || null}
                  disconnect={disconnect}
                />
              )}

              {currentView === "search" && (
                <div className="p-4 lg:p-8">
                  <div className="max-w-2xl mx-auto space-y-6">
                    <div className="space-y-4">
                      <h2 className="text-2xl lg:text-3xl font-bold text-white">Search Messages</h2>
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                        <Input
                          placeholder="Search your messages..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="pl-10 input-modern"
                        />
                      </div>
                    </div>

                    <div className="text-center text-white">
                      <p className="text-gray-300 text-lg">Search functionality coming soon!</p>
                      <p className="text-sm text-gray-400 mt-2">Will search across all your decentralized messages</p>
                    </div>
                  </div>
                </div>
              )}

              {currentView === "groups" && (
                <div className="p-4 lg:p-8">
                  <div className="text-center text-white">
                    <h2 className="text-2xl lg:text-3xl font-bold mb-4">Group Chat</h2>
                    <p className="text-gray-300 text-lg">Group messaging feature coming soon!</p>
                    <p className="text-sm text-gray-400 mt-2">Will support decentralized group conversations</p>
                  </div>
                </div>
              )}
            </main>
          </div>

          {/* Mobile Navigation Bar */}
          <nav className="lg:hidden glass-card border-t border-amber-400/20 p-2">
            <div className="flex items-center justify-around">
              <Button
                onClick={() => setCurrentView("home")}
                variant="ghost"
                size="sm"
                className={`flex flex-col items-center gap-1 h-auto py-2 px-3 ${
                  currentView === "home" ? "text-amber-400" : "text-gray-400"
                }`}
              >
                <Home className="w-5 h-5" />
                <span className="text-xs">Home</span>
              </Button>

              <Button
                onClick={() => setCurrentView("chat")}
                variant="ghost"
                size="sm"
                className={`flex flex-col items-center gap-1 h-auto py-2 px-3 relative ${
                  currentView === "chat" ? "text-amber-400" : "text-gray-400"
                }`}
              >
                <MessageCircle className="w-5 h-5" />
                <span className="text-xs">Chat</span>
                {totalUnreadCount > 0 && (
                  <Badge variant="destructive" className="absolute -top-1 -right-1 w-5 h-5 p-0 text-xs bg-red-500">
                    {totalUnreadCount > 9 ? "9+" : totalUnreadCount}
                  </Badge>
                )}
              </Button>

              <Button
                onClick={() => setCurrentView("groups")}
                variant="ghost"
                size="sm"
                className={`flex flex-col items-center gap-1 h-auto py-2 px-3 ${
                  currentView === "groups" ? "text-amber-400" : "text-gray-400"
                }`}
              >
                <Users className="w-5 h-5" />
                <span className="text-xs">Groups</span>
              </Button>

              <Button
                onClick={() => setCurrentView("search")}
                variant="ghost"
                size="sm"
                className={`flex flex-col items-center gap-1 h-auto py-2 px-3 ${
                  currentView === "search" ? "text-amber-400" : "text-gray-400"
                }`}
              >
                <Search className="w-5 h-5" />
                <span className="text-xs">Search</span>
              </Button>

              <Button
                onClick={() => setCurrentView("settings")}
                variant="ghost"
                size="sm"
                className={`flex flex-col items-center gap-1 h-auto py-2 px-3 ${
                  currentView === "settings" ? "text-amber-400" : "text-gray-400"
                }`}
              >
                <SettingsIcon className="w-5 h-5" />
                <span className="text-xs">Settings</span>
              </Button>
            </div>
          </nav>
        </div>
      </div>
    </TooltipProvider>
  )
}
