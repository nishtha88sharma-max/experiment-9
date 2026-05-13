const API_URL = '/api/books';
const AUTH_URL = '/api/auth';

// DOM Elements
const bookForm = document.getElementById('book-form');
const formTitle = document.getElementById('form-title');
const submitBtn = document.getElementById('submit-btn');
const cancelBtn = document.getElementById('cancel-btn');
const booksGrid = document.getElementById('books-grid');
const emptyState = document.getElementById('empty-state');
const searchInput = document.getElementById('search-input');

// Auth DOM Elements
const guestView = document.getElementById('guest-view');
const userView = document.getElementById('user-view');
const usernameDisplay = document.getElementById('username-display');
const showLoginBtn = document.getElementById('show-login-btn');
const showRegisterBtn = document.getElementById('show-register-btn');
const logoutBtn = document.getElementById('logout-btn');
const authModal = document.getElementById('auth-modal');
const authForm = document.getElementById('auth-form');
const authTitle = document.getElementById('auth-title');
const authUsernameInput = document.getElementById('auth-username');
const authPasswordInput = document.getElementById('auth-password');
const closeModal = document.getElementById('close-modal');
const formSection = document.querySelector('.form-section');

// Form Inputs
const idInput = document.getElementById('book-id');
const titleInput = document.getElementById('title');
const authorInput = document.getElementById('author');
const yearInput = document.getElementById('year');

// State
let isEditing = false;
let allBooks = [];
let currentUser = {
  token: localStorage.getItem('token'),
  username: localStorage.getItem('username')
};

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  updateAuthState();
  fetchBooks();
});

// Event Listeners
bookForm.addEventListener('submit', handleFormSubmit);
cancelBtn.addEventListener('click', resetForm);
searchInput.addEventListener('input', handleSearch);

// Auth Event Listeners
showLoginBtn.addEventListener('click', () => openAuthModal('login'));
showRegisterBtn.addEventListener('click', () => openAuthModal('register'));
closeModal.addEventListener('click', () => authModal.classList.add('hidden'));
authForm.addEventListener('submit', handleAuthSubmit);
logoutBtn.addEventListener('click', logout);

// --- Auth Functions ---

function updateAuthState() {
  if (currentUser.token) {
    guestView.classList.add('hidden');
    userView.classList.remove('hidden');
    usernameDisplay.textContent = `Hi, ${currentUser.username}`;
    formSection.classList.remove('hidden');
  } else {
    guestView.classList.remove('hidden');
    userView.classList.add('hidden');
    formSection.classList.add('hidden');
  }
}

function openAuthModal(mode) {
  authTitle.textContent = mode === 'login' ? 'Login' : 'Register';
  authForm.dataset.mode = mode;
  authModal.classList.remove('hidden');
  authUsernameInput.focus();
}

async function handleAuthSubmit(e) {
  e.preventDefault();
  const mode = authForm.dataset.mode;
  const username = authUsernameInput.value.trim();
  const password = authPasswordInput.value.trim();

  try {
    const response = await fetch(`${AUTH_URL}/${mode}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });

    const data = await response.json();

    if (!response.ok) throw new Error(data.message || 'Authentication failed');

    if (mode === 'login') {
      currentUser.token = data.token;
      currentUser.username = data.username;
      localStorage.setItem('token', data.token);
      localStorage.setItem('username', data.username);
      showToast('Logged in successfully!');
      authModal.classList.add('hidden');
      updateAuthState();
      fetchBooks(); // Re-fetch to show edit/delete buttons
    } else {
      showToast('Registered successfully! You can now log in.');
      openAuthModal('login');
    }
    
    authForm.reset();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

function logout() {
  currentUser.token = null;
  currentUser.username = null;
  localStorage.removeItem('token');
  localStorage.removeItem('username');
  showToast('Logged out');
  updateAuthState();
  fetchBooks(); // Re-fetch to hide edit/delete buttons
}

// --- API Functions ---

// Fetch all books
async function fetchBooks() {
  try {
    const response = await fetch(API_URL);
    if (!response.ok) throw new Error('Failed to fetch books');
    
    allBooks = await response.json();
    renderBooks(allBooks);
  } catch (error) {
    console.error('Error fetching books:', error);
    showToast('Failed to load books', 'error');
  }
}

// Render books to the DOM
function renderBooks(booksToRender) {
  booksGrid.innerHTML = '';
  
  if (booksToRender.length === 0) {
    emptyState.classList.remove('hidden');
  } else {
    emptyState.classList.add('hidden');
    
    booksToRender.forEach((book, index) => {
      const card = document.createElement('div');
      card.className = 'book-card fade-in';
      card.style.animationDelay = `${index * 0.05}s`;
      
      const actionsHTML = currentUser.token ? `
        <div class="book-actions">
          <button class="action-btn edit-btn" onclick="editBook('${book._id}')" title="Edit">
            <i class='bx bx-edit-alt'></i>
          </button>
          <button class="action-btn delete-btn" onclick="deleteBook('${book._id}')" title="Delete">
            <i class='bx bx-trash'></i>
          </button>
        </div>
      ` : '';

      card.innerHTML = `
        <div class="book-info">
          <h3>${escapeHTML(book.title)}</h3>
          <div class="author"><i class='bx bx-user'></i> ${escapeHTML(book.author)}</div>
          <div class="year"><i class='bx bx-calendar'></i> ${book.year}</div>
        </div>
        ${actionsHTML}
      `;
      
      booksGrid.appendChild(card);
    });
  }
}

// Handle Form Submit (Add or Update)
async function handleFormSubmit(e) {
  e.preventDefault();
  
  const bookData = {
    title: titleInput.value.trim(),
    author: authorInput.value.trim(),
    year: parseInt(yearInput.value, 10)
  };
  
  if (isEditing) {
    await updateBook(idInput.value, bookData);
  } else {
    await addBook(bookData);
  }
}

// Add new book
async function addBook(bookData) {
  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${currentUser.token}`
      },
      body: JSON.stringify(bookData)
    });
    
    if (!response.ok) throw new Error('Failed to add book');
    
    const newBook = await response.json();
    allBooks.push(newBook);
    
    handleSearch();
    resetForm();
    showToast('Book added successfully!', 'success');
  } catch (error) {
    console.error('Error adding book:', error);
    showToast('Failed to add book', 'error');
  }
}

// Update existing book
async function updateBook(id, bookData) {
  try {
    const response = await fetch(`${API_URL}/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${currentUser.token}`
      },
      body: JSON.stringify(bookData)
    });
    
    if (!response.ok) throw new Error('Failed to update book');
    
    const updatedBook = await response.json();
    
    const index = allBooks.findIndex(b => b._id === id);
    if (index !== -1) {
      allBooks[index] = updatedBook;
    }
    
    handleSearch();
    resetForm();
    showToast('Book updated successfully!', 'success');
  } catch (error) {
    console.error('Error updating book:', error);
    showToast('Failed to update book', 'error');
  }
}

// Delete book
async function deleteBook(id) {
  if (!confirm('Are you sure you want to delete this book?')) return;

  try {
    const response = await fetch(`${API_URL}/${id}`, {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${currentUser.token}`
      }
    });
    
    if (!response.ok) throw new Error('Failed to delete book');
    
    allBooks = allBooks.filter(b => b._id !== id);
    handleSearch();
    showToast('Book deleted', 'success');
    
    if (isEditing && idInput.value === id) {
      resetForm();
    }
  } catch (error) {
    console.error('Error deleting book:', error);
    showToast('Failed to delete book', 'error');
  }
}

// Populate form for editing
window.editBook = function(id) {
  const book = allBooks.find(b => b._id === id);
  if (!book) return;
  
  isEditing = true;
  idInput.value = book._id;
  titleInput.value = book.title;
  authorInput.value = book.author;
  yearInput.value = book.year;
  
  formTitle.textContent = 'Edit Book';
  submitBtn.innerHTML = `<span>Update Book</span><i class='bx bx-check'></i>`;
  cancelBtn.classList.remove('hidden');
  
  if (window.innerWidth < 992) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  
  titleInput.focus();
};

// Reset Form
function resetForm() {
  isEditing = false;
  bookForm.reset();
  idInput.value = '';
  
  formTitle.textContent = 'Add New Book';
  submitBtn.innerHTML = `<span>Add Book</span><i class='bx bx-plus-circle'></i>`;
  cancelBtn.classList.add('hidden');
}

// Handle Search
function handleSearch() {
  const query = searchInput.value.toLowerCase().trim();
  
  if (query === '') {
    renderBooks(allBooks);
    return;
  }
  
  const filteredBooks = allBooks.filter(book => 
    book.title.toLowerCase().includes(query) || 
    book.author.toLowerCase().includes(query) ||
    book.year.toString().includes(query)
  );
  
  renderBooks(filteredBooks);
}

// Simple Toast Notification
function showToast(message, type = 'success') {
  const toast = document.createElement('div');
  toast.style.position = 'fixed';
  toast.style.bottom = '20px';
  toast.style.right = '20px';
  toast.style.padding = '12px 24px';
  toast.style.borderRadius = '8px';
  toast.style.background = type === 'success' ? '#10b981' : '#ef4444';
  toast.style.color = 'white';
  toast.style.fontWeight = '500';
  toast.style.boxShadow = '0 4px 12px rgba(0,0,0,0.15)';
  toast.style.zIndex = '3000';
  toast.style.animation = 'fadeInUp 0.3s ease-out';
  toast.textContent = message;
  
  document.body.appendChild(toast);
  
  setTimeout(() => {
    toast.style.animation = 'fadeOutDown 0.3s ease-in forwards';
    setTimeout(() => {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 300);
  }, 3000);
}

// Helper to prevent XSS
function escapeHTML(str) {
  const p = document.createElement('p');
  p.appendChild(document.createTextNode(str));
  return p.innerHTML;
}

// Additional animation keyframes
const style = document.createElement('style');
style.textContent = `
  @keyframes fadeInUp {
    from { opacity: 0; transform: translateY(20px); }
    to { opacity: 1; transform: translateY(0); }
  }
  @keyframes fadeOutDown {
    from { opacity: 1; transform: translateY(0); }
    to { opacity: 0; transform: translateY(20px); }
  }
`;
document.head.appendChild(style);
