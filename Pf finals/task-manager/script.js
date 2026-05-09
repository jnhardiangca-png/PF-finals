// State
let tasks = [];
let categories = ['Work', 'Personal', 'Urgent'];
let currentFilter = '';
let currentSearch = '';
let darkMode = false;

// DOM Elements
const taskForm = document.getElementById('task-form');
const taskInput = document.getElementById('task-input');
const categorySelect = document.getElementById('category-select');
const prioritySelect = document.getElementById('priority-select');
const searchInput = document.getElementById('search-input');
const filterCategory = document.getElementById('filter-category');
const exportBtn = document.getElementById('export-btn');
const taskList = document.getElementById('task-list');
const notification = document.getElementById('notification');
const loading = document.getElementById('loading');
const darkModeToggle = document.getElementById('dark-mode-toggle');

// Initialize
document.addEventListener('DOMContentLoaded', async () => {
    await loadCategories();
    loadFromLocalStorage();
    renderTasks();
    updateCounters();
    populateCategoryFilters();
});

// Event Listeners
taskForm.addEventListener('submit', addTask);
searchInput.addEventListener('input', debouncedSearch);
filterCategory.addEventListener('change', filterTasks);
exportBtn.addEventListener('click', exportTasks);
darkModeToggle.addEventListener('click', toggleDarkMode);

// Functions
async function loadCategories() {
    showLoading(true);
    try {
        const response = await fetch('https://jsonplaceholder.typicode.com/users');
        const users = await response.json();
        categories = users.slice(0, 5).map(user => user.name);
        populateCategorySelect();
        populateCategoryFilters();
    } catch (error) {
        console.error('Error fetching categories:', error);
        showNotification('Failed to load categories. Using defaults.', 'error');
        populateCategorySelect();
        populateCategoryFilters();
    }
    showLoading(false);
}

function populateCategorySelect() {
    categorySelect.innerHTML = '<option value="">Select Category</option>';
    categories.forEach(category => {
        const option = document.createElement('option');
        option.value = category;
        option.textContent = category;
        categorySelect.appendChild(option);
    });
}

function populateCategoryFilters() {
    filterCategory.innerHTML = '<option value="">All Categories</option>';
    categories.forEach(category => {
        const option = document.createElement('option');
        option.value = category;
        option.textContent = category;
        filterCategory.appendChild(option);
    });
}

function addTask(event) {
    event.preventDefault();
    const text = taskInput.value.trim();
    const category = categorySelect.value;
    const priority = prioritySelect.value;
    if (!text) return;

    const task = {
        id: Date.now(),
        text,
        completed: false,
        category,
        priority,
        timer: { duration: 0, remaining: 0, intervalId: null, running: false }
    };
    tasks.push(task);
    taskInput.value = '';
    categorySelect.value = '';
    prioritySelect.value = 'low';
    saveToLocalStorage();
    renderTasks();
    updateCounters();
    showNotification('Task added successfully!');
}

function deleteTask(id) {
    const task = tasks.find(t => t.id === id);
    if (task && task.timer.intervalId) {
        clearInterval(task.timer.intervalId);
    }
    tasks = tasks.filter(t => t.id !== id);
    saveToLocalStorage();
    renderTasks();
    updateCounters();
    showNotification('Task deleted!');
}

function toggleComplete(id) {
    const task = tasks.find(t => t.id === id);
    if (task) {
        task.completed = !task.completed;
        saveToLocalStorage();
        renderTasks();
        updateCounters();
        showNotification(`Task ${task.completed ? 'completed' : 'marked pending'}!`);
    }
}

function editTask(id) {
    const taskElement = document.querySelector(`[data-id="${id}"]`);
    const taskText = taskElement.querySelector('.task-text');
    const currentText = taskText.textContent;
    const input = document.createElement('input');
    input.type = 'text';
    input.value = currentText;
    input.className = 'edit-input';
    taskText.replaceWith(input);
    input.focus();

    input.addEventListener('blur', () => saveEdit(id, input.value));
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') saveEdit(id, input.value);
        if (e.key === 'Escape') cancelEdit(id, currentText);
    });
}

function saveEdit(id, newText) {
    const task = tasks.find(t => t.id === id);
    if (task) {
        task.text = newText.trim() || task.text;
        saveToLocalStorage();
        renderTasks();
        showNotification('Task updated!');
    }
}

function cancelEdit(id, originalText) {
    renderTasks();
}

function filterTasks() {
    currentFilter = filterCategory.value;
    renderTasks();
}

function searchTasks() {
    currentSearch = searchInput.value.toLowerCase();
    renderTasks();
}

function debouncedSearch() {
    clearTimeout(debouncedSearch.timeout);
    debouncedSearch.timeout = setTimeout(searchTasks, 300);
}

function renderTasks() {
    taskList.innerHTML = '';
    const filteredTasks = tasks.filter(task => {
        const matchesFilter = !currentFilter || task.category === currentFilter;
        const matchesSearch = !currentSearch || task.text.toLowerCase().includes(currentSearch);
        return matchesFilter && matchesSearch;
    });

    filteredTasks.forEach(task => {
        const li = document.createElement('li');
        li.className = `task ${task.completed ? 'completed' : ''}`;
        li.setAttribute('data-id', task.id);

        const categoryClass = `category-${task.category.toLowerCase().replace(' ', '-')}`;
        const priorityClass = `priority-${task.priority}`;

        li.innerHTML = `
            <span class="task-text">${task.text}</span>
            ${task.category ? `<span class="task-category ${categoryClass}">${task.category}</span>` : ''}
            <span class="task-priority ${priorityClass}">${task.priority.toUpperCase()}</span>
            <span class="task-timer" id="timer-${task.id}">00:00</span>
            <div class="task-controls">
                <button class="complete-btn">${task.completed ? 'Undo' : 'Complete'}</button>
                <button class="edit-btn">Edit</button>
                <button class="delete-btn">Delete</button>
                <button class="timer-btn">Set Timer</button>
            </div>
            <div class="timer-controls" style="display: none;">
                <input type="number" placeholder="Minutes" id="duration-${task.id}" min="1">
                <button class="start-timer">Start</button>
                <button class="pause-timer">Pause</button>
                <button class="reset-timer">Reset</button>
            </div>
        `;

        // Event listeners for buttons
        li.querySelector('.complete-btn').addEventListener('click', () => toggleComplete(task.id));
        li.querySelector('.edit-btn').addEventListener('click', () => editTask(task.id));
        li.querySelector('.delete-btn').addEventListener('click', () => deleteTask(task.id));
        li.querySelector('.timer-btn').addEventListener('click', () => toggleTimerControls(task.id));

        const startBtn = li.querySelector('.start-timer');
        const pauseBtn = li.querySelector('.pause-timer');
        const resetBtn = li.querySelector('.reset-timer');
        const durationInput = li.querySelector(`#duration-${task.id}`);

        startBtn.addEventListener('click', () => startTimer(task.id, durationInput.value));
        pauseBtn.addEventListener('click', () => pauseTimer(task.id));
        resetBtn.addEventListener('click', () => resetTimer(task.id));

        updateTimerDisplay(task.id);

        taskList.appendChild(li);
    });
}

function toggleTimerControls(id) {
    const controls = document.querySelector(`[data-id="${id}"] .timer-controls`);
    controls.style.display = controls.style.display === 'none' ? 'flex' : 'none';
}

function startTimer(id, duration) {
    const task = tasks.find(t => t.id === id);
    if (!task || task.timer.running) return;

    const minutes = parseInt(duration) || 0;
    if (minutes <= 0) return;

    task.timer.duration = minutes * 60;
    task.timer.remaining = task.timer.duration;
    task.timer.running = true;
    task.timer.intervalId = setInterval(() => {
        task.timer.remaining--;
        updateTimerDisplay(id);
        if (task.timer.remaining <= 0) {
            clearInterval(task.timer.intervalId);
            task.timer.running = false;
            showNotification('Timer finished!');
        }
    }, 1000);
    saveToLocalStorage();
}

function pauseTimer(id) {
    const task = tasks.find(t => t.id === id);
    if (task && task.timer.running) {
        clearInterval(task.timer.intervalId);
        task.timer.running = false;
        saveToLocalStorage();
    }
}

function resetTimer(id) {
    const task = tasks.find(t => t.id === id);
    if (task) {
        clearInterval(task.timer.intervalId);
        task.timer.remaining = task.timer.duration;
        task.timer.running = false;
        updateTimerDisplay(id);
        saveToLocalStorage();
    }
}

function updateTimerDisplay(id) {
    const task = tasks.find(t => t.id === id);
    if (task) {
        const minutes = Math.floor(task.timer.remaining / 60);
        const seconds = task.timer.remaining % 60;
        const display = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        const timerElement = document.getElementById(`timer-${id}`);
        if (timerElement) timerElement.textContent = display;
    }
}

function updateCounters() {
    const total = tasks.length;
    const completed = tasks.filter(t => t.completed).length;
    const pending = total - completed;
    document.getElementById('total-count').textContent = `Total: ${total}`;
    document.getElementById('completed-count').textContent = `Completed: ${completed}`;
    document.getElementById('pending-count').textContent = `Pending: ${pending}`;
}

function showNotification(message, type = 'success') {
    notification.textContent = message;
    notification.className = `notification ${type}`;
    notification.classList.remove('hidden');
    setTimeout(() => notification.classList.add('hidden'), 3000);
}

function showLoading(show) {
    loading.classList.toggle('hidden', !show);
}

function saveToLocalStorage() {
    const data = {
        tasks,
        darkMode
    };
    localStorage.setItem('taskManager', JSON.stringify(data));
}

function loadFromLocalStorage() {
    const data = localStorage.getItem('taskManager');
    if (data) {
        const parsed = JSON.parse(data);
        tasks = parsed.tasks || [];
        darkMode = parsed.darkMode || false;
        if (darkMode) document.body.classList.add('dark-mode');
    }
}

function exportTasks() {
    const dataStr = JSON.stringify(tasks, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    const exportFileDefaultName = 'tasks.json';
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
    showNotification('Tasks exported!');
}

function toggleDarkMode() {
    darkMode = !darkMode;
    document.body.classList.toggle('dark-mode', darkMode);
    saveToLocalStorage();
}