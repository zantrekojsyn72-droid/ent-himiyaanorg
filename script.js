// 1. Импорты из Firebase SDK
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.0/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.7.0/firebase-auth.js";
import { getFirestore, doc, setDoc, getDoc, updateDoc } from "https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore.js";

// 2. ТВОЯ реальная конфигурация Firebase (уже вставлена!)
const firebaseConfig = {
  apiKey: "AIzaSyBldsauwYpaRas28xh6CpUTi5r--_Q1WVs",
  authDomain: "ent-himiyaanorg.firebaseapp.com",
  projectId: "ent-himiyaanorg",
  storageBucket: "ent-himiyaanorg.firebasestorage.app",
  messagingSenderId: "698482182906",
  appId: "1:698482182906:web:fb848e17702d4511045743",
  measurementId: "G-PNT10L8DF5"
};

// 3. Инициализация Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// Глобальные переменные
let currentUser = null;
let currentLanguage = 'kk';
let currentMode = 'training';
let currentTopic = null;
let currentQuestionIndex = 0;
let userAnswers = [];
let currentMistakes = [];
let answered = {}; // проверенные ответы: номер вопроса -> выбранный вариант

// Делаем функции доступными для кнопок в HTML
window.setLanguage = setLanguage;
window.showRegister = showRegister;
window.showLogin = showLogin;
window.register = register;
window.login = login;
window.logout = logout;
window.startMode = startMode;
window.backToMenu = backToMenu;
window.checkAnswer = checkAnswer;
window.nextQuestion = nextQuestion;
window.prevQuestion = prevQuestion;

// Установка языка
function setLanguage(lang) {
    currentLanguage = lang;
    document.querySelectorAll('.lang-btn').forEach(btn => btn.classList.remove('active'));
    event.target.classList.add('active');
    localStorage.setItem('language', lang);
}

// Показать форму регистрации
function showRegister() {
    document.getElementById('loginForm').style.display = 'none';
    document.getElementById('registerForm').style.display = 'block';
}

// Показать форму входа
function showLogin() {
    document.getElementById('loginForm').style.display = 'block';
    document.getElementById('registerForm').style.display = 'none';
}

// Регистрация
async function register() {
    const email = document.getElementById('regEmail').value;
    const password = document.getElementById('regPassword').value;
    const passwordConfirm = document.getElementById('regPasswordConfirm').value;
    
    if (password !== passwordConfirm) {
        alert('Құпия сөздер сәйкес келмейді');
        return;
    }
    
    try {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;
        
        // Создаем документ пользователя в базе данных
        await setDoc(doc(db, "users", user.uid), {
            email: email,
            progress: {},
            mistakes: [],
            stats: { totalAnswered: 0, correctAnswers: 0 },
            createdAt: new Date().toISOString()
        });
        
        showScreen('menuScreen');
        loadUserData();
    } catch (error) {
        alert('Қате: ' + error.message);
    }
}

// Вход
async function login() {
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;
    
    try {
        await signInWithEmailAndPassword(auth, email, password);
        showScreen('menuScreen');
        loadUserData();
    } catch (error) {
        alert('Қате: ' + error.message);
    }
}

// Выход
async function logout() {
    await signOut(auth);
    currentUser = null;
    showScreen('authScreen');
}

// Переключение экранов
function showScreen(screenId) {
    document.querySelectorAll('.screen').forEach(screen => screen.classList.remove('active'));
    document.getElementById(screenId).classList.add('active');
}

// Пустой прогресс (для нового пользователя или если база недоступна)
function emptyData() {
    return { progress: {}, mistakes: [], stats: { totalAnswered: 0, correctAnswers: 0 } };
}

// Загрузка данных пользователя
async function loadUserData() {
    // Темы показываем сразу, не дожидаясь ответа базы
    const empty = emptyData();
    updateStats(empty.stats, empty.progress);
    renderTopics(empty.progress);

    if (!currentUser) return;

    try {
        const userDoc = await getDoc(doc(db, "users", currentUser.uid));
        if (userDoc.exists()) {
            const data = { ...emptyData(), ...userDoc.data() };
            updateStats(data.stats, data.progress);
            renderTopics(data.progress);
        }
    } catch (error) {
        console.error('Firestore:', error);
    }
}

// Обновление статистики
function updateStats(stats, progress) {
    const totalQuestions = questionsData.topics.reduce((sum, topic) => sum + topic.questions.length, 0);
    document.getElementById('totalQuestionsCount').textContent = totalQuestions;
    
    const completedCount = Object.values(progress).reduce((sum, topicProgress) => sum + (topicProgress.completed || 0), 0);
    document.getElementById('completedCount').textContent = completedCount;
    
    const accuracy = stats.totalAnswered > 0 
        ? Math.round((stats.correctAnswers / stats.totalAnswered) * 100)
        : 0;
    document.getElementById('accuracyPercent').textContent = accuracy + '%';
}

// Отрисовка тем
function renderTopics(progress) {
    const topicsList = document.getElementById('topicsList');
    topicsList.innerHTML = '';
    
    questionsData.topics.forEach(topic => {
        const topicProgress = progress[topic.id] || { completed: 0 };
        const totalQuestions = topic.questions.length;
        const completed = topicProgress.completed || 0;
        
        const topicDiv = document.createElement('div');
        topicDiv.className = 'topic-item';
        topicDiv.onclick = () => selectTopic(topic.id);
        
        topicDiv.innerHTML = `
            <span>${topic.name[currentLanguage]}</span>
            <span class="topic-progress">${completed}/${totalQuestions}</span>
        `;
        
        topicsList.appendChild(topicDiv);
    });
}

// Галочка на выбранном режиме и его название над вопросом
function setMode(mode) {
    currentMode = mode;
    document.querySelectorAll('.mode-card').forEach(card => {
        card.classList.toggle('active', card.dataset.mode === mode);
    });
    const title = document.querySelector(`.mode-card[data-mode="${mode}"] h3`).textContent;
    document.getElementById('modeLabel').textContent = '✓ ' + title;
}

// Выбор режима
function startMode(mode) {
    setMode(mode);
    currentTopic = null;
    
    if (mode === 'mistakes') {
        loadMistakes();
    }
}

// Выбор темы
function selectTopic(topicId) {
    // по теме нельзя идти в режиме ошибок
    setMode(currentMode === 'mistakes' ? 'training' : currentMode);
    currentTopic = topicId;
    currentQuestionIndex = 0;
    userAnswers = [];
    answered = {};
    
    showScreen('quizScreen');
    loadQuestion();
}

// Загрузка вопроса
function loadQuestion() {
    const topic = questionsData.topics.find(t => t.id === currentTopic);
    if (!topic) return;
    
    const question = topic.questions[currentQuestionIndex];
    if (!question) return;
    
    document.getElementById('currentQuestion').textContent = currentQuestionIndex + 1;
    document.getElementById('totalQuestions').textContent = topic.questions.length;
    document.getElementById('questionText').textContent = question.question[currentLanguage];
    
    const answersContainer = document.getElementById('answersContainer');
    answersContainer.innerHTML = '';
    
    question.answers.forEach((answer, index) => {
        const answerDiv = document.createElement('div');
        answerDiv.className = 'answer-option';
        answerDiv.textContent = answer[currentLanguage];
        answerDiv.onclick = () => selectAnswer(index);
        answersContainer.appendChild(answerDiv);
    });
    
    showState(question);
}

// Загрузка вопроса из ошибок
function loadMistakeQuestion() {
    if (currentQuestionIndex >= currentMistakes.length) {
        showResults();
        return;
    }
    
    const mistakeId = currentMistakes[currentQuestionIndex];
    const [topicIdStr, questionIdStr] = mistakeId.split('_');
    const topicId = parseInt(topicIdStr);
    const questionId = parseInt(questionIdStr);
    
    const topic = questionsData.topics.find(t => t.id === topicId);
    if (!topic) {
        currentQuestionIndex++;
        loadMistakeQuestion();
        return;
    }
    
    const question = topic.questions.find(q => q.id === questionId);
    if (!question) {
        currentQuestionIndex++;
        loadMistakeQuestion();
        return;
    }
    
    document.getElementById('currentQuestion').textContent = currentQuestionIndex + 1;
    document.getElementById('totalQuestions').textContent = currentMistakes.length;
    document.getElementById('questionText').textContent = question.question[currentLanguage];
    
    const answersContainer = document.getElementById('answersContainer');
    answersContainer.innerHTML = '';
    
    question.answers.forEach((answer, index) => {
        const answerDiv = document.createElement('div');
        answerDiv.className = 'answer-option';
        answerDiv.textContent = answer[currentLanguage];
        answerDiv.onclick = () => selectAnswer(index);
        answersContainer.appendChild(answerDiv);
    });
    
    showState(question);
}

// Кнопки перехода и уже проверенный ответ
function showState(question) {
    const total = currentTopic === 'mistakes'
        ? currentMistakes.length
        : questionsData.topics.find(t => t.id === currentTopic).questions.length;
    const saved = answered[currentQuestionIndex];
    
    document.getElementById('prevBtn').disabled = currentQuestionIndex === 0;
    document.getElementById('nextBtn').textContent = currentQuestionIndex === total - 1 ? 'Аяқтау' : 'Келесі →';
    document.getElementById('checkBtn').style.display = saved === undefined ? 'block' : 'none';
    if (saved !== undefined) markAnswers(question, saved);
}

// Подсветка правильного и неправильного ответа
function markAnswers(question, selectedIndex) {
    document.querySelectorAll('.answer-option').forEach((el, i) => {
        if (question.answers[i].correct) {
            el.classList.add('correct');
        } else if (i === selectedIndex) {
            el.classList.add('incorrect');
        }
        el.onclick = null;
    });
}

// Предыдущий вопрос
function prevQuestion() {
    if (currentQuestionIndex === 0) return;
    currentQuestionIndex--;
    if (currentTopic === 'mistakes') loadMistakeQuestion();
    else loadQuestion();
}

// Выбор ответа
function selectAnswer(index) {
    document.querySelectorAll('.answer-option').forEach((el, i) => {
        el.classList.toggle('selected', i === index);
    });
}

// Проверка ответа
async function checkAnswer() {
    const selectedAnswer = document.querySelector('.answer-option.selected');
    if (!selectedAnswer) {
        alert('Жауапты таңдаңыз');
        return;
    }
    
    const selectedIndex = Array.from(document.querySelectorAll('.answer-option')).indexOf(selectedAnswer);
    
    let question;
    if (currentTopic === 'mistakes') {
        const mistakeId = currentMistakes[currentQuestionIndex];
        const [topicIdStr, questionIdStr] = mistakeId.split('_');
        const topic = questionsData.topics.find(t => t.id === parseInt(topicIdStr));
        question = topic.questions.find(q => q.id === parseInt(questionIdStr));
    } else {
        const topic = questionsData.topics.find(t => t.id === currentTopic);
        question = topic.questions[currentQuestionIndex];
    }
    
    const isCorrect = question.answers[selectedIndex].correct;
    
    answered[currentQuestionIndex] = selectedIndex;
    markAnswers(question, selectedIndex);
    
    userAnswers.push({
        questionId: question.id,
        topicId: currentTopic === 'mistakes' ? parseInt(currentMistakes[currentQuestionIndex].split('_')[0]) : currentTopic,
        correct: isCorrect
    });
    
    document.getElementById('checkBtn').style.display = 'none';

    await updateUserStats(isCorrect, question.id, currentTopic === 'mistakes' ? parseInt(currentMistakes[currentQuestionIndex].split('_')[0]) : currentTopic);
}

// Обновление статистики пользователя
async function updateUserStats(isCorrect, questionId, topicId) {
    if (!currentUser) return;
    
    const userRef = doc(db, "users", currentUser.uid);
    try {
    const userDoc = await getDoc(userRef);
    const data = { ...emptyData(), ...(userDoc.exists() ? userDoc.data() : {}) };
    
    data.stats.totalAnswered++;
    if (isCorrect) data.stats.correctAnswers++;
    
    if (!data.progress[topicId]) {
        data.progress[topicId] = { completed: 0, questions: {} };
    }
    
    if (!data.progress[topicId].questions[questionId]) {
        data.progress[topicId].completed++;
    }
    data.progress[topicId].questions[questionId] = true;
    
    const mistakeKey = `${topicId}_${questionId}`;
    if (!isCorrect) {
        if (!data.mistakes.includes(mistakeKey)) {
            data.mistakes.push(mistakeKey);
        }
    } else {
        data.mistakes = data.mistakes.filter(m => m !== mistakeKey);
    }
    
    await setDoc(userRef, {
        stats: data.stats,
        progress: data.progress,
        mistakes: data.mistakes
    }, { merge: true });
    } catch (error) {
        console.error('Firestore:', error);
    }
}

// Следующий вопрос
function nextQuestion() {
    if (currentTopic === 'mistakes') {
        currentQuestionIndex++;
        loadMistakeQuestion();
    } else {
        const topic = questionsData.topics.find(t => t.id === currentTopic);
        if (!topic) return;
        
        currentQuestionIndex++;
        
        if (currentQuestionIndex >= topic.questions.length) {
            showResults();
        } else {
            loadQuestion();
        }
    }
}

// Загрузка ошибок
async function loadMistakes() {
    if (!currentUser) return;
    
    let data = emptyData();
    try {
        const userDoc = await getDoc(doc(db, "users", currentUser.uid));
        if (userDoc.exists()) data = { ...data, ...userDoc.data() };
    } catch (error) {
        alert('Қате: ' + error.message);
        return;
    }
    
    if (!data.mistakes || data.mistakes.length === 0) {
        alert('Қателер жоқ');
        setMode('training');
        backToMenu();
        return;
    }
    
    currentTopic = 'mistakes';
    currentQuestionIndex = 0;
    userAnswers = [];
    currentMistakes = data.mistakes;
    answered = {};
    
    showScreen('quizScreen');
    loadMistakeQuestion();
}

// Возврат в меню
function backToMenu() {
    showScreen('menuScreen');
    loadUserData();
}

// Показ результатов
function showResults() {
    const correct = userAnswers.filter(a => a.correct).length;
    const incorrect = userAnswers.length - correct;
    const score = userAnswers.length > 0 ? Math.round((correct / userAnswers.length) * 100) : 0;
    
    document.getElementById('correctCount').textContent = correct;
    document.getElementById('incorrectCount').textContent = incorrect;
    document.getElementById('scorePercent').textContent = score + '%';
    
    showScreen('resultsScreen');
}

// Следим за состоянием авторизации
onAuthStateChanged(auth, (user) => {
    if (user) {
        currentUser = user;
        showScreen('menuScreen');
        loadUserData();
    } else {
        currentUser = null;
        showScreen('authScreen');
    }
});
