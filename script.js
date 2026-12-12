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

const T = {
    kk: { title: 'ЕНТ Химия', login: 'Кіру', register: 'Тіркелу', password: 'Құпия сөз', password2: 'Құпия сөзді растау',
        noAccount: 'Аккаунт жоқ па?', hasAccount: 'Аккаунт бар ма?', logout: 'Шығу', total: 'Барлық сұрақтар', done: 'Аяқталған',
        accuracy: 'Дұрыс жауаптар', chooseMode: 'Режимді таңдаңыз', chooseTopic: 'Тақырыпты таңдаңыз', training: 'Жаттығу',
        exam: 'Емтихан', mistakes: 'Қателермен жұмыс', menu: 'Мәзір', prev: '← Артқа', next: 'Келесі →', finish: 'Аяқтау',
        check: 'Тексеру', finishExam: 'Емтиханды аяқтау', results: 'Нәтижелер', correct: 'Дұрыс', wrong: 'Қате', score: 'Ұпай',
        toMenu: 'Мәзірге', allTopics: 'Барлық тақырыптардан 20 сұрақ', yours: 'Сіздің жауабыңыз', right: 'Дұрыс жауап', none: 'жауап жоқ',
        pick: 'Жауапты таңдаңыз', mismatch: 'Құпия сөздер сәйкес келмейді', error: 'Қате: ', noMistakes: 'Қателер жоқ',
        leave: 'Емтиханнан шығасыз ба? Нәтиже сақталмайды.', unanswered: 'Жауапсыз сұрақтар бар. Аяқтайсыз ба?',
        noExplanation: 'Бұл сұраққа түсіндірме әлі қосылмаған.',
        hint_training: 'Жауап бірден тексеріледі.', hint_exam: 'Әр сұраққа 1 минут, ең көбі 20 сұрақ. Нәтиже соңында көрсетіледі.',
        hint_mistakes: 'Қате жауап берген сұрақтар, түсіндірмесімен.' },
    ru: { title: 'ЕНТ Химия', login: 'Вход', register: 'Регистрация', password: 'Пароль', password2: 'Повторите пароль',
        noAccount: 'Нет аккаунта?', hasAccount: 'Уже есть аккаунт?', logout: 'Выйти', total: 'Всего вопросов', done: 'Пройдено',
        accuracy: 'Верных ответов', chooseMode: 'Выберите режим', chooseTopic: 'Выберите тему', training: 'Тренировка',
        exam: 'Экзамен', mistakes: 'Работа над ошибками', menu: 'Меню', prev: '← Назад', next: 'Дальше →', finish: 'Завершить',
        check: 'Проверить', finishExam: 'Завершить экзамен', results: 'Результаты', correct: 'Верно', wrong: 'Неверно', score: 'Балл',
        toMenu: 'В меню', allTopics: '20 вопросов из всех тем', yours: 'Ваш ответ', right: 'Правильный ответ', none: 'нет ответа',
        pick: 'Выберите ответ', mismatch: 'Пароли не совпадают', error: 'Ошибка: ', noMistakes: 'Ошибок нет',
        leave: 'Выйти из экзамена? Результат не сохранится.', unanswered: 'Есть вопросы без ответа. Завершить?',
        noExplanation: 'Объяснение к этому вопросу пока не добавлено.',
        hint_training: 'Ответ проверяется сразу.', hint_exam: '1 минута на вопрос, не больше 20 вопросов. Результат в конце.',
        hint_mistakes: 'Вопросы, где вы ошиблись, с объяснениями.' }
};

const $ = id => document.getElementById(id);
const load = key => { try { return localStorage.getItem(key); } catch (e) { return null; } };
const save = (key, value) => { try { localStorage.setItem(key, value); } catch (e) {} };

let currentUser = null;
let lang = load('language') || 'kk';
let mode = 'training';
let quiz = null;        // { mode, items, i, picks, checked, deadline, finished }
let timerId = null;
let userData = emptyData();

function emptyData() {
    return { progress: {}, mistakes: [], stats: { totalAnswered: 0, correctAnswers: 0 } };
}

function shuffle(list) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

// ---------- язык и тема ----------
function applyLanguage() {
    const t = T[lang];
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-i18n]').forEach(el => el.textContent = t[el.dataset.i18n]);
    document.querySelectorAll('[data-i18n-ph]').forEach(el => el.placeholder = t[el.dataset.i18nPh]);
    document.querySelectorAll('.lang-btn').forEach(b => b.classList.toggle('active', b.dataset.lang === lang));
    renderMenu();
    if ($('quizScreen').classList.contains('active')) renderQuestion();
    if ($('resultsScreen').classList.contains('active')) showResults();
}

function setLanguage(value) {
    lang = value;
    save('language', value);
    applyLanguage();
}

function themeIcon() {
    $('themeBtn').textContent = document.documentElement.dataset.theme === 'dark' ? '☀️' : '🌙';
}

function toggleTheme() {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    save('theme', next);
    themeIcon();
}

// ---------- вход ----------
function showRegister() { $('loginForm').hidden = true; $('registerForm').hidden = false; }
function showLogin() { $('loginForm').hidden = false; $('registerForm').hidden = true; }

async function register() {
    const email = $('regEmail').value;
    const password = $('regPassword').value;
    if (password !== $('regPasswordConfirm').value) return alert(T[lang].mismatch);
    try {
        const { user } = await createUserWithEmailAndPassword(auth, email, password);
        await setDoc(doc(db, 'users', user.uid), { email, createdAt: new Date().toISOString() }, { merge: true });
    } catch (error) {
        alert(T[lang].error + error.message);
    }
}

async function login() {
    try {
        await signInWithEmailAndPassword(auth, $('loginEmail').value, $('loginPassword').value);
    } catch (error) {
        alert(T[lang].error + error.message);
    }
}

async function logout() {
    stopTimer();
    quiz = null;
    await signOut(auth);
}

function showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id));
    window.scrollTo(0, 0);
}

// ---------- данные ----------
async function readData() {
    const snapshot = await getDoc(doc(db, 'users', currentUser.uid));
    return { ...emptyData(), ...(snapshot.exists() ? snapshot.data() : {}) };
}

async function loadUserData() {
    renderMenu();
    if (!currentUser) return;
    try {
        userData = await readData();
        renderMenu();
    } catch (error) {
        console.error('Firestore:', error);
    }
}

// записи идут по очереди, чтобы быстрые ответы не затирали друг друга
let writeQueue = Promise.resolve();
function saveAnswers(answers) {
    if (!currentUser || !answers.length) return writeQueue;
    writeQueue = writeQueue.then(async () => {
        const data = await readData();
        for (const { key, topicId, questionId, ok } of answers) {
            data.stats.totalAnswered++;
            if (ok) data.stats.correctAnswers++;
            const topic = data.progress[topicId] || (data.progress[topicId] = { completed: 0, questions: {} });
            if (!topic.questions[questionId]) topic.completed++;
            topic.questions[questionId] = true;
            data.mistakes = data.mistakes.filter(m => m !== key);
            if (!ok) data.mistakes.push(key);
        }
        userData = data;
        await setDoc(doc(db, 'users', currentUser.uid),
            { stats: data.stats, progress: data.progress, mistakes: data.mistakes }, { merge: true });
    }).catch(error => console.error('Firestore:', error));
    return writeQueue;
}

// ---------- меню ----------
function renderMenu() {
    const t = T[lang];
    const { stats, progress } = userData;
    $('totalQuestionsCount').textContent = questionsData.topics.reduce((s, x) => s + x.questions.length, 0);
    $('completedCount').textContent = Object.values(progress).reduce((s, x) => s + (x.completed || 0), 0);
    $('accuracyPercent').textContent = (stats.totalAnswered ? Math.round(stats.correctAnswers / stats.totalAnswered * 100) : 0) + '%';
    document.querySelectorAll('.mode-card').forEach(c => c.classList.toggle('active', c.dataset.mode === mode));
    $('modeHint').textContent = t['hint_' + mode];

    const list = $('topicsList');
    list.innerHTML = '';
    const add = (name, count, onclick) => {
        const button = document.createElement('button');
        button.className = 'btn topic-item';
        button.append(Object.assign(document.createElement('span'), { textContent: name }),
            Object.assign(document.createElement('small'), { textContent: count }));
        button.onclick = onclick;
        list.appendChild(button);
    };
    if (mode === 'exam') add('🎯 ' + t.allTopics, '', () => startQuiz('exam', null));
    questionsData.topics.forEach(topic => {
        const done = (progress[topic.id] || {}).completed || 0;
        add(topic.name[lang], done + '/' + topic.questions.length, () => startQuiz(mode === 'exam' ? 'exam' : 'training', topic.id));
    });
}

function startMode(value) {
    mode = value;
    renderMenu();
    if (value === 'mistakes') startMistakes();
}

// ---------- вопросы ----------
function makeItem(topic, question) {
    return { key: topic.id + '_' + question.id, topicId: topic.id, questionId: question.id, question,
        order: shuffle(question.answers.map((_, i) => i)) };
}

function startQuiz(quizMode, topicId) {
    let items = questionsData.topics
        .filter(t => topicId === null || t.id === topicId)
        .flatMap(t => t.questions.map(q => makeItem(t, q)));
    if (quizMode === 'exam') items = shuffle(items).slice(0, 20);
    begin(quizMode, items);
}

async function startMistakes() {
    if (!currentUser) return;
    try {
        await writeQueue;
        userData = await readData();
    } catch (error) {
        return alert(T[lang].error + error.message);
    }
    const items = userData.mistakes.map(key => {
        const [topicId, questionId] = key.split('_').map(Number);
        const topic = questionsData.topics.find(t => t.id === topicId);
        const question = topic && topic.questions.find(q => q.id === questionId);
        return question && makeItem(topic, question);
    }).filter(Boolean);
    if (!items.length) {
        alert(T[lang].noMistakes);
        mode = 'training';
        return renderMenu();
    }
    begin('mistakes', items);
}

function begin(quizMode, items) {
    stopTimer();
    mode = quizMode;
    quiz = { mode: quizMode, items, i: 0, picks: [], checked: [], finished: false };
    if (quizMode === 'exam') {
        quiz.deadline = Date.now() + items.length * 60000;
        timerId = setInterval(tick, 500);
        tick();
    }
    $('timer').hidden = quizMode !== 'exam';
    showScreen('quizScreen');
    renderQuestion();
}

function tick() {
    const left = Math.max(0, Math.ceil((quiz.deadline - Date.now()) / 1000));
    $('timer').textContent = String(Math.floor(left / 60)).padStart(2, '0') + ':' + String(left % 60).padStart(2, '0');
    $('timer').classList.toggle('low', left <= 60);
    if (left === 0) endExam();
}

function stopTimer() {
    clearInterval(timerId);
    timerId = null;
}

function explanationHtml(key, always) {
    const e = (window.explanations || {})[key];
    if (e) return `<p><b>ҚАЗ:</b> ${e.kk}</p><p><b>РУС:</b> ${e.ru}</p>`;
    return always ? `<p>${T[lang].noExplanation}</p>` : '';
}

function renderQuestion() {
    const t = T[lang];
    const { items, i } = quiz;
    const item = items[i];
    const exam = quiz.mode === 'exam';
    const checked = !!quiz.checked[i];
    const last = i === items.length - 1;

    $('currentQuestion').textContent = i + 1;
    $('totalQuestions').textContent = items.length;
    $('barFill').style.width = (i + 1) / items.length * 100 + '%';
    $('modeLabel').textContent = '✓ ' + t[quiz.mode];
    $('questionText').textContent = item.question.question[lang];

    const box = $('answersContainer');
    box.innerHTML = '';
    item.order.forEach(index => {
        const answer = item.question.answers[index];
        const button = document.createElement('button');
        button.className = 'answer-option';
        button.textContent = answer[lang];
        if (checked && answer.correct) button.classList.add('correct');
        else if (checked && quiz.picks[i] === index) button.classList.add('incorrect');
        else if (quiz.picks[i] === index) button.classList.add('selected');
        button.disabled = checked;
        button.onclick = () => { quiz.picks[i] = index; renderQuestion(); };
        box.appendChild(button);
    });

    const html = checked ? explanationHtml(item.key, quiz.mode === 'mistakes') : '';
    $('explanation').innerHTML = html;
    $('explanation').hidden = !html;

    $('prevBtn').disabled = i === 0;
    $('checkBtn').hidden = exam || checked;
    $('nextBtn').textContent = last ? t.finish : t.next;
    $('finishBtn').hidden = !exam;
}

function prevQuestion() {
    if (quiz.i > 0) { quiz.i--; renderQuestion(); }
}

function nextQuestion() {
    if (quiz.i < quiz.items.length - 1) { quiz.i++; renderQuestion(); }
    else if (quiz.mode === 'exam') finishExam();
    else showResults();
}

function result(item, pick) {
    return { key: item.key, topicId: item.topicId, questionId: item.questionId, ok: !!item.question.answers[pick].correct };
}

function checkAnswer() {
    const { i } = quiz;
    if (quiz.picks[i] === undefined) return alert(T[lang].pick);
    quiz.checked[i] = true;
    renderQuestion();
    saveAnswers([result(quiz.items[i], quiz.picks[i])]);
}

function finishExam() {
    const unanswered = quiz.items.some((_, i) => quiz.picks[i] === undefined);
    if (unanswered && !confirm(T[lang].unanswered)) return;
    endExam();
}

function endExam() {
    if (!quiz || quiz.finished) return;
    quiz.finished = true;
    stopTimer();
    saveAnswers(quiz.items.map((item, i) => quiz.picks[i] === undefined ? null : result(item, quiz.picks[i])).filter(Boolean));
    showResults();
}

function showResults() {
    const t = T[lang];
    const exam = quiz.mode === 'exam';
    // на экзамене вопрос без ответа считается неверным
    const counted = quiz.items.map((item, i) => ({ item, pick: quiz.picks[i] }))
        .filter((_, i) => exam || quiz.checked[i]);
    const correct = counted.filter(x => x.pick !== undefined && x.item.question.answers[x.pick].correct).length;
    $('correctCount').textContent = correct;
    $('incorrectCount').textContent = counted.length - correct;
    $('scorePercent').textContent = (counted.length ? Math.round(correct / counted.length * 100) : 0) + '%';

    const review = $('review');
    review.innerHTML = '';
    if (exam) counted.forEach(({ item, pick }, n) => {
        const q = item.question;
        const ok = pick !== undefined && q.answers[pick].correct;
        const card = document.createElement('div');
        card.className = 'card';
        const line = (text, cls) => card.appendChild(Object.assign(document.createElement('p'), { textContent: text, className: cls || '' }));
        line((n + 1) + '. ' + q.question[lang]);
        line((ok ? '✓ ' : '✗ ') + t.yours + ': ' + (pick === undefined ? t.none : q.answers[pick][lang]), ok ? 'ok' : 'bad');
        if (!ok) {
            line(t.right + ': ' + q.answers.find(a => a.correct)[lang], 'ok');
            const html = explanationHtml(item.key, false);
            if (html) card.insertAdjacentHTML('beforeend', `<div class="explanation">${html}</div>`);
        }
        review.appendChild(card);
    });
    showScreen('resultsScreen');
}

function backToMenu() {
    if (quiz && quiz.mode === 'exam' && !quiz.finished && !confirm(T[lang].leave)) return;
    stopTimer();
    quiz = null;
    showScreen('menuScreen');
    loadUserData();
}

Object.assign(window, { setLanguage, toggleTheme, showRegister, showLogin, register, login, logout,
    startMode, backToMenu, checkAnswer, nextQuestion, prevQuestion, finishExam });

themeIcon();
applyLanguage();

onAuthStateChanged(auth, user => {
    currentUser = user;
    userData = emptyData();
    stopTimer();
    quiz = null;
    showScreen(user ? 'menuScreen' : 'authScreen');
    if (user) loadUserData();
});
