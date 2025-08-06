<script>
  import { onMount } from 'svelte';
  import { walletStore, messageStore, contactStore } from '../lib/stores.js';
  import { sendMessage, loadMessages } from '../lib/messaging.js';
  import MessageBubble from './MessageBubble.svelte';
  import ContactList from './ContactList.svelte';
  import { Send, Plus } from 'lucide-svelte';
  import { derived } from 'svelte/store';

  let messageText = $state('');
  let selectedContact = $state(null);
  let isLoading = $state(false);
  let showAddContact = $state(false);
  let newContactAddress = $state('');

  const walletStoreValue = walletStore;
  const messageStoreValue = messageStore;
  const contactStoreValue = contactStore;

  onMount(async () => {
    if (walletStoreValue.connected) {
      await loadMessages();
    }
  });

  async function handleSendMessage() {
    if (!messageText.trim() || !selectedContact || isLoading) return;

    isLoading = true;
    try {
      await sendMessage(selectedContact.address, messageText.trim());
      messageText = '';
    } catch (error) {
      console.error('Failed to send message:', error);
    } finally {
      isLoading = false;
    }
  }

  function handleKeyPress(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      handleSendMessage();
    }
  }

  async function addContact() {
    if (!newContactAddress.trim()) return;
    
    const contact = {
      address: newContactAddress.trim(),
      name: newContactAddress.slice(0, 8) + '...',
      lastMessage: null,
      timestamp: Date.now()
    };
    
    contactStoreValue.update(contacts => [...contacts, contact]);
    newContactAddress = '';
    showAddContact = false;
  }

  const messages = derived([messageStoreValue, contactStoreValue], ([$messageStoreValue, $contactStoreValue]) => {
    return selectedContact 
      ? $messageStoreValue.filter(m => 
          m.from === selectedContact.address || m.to === selectedContact.address
        ).sort((a, b) => a.timestamp - b.timestamp)
      : [];
  });
</script>

<div class="flex h-full bg-gradient-to-br from-black via-amber-900 to-black">
  <!-- Contact List -->
  <div class="w-80 glass-card border-r border-amber-400/10 flex flex-col">
    <div class="p-4 border-b border-white/10">
      <div class="flex items-center justify-between mb-4">
        <h3 class="text-lg font-semibold text-amber-400 drop-shadow-lg">Contacts</h3>
        <button
          onclick={() => showAddContact = !showAddContact}
          class="p-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-black transition-colors shadow-lg"
        >
          <Plus class="w-4 h-4" />
        </button>
      </div>
      
      {#if showAddContact}
        <div class="space-y-2">
          <input
            bind:value={newContactAddress}
            placeholder="Enter Solana address..."
            class="w-full px-3 py-2 bg-black/40 border border-amber-400/30 rounded-lg text-amber-100 placeholder-amber-200 focus:outline-none focus:border-amber-500"
          />
          <div class="flex gap-2">
            <button
              onclick={addContact}
              class="flex-1 bg-amber-500 hover:bg-amber-600 text-black py-1 px-3 rounded text-sm transition-colors shadow-lg"
            >
              Add
            </button>
            <button
              onclick={() => showAddContact = false}
              class="flex-1 bg-black/60 hover:bg-black/80 text-amber-100 py-1 px-3 rounded text-sm transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      {/if}
    </div>
    
    <ContactList bind:selectedContact />
  </div>

  <!-- Chat Area -->
  <div class="flex-1 flex flex-col">
    {#if selectedContact}
      <!-- Chat Header -->
      <div class="p-4 border-b border-amber-400/10 glass-card">
        <h3 class="text-lg font-semibold text-amber-400 drop-shadow-lg">{selectedContact.name}</h3>
        <p class="text-sm text-amber-200">{selectedContact.address}</p>
      </div>

      <!-- Messages -->
      <div class="flex-1 overflow-y-auto p-4 space-y-4">
        {#each messageStoreValue as message (message.id)}
          {#if message.from === selectedContact.address || message.to === selectedContact.address}
            <MessageBubble {message} />
          {/if}
        {/each}
      </div>

      <!-- Message Input -->
      <div class="p-4 border-t border-amber-400/10 glass-card">
        <div class="flex gap-2">
          <textarea
            bind:value={messageText}
            onkeypress={handleKeyPress}
            placeholder="Type your message..."
            class="flex-1 px-4 py-2 bg-black/40 border border-amber-400/30 rounded-lg text-amber-100 placeholder-amber-200 focus:outline-none focus:border-amber-500 resize-none shadow-lg"
            rows="1"
          ></textarea>
          <button
            onclick={handleSendMessage}
            disabled={!messageText.trim() || isLoading}
            class="px-4 py-2 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-black rounded-lg transition-colors shadow-lg"
          >
            <Send class="w-4 h-4" />
          </button>
        </div>
      </div>
    {:else}
      <div class="flex-1 flex items-center justify-center">
        <div class="text-center">
          <h3 class="text-xl font-semibold text-white mb-2">Select a contact</h3>
          <p class="text-gray-400">Choose a contact to start messaging</p>
        </div>
      </div>
    {/if}
  </div>
</div>
