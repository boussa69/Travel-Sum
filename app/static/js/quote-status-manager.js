// Quote status management functionality
// Handles status updates and email sending with proper UI feedback

class QuoteStatusManager {
    constructor() {
        this.initializeStatusButtons();
    }

    initializeStatusButtons() {
        // Add event listeners to status buttons in quotes table
        document.addEventListener('click', (e) => {
            if (e.target.matches('[data-action="send-quote"]')) {
                this.handleSendQuote(e.target);
            } else if (e.target.matches('[data-action="accept-quote"]')) {
                this.handleAcceptQuote(e.target);
            } else if (e.target.matches('[data-action="mark-lost"]')) {
                this.handleMarkLost(e.target);
            }
        });
    }

    async handleSendQuote(button) {
        const quoteId = button.dataset.quoteId;
        const customerEmail = button.dataset.customerEmail;
        const customerName = button.dataset.customerName;

        if (!customerEmail) {
            // Show email input modal
            this.showEmailModal(quoteId, customerName);
            return;
        }

        await this.sendQuoteEmail(quoteId, customerEmail, customerName);
    }

    showEmailModal(quoteId, customerName) {
        const modalHtml = `
            <div class="modal fade" id="emailQuoteModal" tabindex="-1" aria-hidden="true">
                <div class="modal-dialog">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h5 class="modal-title">Send Quote to Customer</h5>
                            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                        </div>
                        <div class="modal-body">
                            <form id="emailQuoteForm">
                                <div class="mb-3">
                                    <label for="customerEmail" class="form-label">Customer Email</label>
                                    <input type="email" class="form-control" id="customerEmail" required 
                                           placeholder="customer@example.com">
                                </div>
                                <div class="mb-3">
                                    <label for="customerNameInput" class="form-label">Customer Name (Optional)</label>
                                    <input type="text" class="form-control" id="customerNameInput" 
                                           value="${customerName || ''}" placeholder="Customer name for email">
                                </div>
                                <div id="emailAlert" class="alert d-none"></div>
                            </form>
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancel</button>
                            <button type="button" class="btn btn-primary" onclick="quoteStatusManager.submitEmailForm(${quoteId})">
                                <span id="sendEmailText">Send Quote</span>
                                <span id="sendEmailSpinner" class="spinner-border spinner-border-sm d-none"></span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;

        // Remove existing modal if any
        const existingModal = document.getElementById('emailQuoteModal');
        if (existingModal) {
            existingModal.remove();
        }

        // Add modal to page
        document.body.insertAdjacentHTML('beforeend', modalHtml);

        // Show modal
        const modal = new bootstrap.Modal(document.getElementById('emailQuoteModal'));
        modal.show();
    }

    async submitEmailForm(quoteId) {
        const email = document.getElementById('customerEmail').value;
        const customerName = document.getElementById('customerNameInput').value;
        
        if (!email) {
            this.showAlert('emailAlert', 'danger', 'Email address is required');
            return;
        }

        this.setEmailLoading(true);
        
        const success = await this.sendQuoteEmail(quoteId, email, customerName);
        
        this.setEmailLoading(false);
        
        if (success) {
            // Close modal and refresh
            bootstrap.Modal.getInstance(document.getElementById('emailQuoteModal')).hide();
            this.refreshQuotesTable();
        }
    }

    async sendQuoteEmail(quoteId, email, customerName) {
        try {
            const response = await fetch(`/api/v1/quotes/${quoteId}/email`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                },
                body: JSON.stringify({
                    email: email,
                    customer_name: customerName
                })
            });

            const data = await response.json();

            if (response.ok) {
                this.showToast('success', `Quote sent successfully to ${email}`);
                return true;
            } else {
                this.showAlert('emailAlert', 'danger', data.message || 'Failed to send quote');
                return false;
            }
        } catch (error) {
            console.error('Error sending quote:', error);
            this.showAlert('emailAlert', 'danger', 'Network error. Please try again.');
            return false;
        }
    }

    async handleAcceptQuote(button) {
        const quoteId = button.dataset.quoteId;
        
        if (!confirm('Mark this quote as accepted? This will create a booking and notify operations.')) {
            return;
        }

        this.setButtonLoading(button, true);

        try {
            const response = await fetch(`/api/v1/quotes/${quoteId}/accept`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                }
            });

            const data = await response.json();

            if (response.ok) {
                this.showToast('success', `Quote accepted! Booking ${data.booking_code} created.`);
                this.refreshQuotesTable();
            } else {
                this.showToast('danger', data.message || 'Failed to accept quote');
            }
        } catch (error) {
            console.error('Error accepting quote:', error);
            this.showToast('danger', 'Network error. Please try again.');
        } finally {
            this.setButtonLoading(button, false);
        }
    }

    async handleMarkLost(button) {
        const quoteId = button.dataset.quoteId;
        
        if (!confirm('Mark this quote as lost? This action cannot be undone.')) {
            return;
        }

        await this.updateQuoteStatus(quoteId, 'lost', button);
    }

    async updateQuoteStatus(quoteId, newStatus, button) {
        this.setButtonLoading(button, true);

        try {
            const response = await fetch(`/api/v1/quotes/${quoteId}/status`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                },
                body: JSON.stringify({ status: newStatus })
            });

            const data = await response.json();

            if (response.ok) {
                this.showToast('success', `Quote status updated to ${newStatus}`);
                this.refreshQuotesTable();
            } else {
                this.showToast('danger', data.message || 'Failed to update status');
            }
        } catch (error) {
            console.error('Error updating status:', error);
            this.showToast('danger', 'Network error. Please try again.');
        } finally {
            this.setButtonLoading(button, false);
        }
    }

    setButtonLoading(button, loading) {
        if (loading) {
            button.disabled = true;
            button.innerHTML = '<span class="spinner-border spinner-border-sm"></span>';
        } else {
            button.disabled = false;
            // Restore original content based on action
            const action = button.dataset.action;
            const icons = {
                'send-quote': 'envelope',
                'accept-quote': 'check-circle',
                'mark-lost': 'x-circle'
            };
            const texts = {
                'send-quote': 'Send',
                'accept-quote': 'Accept',
                'mark-lost': 'Lost'
            };
            button.innerHTML = `<i data-feather="${icons[action]}"></i> ${texts[action]}`;
            if (window.feather) feather.replace();
        }
    }

    setEmailLoading(loading) {
        const text = document.getElementById('sendEmailText');
        const spinner = document.getElementById('sendEmailSpinner');
        const button = text.closest('button');

        if (loading) {
            button.disabled = true;
            text.classList.add('d-none');
            spinner.classList.remove('d-none');
        } else {
            button.disabled = false;
            text.classList.remove('d-none');
            spinner.classList.add('d-none');
        }
    }

    showAlert(containerId, type, message) {
        const alert = document.getElementById(containerId);
        alert.className = `alert alert-${type}`;
        alert.textContent = message;
        alert.classList.remove('d-none');
    }

    showToast(type, message) {
        // Create toast notification
        const toastHtml = `
            <div class="toast align-items-center text-bg-${type} border-0" role="alert">
                <div class="d-flex">
                    <div class="toast-body">${message}</div>
                    <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>
                </div>
            </div>
        `;

        // Add to toast container (create if doesn't exist)
        let toastContainer = document.getElementById('toastContainer');
        if (!toastContainer) {
            toastContainer = document.createElement('div');
            toastContainer.id = 'toastContainer';
            toastContainer.className = 'toast-container position-fixed top-0 end-0 p-3';
            toastContainer.style.zIndex = '9999';
            document.body.appendChild(toastContainer);
        }

        toastContainer.insertAdjacentHTML('beforeend', toastHtml);

        // Show toast
        const toastElement = toastContainer.lastElementChild;
        const toast = new bootstrap.Toast(toastElement, { autohide: true, delay: 4000 });
        toast.show();

        // Remove from DOM after hiding
        toastElement.addEventListener('hidden.bs.toast', () => {
            toastElement.remove();
        });
    }

    refreshQuotesTable() {
        // Refresh the quotes table if the function exists
        if (typeof loadQuotes === 'function') {
            loadQuotes();
        } else {
            // Fallback: reload the page
            setTimeout(() => window.location.reload(), 1000);
        }
    }

    // Generate status-aware action buttons for quotes table
    static generateStatusButtons(quote) {
        const buttons = [];
        
        switch (quote.status) {
            case 'draft':
                buttons.push(`
                    <button class="btn btn-sm btn-primary me-1" 
                            data-action="send-quote" 
                            data-quote-id="${quote.id}"
                            data-customer-email="${quote.customer_email || ''}"
                            data-customer-name="${quote.customer_name || ''}"
                            title="Send quote to customer">
                        <i data-feather="send"></i> Send
                    </button>
                `);
                buttons.push(`
                    <button class="btn btn-sm btn-outline-danger" 
                            data-action="mark-lost" 
                            data-quote-id="${quote.id}"
                            title="Mark as lost">
                        <i data-feather="x-circle"></i> Lost
                    </button>
                `);
                break;
                
            case 'sent':
                buttons.push(`
                    <button class="btn btn-sm btn-success me-1" 
                            data-action="accept-quote" 
                            data-quote-id="${quote.id}"
                            title="Client accepted - create booking">
                        <i data-feather="check-circle"></i> Accept
                    </button>
                `);
                buttons.push(`
                    <button class="btn btn-sm btn-outline-danger" 
                            data-action="mark-lost" 
                            data-quote-id="${quote.id}"
                            title="Mark as lost">
                        <i data-feather="x-circle"></i> Lost
                    </button>
                `);
                break;
                
            case 'accepted':
                buttons.push(`
                    <span class="badge bg-success">
                        <i data-feather="check"></i> Accepted
                    </span>
                `);
                break;
                
            case 'lost':
                buttons.push(`
                    <span class="badge bg-secondary">
                        <i data-feather="x"></i> Lost
                    </span>
                `);
                break;
        }
        
        return buttons.join('');
    }
}

// Initialize quote status manager
const quoteStatusManager = new QuoteStatusManager();

// Export for global use
window.quoteStatusManager = quoteStatusManager;
window.QuoteStatusManager = QuoteStatusManager;