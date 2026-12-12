// script.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.0/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged } 
    from "https://www.gstatic.com/firebasejs/10.7.0/firebase-auth.js";
import { getFirestore, doc, setDoc, getDoc, updateDoc } 
    from "https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore.js";

// Firebase конфигурация (замените на вашу)
const firebaseConfig = {
    apiKey: "YOUR_API_KEY",
    authDomain: "YOUR_PROJECT.firebaseapp.com",
    projectId: "YOUR_PROJECT_ID",
    storageBucket: "YOUR_PROJECT.appspot.com",
    messagingSenderId: "YOUR_SENDER_ID",
    appId: "YOUR_APP_ID"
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
let timerInterval = null;
let timeLeft = 600; // 10 минут для экзамена

// Переводы
const translations = {
    kk: {
        login: "Кіру",
        loginBtn: "Кіру",
        register: "Тіркелу",
        registerBtn: "Тіркелу",
        noAccount: "Аккаунт жоқ па?",
        hasAccount: "Аккаунт бар ма?",
        welcome: "Қош келдіңіз",
        logout: "Шығу",
        totalQuestions: "Барлық сұрақтар",
        completed: "Аяқталған",
        accuracy: "Дұрыс жауаптар",
        selectMode: "Режимді таңдаңыз",
        training: "Жаттығу",
        trainingDesc: "Сұрақтарды таңдап, жауаптарды бірден көру",
        exam: "Емтихан",
        examDesc: "Уақыт шектеулі, нәтиже соңында көрсетіледі",
        mistakes: "Қателермен жұмыс",
        mistakesDesc: "Бұрын қате жауап берген сұрақтар",
        selectTopic: "Тақырыпты таңдаңыз",
        back: "Артқа",
        check: "Тексеру",
        next: "Келесі",
        results: "Нәтижелер",
        correct: "Дұрыс",
        incorrect: "Қате",
        score: "Ұпай",
        toMenu: "Мәзірге"
    },
    ru: {
        login: "Вход",
        loginBtn: "Войти",
        register: "Регистрация",
        registerBtn: "Зарегистрироваться",
        noAccount: "Нет аккаунта?",
        hasAccount: "Уже есть аккаунт?",
        welcome: "Добро пожаловать",
        logout: "Выйти",
        totalQuestions: "Всего вопросов",
        completed: "Завершено",
        accuracy: "Правильных ответов",
        selectMode: "Выберите режим",
        training: "Тренировка",
        trainingDesc: "Выбирайте вопросы и сразу видите ответы",
        exam: "Экзамен",
        examDesc: "Ограниченное время, результат в конце",
        mistakes: "Работа над ошибками",
        mistakesDesc: "Вопросы, на которые вы отвечали неправильно",
        selectTopic: "Выберите тему",
        back: "Назад",
        check: "Проверить",
        next: "Далее",
        results: "Результаты",
        correct: "Правильно",
        incorrect: "Неправильно",
        score: "Оценка",
        toMenu: "В меню"
    }
};

// Установка языка
function setLanguage(lang) {
    currentLanguage = lang;
    document.querySelectorAll('.lang-btn').forEach(btn => btn.classList.remove('active'));
    event.target.classList.add('active');
    
    document.querySelectorAll('[data-translate]').forEach(el => {
        const key = el.getAttribute('data-translate');
        if (translations[lang][key]) {
            el.textContent = translations[lang][key];
        }
    });
    
    localStorage.setItem('language', lang);
}

// Переключение экранов
function showScreen(screenId) {
    document.querySelectorAll('.screen').forEach(screen => screen.classList.remove('active'));
    document.getElementById(screenId).classList.add('active');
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
        alert(currentLanguage === 'kk' ? 'Құпия сөздер сәйкес келмейді' : 'Пароли не совпадают');
        return;
    }
    
    try {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;
        
        // Создаем документ пользователя
        await setDoc(doc(db, "users", user.uid), {
            email: email,
            progress: {},
            mistakes: [],
            stats: {
                totalAnswered: 0,
                correctAnswers: 0
            },
            createdAt: new Date().toISOString()
        });
        
        showScreen('menuScreen');
        loadUserData();
    } catch (error) {
        alert(currentLanguage === 'kk' ? 'Қате: ' + error.message : 'Ошибка: ' + error.message);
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
        alert(currentLanguage === 'kk' ? 'Қате: ' + error.message : 'Ошибка: ' + error.message);
    }
}

// Выход
async function logout() {
    await signOut(auth);
    currentUser = null;
    showScreen('authScreen');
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
    
    const completedCount = Object.values(progress).reduce((sum, topicProgress) => sum + topicProgress.completed, 0);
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
    } else {
        showScreen('menuScreen');
    }
}

// Выбор темы
function selectTopic(topicId) {
    currentTopic = topicId;
    currentQuestionIndex = 0;
    userAnswers = [];
    
    const topic = questionsData.topics.find(t => t.id === topicId);
    if (!topic) return;
    
    showScreen('quizScreen');
    loadQuestion();
    
    if (currentMode === 'exam') {
        startTimer();
    }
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
        alert(currentLanguage === 'kk' ? 'Жауапты таңдаңыз' : 'Выберите ответ');
        return;
    }
    
    const selectedIndex = Array.from(document.querySelectorAll('.answer-option')).indexOf(selectedAnswer);
    const topic = questionsData.topics.find(t => t.id === currentTopic);
    const question = topic.questions[currentQuestionIndex];
    const isCorrect = question.answers[selectedIndex].correct;
    
    // Показываем правильный/неправильный ответ
    document.querySelectorAll('.answer-option').forEach((el, i) => {
        if (question.answers[i].correct) {
            el.classList.add('correct');
        } else if (i === selectedIndex && !isCorrect) {
            el.classList.add('incorrect');
        }
        el.onclick = null;
    });
    
    // Сохраняем результат
    userAnswers.push({
        questionId: question.id,
        topicId: currentTopic,
        correct: isCorrect
    });
    
    // Обновляем статистику пользователя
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
    
    // Обновляем общую статистику
    data.stats.totalAnswered++;
    if (isCorrect) data.stats.correctAnswers++;
    
    // Обновляем прогресс по теме
    if (!data.progress[topicId]) {
        data.progress[topicId] = { completed: 0, questions: {} };
    }
    
    if (!data.progress[topicId].questions[questionId]) {
        data.progress[topicId].completed++;
    }
    data.progress[topicId].questions[questionId] = true;
    
    // Добавляем в ошибки если неправильно
    if (!isCorrect) {
        if (!data.mistakes.includes(`${topicId}_${questionId}`)) {
            data.mistakes.push(`${topicId}_${questionId}`);
        }
    } else {
        // Удаляем из ошибок если правильно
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
        alert(currentLanguage === 'kk' ? 'Қателер жоқ' : 'Нет ошибок');
        return;
    }
    
    // Создаем виртуальную тему с ошибками
    currentTopic = 'mistakes';
    currentQuestionIndex = 0;
    userAnswers = [];
    
    showScreen('quizScreen');
    loadMistakeQuestion(data.mistakes);
}

// Загрузка вопроса из ошибок
function loadMistakeQuestion(mistakes) {
    if (currentQuestionIndex >= mistakes.length) {
        showResults();
        return;
    }
    
    const [topicId, questionId] = mistakes[currentQuestionIndex].split('_').map(Number);
    const topic = questionsData.topics.find(t => t.id === topicId);
    const question = topic.questions.find(q => q.id === questionId);
    
    if (!question) {
        currentQuestionIndex++;
        loadMistakeQuestion(mistakes);
        return;
    }
    
    document.getElementById('currentQuestion').textContent = currentQuestionIndex + 1;
    document
