document.addEventListener('DOMContentLoaded', () => {
    const chatNameInput = document.getElementById('chatName');
    const saveChatButton = document.getElementById('saveChat');
    const searchChatsInput = document.getElementById('searchChats');
    const savedChatsContainer = document.getElementById('savedChatsContainer');
    const exportAllChatsButton = document.getElementById('exportAllChats');
    const sortChatsSelect = document.getElementById('sortChats');

    // Function to format timestamp for display
    const formatTimestamp = (timestamp) => {
        const date = new Date(timestamp);
        return date.toLocaleString(); // e.g., "11/22/2025, 9:15:00 PM"
    };

    // Function to extract domain from URL for tagging
    const extractDomainFromUrl = (url) => {
        try {
            const urlObj = new URL(url);
            let domain = urlObj.hostname;
            // Remove 'www.' if present
            if (domain.startsWith('www.')) {
                domain = domain.substring(4);
            }
            // Remove top-level domain for common services like .com, .org, .net, etc., but keep for unique ones.
            // Simplified for common cases like chatgpt.com -> chatgpt, claude.ai -> claude
            const parts = domain.split('.');
            if (parts.length > 1) {
                return parts[0]; // e.g., 'chatgpt' from 'chatgpt.com'
            }
            return domain;
        } catch (e) {
            console.error('Invalid URL for domain extraction:', url, e);
            return 'untagged';
        }
    };

    // Function to load and display saved chats
    const loadAndDisplayChats = (searchTerm = '', sortOrder = sortChatsSelect.value) => {
        chrome.storage.local.get(['savedChats'], (result) => {
            let savedChats = result.savedChats || [];
            savedChatsContainer.innerHTML = ''; // Clear existing chats

            // Filter chats
            const filteredChats = savedChats.filter(chat =>
                chat.name.toLowerCase().includes(searchTerm.toLowerCase())
            );

            // Sort chats
            filteredChats.sort((a, b) => {
                switch (sortOrder) {
                    case 'date-desc':
                        return b.timestamp - a.timestamp;
                    case 'date-asc':
                        return a.timestamp - b.timestamp;
                    case 'name-asc':
                        return a.name.localeCompare(b.name);
                    case 'name-desc':
                        return b.name.localeCompare(a.name);
                    default:
                        return 0;
                }
            });

            if (filteredChats.length === 0 && searchTerm === '') {
                savedChatsContainer.innerHTML = '<p>No chats saved yet.</p>';
            } else if (filteredChats.length === 0 && searchTerm !== '') {
                savedChatsContainer.innerHTML = '<p>No matching chats found.</p>';
            } else {
                filteredChats.forEach(chat => {
                    const chatItem = document.createElement('div');
                    chatItem.className = 'chat-item';
                    chatItem.dataset.id = chat.id;

                    const chatNameSpan = document.createElement('span');
                    chatNameSpan.textContent = chat.name;

                    const chatTagSpan = document.createElement('span');
                    chatTagSpan.className = 'chat-tag';
                    chatTagSpan.textContent = ` (${chat.tag})`; // Display the tag
                    chatNameSpan.appendChild(chatTagSpan);

                    const chatDateSpan = document.createElement('span');
                    chatDateSpan.className = 'chat-date';
                    chatDateSpan.textContent = formatTimestamp(chat.timestamp);

                    const chatActionsDiv = document.createElement('div');
                    chatActionsDiv.className = 'chat-actions';

                    const openChatButton = document.createElement('button');
                    openChatButton.className = 'open-chat-button';
                    openChatButton.textContent = 'Open Chat';
                    openChatButton.addEventListener('click', () => {
                        chrome.tabs.create({ url: chat.url });
                    });

                    const deleteButton = document.createElement('button');
                    deleteButton.className = 'delete-button';
                    deleteButton.textContent = 'Delete';
                    deleteButton.addEventListener('click', (event) => {
                        event.stopPropagation();
                        deleteChat(chat.id);
                    });

                    chatActionsDiv.appendChild(openChatButton);
                    chatActionsDiv.appendChild(deleteButton);

                    chatItem.appendChild(chatNameSpan);
                    chatItem.appendChild(chatDateSpan);
                    chatItem.appendChild(chatActionsDiv);
                    savedChatsContainer.appendChild(chatItem);
                });
            }
        });
    };

    // Function to save a new chat
    saveChatButton.addEventListener('click', () => {
        const chatName = chatNameInput.value.trim();
        if (chatName) {
            chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
                const currentTab = tabs[0];
                if (currentTab && currentTab.url) {
                    const chatUrl = currentTab.url;
                    const chatTag = extractDomainFromUrl(chatUrl); // Extract tag from URL
                    chrome.storage.local.get(['savedChats'], (result) => {
                        const savedChats = result.savedChats || [];
                        const newChat = {
                            id: Date.now().toString(),
                            name: chatName,
                            url: chatUrl,
                            tag: chatTag, // Add the extracted tag
                            timestamp: Date.now() // Add timestamp
                        };
                        savedChats.push(newChat);
                        chrome.storage.local.set({ savedChats: savedChats }, () => {
                            chatNameInput.value = '';
                            loadAndDisplayChats();
                        });
                    });
                } else {
                    alert('Could not retrieve current tab URL. Please try again.');
                }
            });
        } else {
            alert('Please enter a name for the chat.');
        }
    });

    // Function to delete a chat
    const deleteChat = (idToDelete) => {
        chrome.storage.local.get(['savedChats'], (result) => {
            let savedChats = result.savedChats || [];
            savedChats = savedChats.filter(chat => chat.id !== idToDelete);
            chrome.storage.local.set({ savedChats: savedChats }, () => {
                loadAndDisplayChats();
            });
        });
    };

    // Function to export all chats
    exportAllChatsButton.addEventListener('click', () => {
        chrome.storage.local.get(['savedChats'], (result) => {
            const savedChats = result.savedChats || [];
            if (savedChats.length === 0) {
                alert('No chats to export.');
                return;
            }

            const dataStr = JSON.stringify(savedChats, null, 2);
            const blob = new Blob([dataStr], { type: 'application/json' });
            const url = URL.createObjectURL(blob);

            chrome.downloads.download({
                url: url,
                filename: 'saved_ai_chats.json',
                saveAs: true
            });
        });
    });

    // Search functionality
    searchChatsInput.addEventListener('input', (event) => {
        loadAndDisplayChats(event.target.value, sortChatsSelect.value);
    });

    // Sort functionality
    sortChatsSelect.addEventListener('change', (event) => {
        loadAndDisplayChats(searchChatsInput.value, event.target.value);
    });

    // Initial load of chats when the popup opens
    loadAndDisplayChats();
});
