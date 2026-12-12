import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.0/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged } 
    from "https://www.gstatic.com/firebasejs/10.7.0/firebase-auth.js";
import { getFirestore, doc, setDoc, getDoc, updateDoc } 
    from "https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore.js";
// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyBldsauwYpaRas28xh6CpUTi5r--_Q1WVs",
  authDomain: "ent-himiyaanorg.firebaseapp.com",
  projectId: "ent-himiyaanorg",
  storageBucket: "ent-himiyaanorg.firebasestorage.app",
  messagingSenderId: "698482182906",
  appId: "1:698482182906:web:629750c08772317a045743",
  measurementId: "G-TRQ18KWCM7"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
const firebaseConfig = {
    apiKey: "ТВОЙ_API_KEY",
    authDomain: "ТВОЙ_PROJECT.firebaseapp.com",
    projectId: "ТВОЙ_PROJECT_ID",
    storageBucket: "ТВОЙ_PROJECT.appspot.com",
    messagingSenderId: "ТВОЙ_SENDER_ID",
    appId: "ТВОЙ_APP_ID"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// Глобальные переменные
let currentUser = null;
let currentLanguage = 'kk';
let currentMode = null;
let currentTopic = null;
let currentQuestionIndex = 0;
let userAnswers = [];

// Делаем функции доступными из HTML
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

// Загрузка данных пользователя
async function loadUserData() {
    if (!currentUser) return;
    
    const userDoc = await getDoc(doc(db, "users", currentUser.uid));
    if (userDoc.exists()) {
        const data = userDoc.data();
        updateStats(data.stats, data.progress);
        renderTopics(data.progress);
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

// Выбор режима
function startMode(mode) {
    currentMode = mode;
    currentTopic = null;
    
    if (mode === 'mistakes') {
        loadMistakes();
    }
}

// Выбор темы
function selectTopic(topicId) {
    currentTopic = topicId;
    currentQuestionIndex = 0;
    userAnswers = [];
    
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
    
    document.getElementById('checkBtn').style.display = 'block';
    document.getElementById('nextBtn').style.display = 'none';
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
    const topic = questionsData.topics.find(t => t.id === currentTopic);
    const question = topic.questions[currentQuestionIndex];
    const isCorrect = question.answers[selectedIndex].correct;
    
    document.querySelectorAll('.answer-option').forEach((el, i) => {
        if (question.answers[i].correct) {
            el.classList.add('correct');
        } else if (i === selectedIndex && !isCorrect) {
            el.classList.add('incorrect');
        }
        el.onclick = null;
    });
    
    userAnswers.push({
        questionId: question.id,
        topicId: currentTopic,
        correct: isCorrect
    });
    
    await updateUserStats(isCorrect, question.id, currentTopic);
    
    document.getElementById('checkBtn').style.display = 'none';
    document.getElementById('nextBtn').style.display = 'block';
}

// Обновление статистики пользователя
async function updateUserStats(isCorrect, questionId, topicId) {
    if (!currentUser) return;
    
    const userRef = doc(db, "users", currentUser.uid);
    const userDoc = await getDoc(userRef);
    const data = userDoc.data();
    
    data.stats.totalAnswered++;
    if (isCorrect) data.stats.correctAnswers++;
    
    if (!data.progress[topicId]) {
        data.progress[topicId] = { completed: 0, questions: {} };
    }
    
    if (!data.progress[topicId].questions[questionId]) {
        data.progress[topicId].completed++;
    }
    data.progress[topicId].questions[questionId] = true;
    
    if (!isCorrect) {
        if (!data.mistakes.includes(`${topicId}_${questionId}`)) {
            data.mistakes.push(`${topicId}_${questionId}`);
        }
    } else {
        data.mistakes = data.mistakes.filter(m => m !== `${topicId}_${questionId}`);
    }
    
    await updateDoc(userRef, {
        stats: data.stats,
        progress: data.progress,
        mistakes: data.mistakes
    });
}

// Следующий вопрос
function nextQuestion() {
    const topic = questionsData.topics.find(t => t.id === currentTopic);
    if (!topic) return;
    
    currentQuestionIndex++;
    
    if (currentQuestionIndex >= topic.questions.length) {
        showResults();
    } else {
        loadQuestion();
    }
}

// Загрузка ошибок
async function loadMistakes() {
    if (!currentUser) return;
    
    const userDoc = await getDoc(doc(db, "users", currentUser.uid));
    const data = userDoc.data();
    
    if (!data.mistakes || data.mistakes.length === 0) {
        alert('Қателер жоқ');
        return;
    }
    
    currentTopic = 'mistakes';
    currentQuestionIndex = 0;
    userAnswers = [];
    
    showScreen('quizScreen');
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
    const score = Math.round((correct / userAnswers.length) * 100);
    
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
