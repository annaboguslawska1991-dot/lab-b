// app.js

class Todo {
    //statyzna niezmienna nazwa klucza do local storage
    static STORAGE_KEY = 'todoTasks';

    //konsruktor
    constructor(containerId) {
        //inicjalizacja pustej tablicy do przechowywania obiektow zadan
        this.tasks = [];
        //pobranie referencji do el html
        this.container = document.getElementById(containerId);
        //inicjalizacja pustego str do wpisywania potem frazy wyszukiwania
        this.term = '';

        //wywolanie metody do wczytania zapisanych na local storage zadan
        this.loadTasks();
        //metoda generujaca i wyswietlajaca na podstawie wczytanego stanu
        this.draw();
    }

    // GETTER: Filtracja listy, aktywacja min 2 znaki)
    get filteredTasks() {
        //pobieranie aktyualnej dlugosci frazy wyszukiwania
        const termLength = this.term.length;

        //jesli mniej ni  2 znaki to zwracam calosc
        if (termLength < 2) {
            return this.tasks;
        }

        //konwersja frazy na male litery
        const lowerCaseTerm = this.term.toLowerCase();

        //tworzenie nowej tablicy na pofiltrowane
        const filtered = this.tasks.filter(task => {
            //pobranie biezacego tekstu
            const taskText = task.text;
            //konwersja na male litery
            const lowerCaseTaskText = taskText.toLowerCase();
            //sprawdzenie czy male litery tekstu zawieraja male litery frazy
            const includesTerm = lowerCaseTaskText.includes(lowerCaseTerm);
            //zwraca true(zadanie zostaje w tablicy) lub false (zadanie odrzucone)
            return includesTerm;
        });

        //zwraca pofiltrowana liste zad w tablicy
        return filtered;
    }

    // METODA: Rysowanie / Renderowanie DOM
    // aktualizacja widoku wywolywana po kazdej zmianie stanu

    draw() {
        //czyszczenie calosci
        this.container.innerHTML = '';
        //pobranie albo calej albo przefiltrowanej tab
        const tasksToRender = this.filteredTasks;

        //pobranie dlugosci frazy wyszukiwania
        const termLength = this.term.length;
        //flaga czy wyszukiwanie jst aktywne
        const isFiltering = termLength >= 2;

        //zmienan dla wyrazenia regularnego
        let regex = null;
        //jesli filtrowanie aktywne
        if (isFiltering) {
            //stworzenie wzroca
            const pattern = `(${this.term})`;
            //regexp dla globalnego g i podswietlenie (i) niewrazliwe na wielkosc
            regex = new RegExp(pattern, 'gi');
        }

        //petla przez liste zadan do wyswietlenia
        tasksToRender.forEach((task) => {
            //nowy div dla .todo_item
            const taskElement = document.createElement('div');
            //ustawienie klasy
            taskElement.className = 'todo_item';

            //pobranie oryginalnego tekstu
            let taskText = task.text;

            //jesli aktywne filtrowanie
            if (isFiltering && regex) {
                //zastapienie frazy idenycznym tekstem ($1) + <mark> podswietlenie
                taskText = task.text.replace(regex, '<mark>$1</mark>');
            }

            //przygotowanie danych do poprawnego zbudowania (renderowania) elem
            //dla checked
            //pobranie stanu ukonczenia zadania (true/false)
            const isDone = task.done;
            //konwersja stanu logicznego na atrybut html
            //warunek? jaelsi prada: falsz
            const isChecked = isDone ? 'checked' : '';
            //pobranie terminu zad i zapewnienie ze nie bedzie null or undefined
            //jesli null undefined " to bedize pusty jesli data nieustawiona
            const taskDate = task.date || '';

            //wstawieine html
            taskElement.innerHTML = `
            <input type="checkbox" ${isChecked}>
                <span class="task-content">${taskText}</span>
                <span class="task-date">${taskDate}</span>
                <button class="delete-btn" data-task-id="${task.id}">
                    <img src="img/trash.svg" alt="Usuń">
                </button>
            `;
            this.container.appendChild(taskElement);

            //logika podpinania listenerow
            const deleteButton = taskElement.querySelector('.delete-btn');
            deleteButton.addEventListener('click', (e) => {
                const currentTarget = e.currentTarget;
                const taskIdString = currentTarget.dataset.taskId;
                const taskId = parseInt(taskIdString);
                this.removeTask(taskId);
            });

            const taskContent = taskElement.querySelector('.task-content');
            taskContent.addEventListener('click', (e) => {
                this.enableEdit(task.id);
            });
        });
        this.saveTasks();
    }

    // ----------------------------------------------------
    // METODA: WŁĄCZENIE EDYCJI (enableEdit)
    // ----------------------------------------------------

    enableEdit(taskId) {
        const taskIndex = this.tasks.findIndex(t => t.id === taskId);
        if (taskIndex === -1) return;

        const task = this.tasks[taskIndex];

        const taskIdSelector = `[data-task-id="${taskId}"]`;
        const deleteButton = this.container.querySelector(taskIdSelector);
        const taskElement = deleteButton.closest('.todo_item');
        if (!taskElement) return;

        const spanContent = taskElement.querySelector('.task-content');
        const spanDate = taskElement.querySelector('.task-date');

        const existingInput = spanContent.querySelector('input');
        if (existingInput) return;

        const inputField = document.createElement('input');
        inputField.type = 'text';
        inputField.className = 'edit-input';
        inputField.value = task.text;

        const dateField = document.createElement('input');
        dateField.type = 'date';
        dateField.className = 'edit-date';
        dateField.value = task.date;

        spanContent.replaceWith(inputField);
        spanDate.replaceWith(dateField);

        inputField.focus();

        const saveChanges = (e) => {
            const relatedTarget = e.relatedTarget;

            if (relatedTarget === inputField) return;
            if (relatedTarget === dateField) return;

            inputField.removeEventListener('blur', saveChanges);
            dateField.removeEventListener('blur', saveChanges);

            const newText = inputField.value;
            const newDate = dateField.value;

            const isValid = this.validateTask(newText, newDate);

            if (isValid) {
                this.updateTask(taskId, newText, newDate);
            } else {
                this.draw();
            }
        };

        inputField.addEventListener('blur', saveChanges);
        dateField.addEventListener('blur', saveChanges);

        inputField.addEventListener('keypress', (e) => {
            const key = e.key;
            const isEnter = key === 'Enter';

            if (isEnter) {
                e.preventDefault();
                const syntheticEvent = { relatedTarget: null };
                saveChanges(syntheticEvent);
            }
        });
    }

    // ----------------------------------------------------
    // METODA: AKTUALIZACJA ZADANIA (updateTask)
    // ----------------------------------------------------

    updateTask(taskId, newText, newDate) {
        const taskIndex = this.tasks.findIndex(t => t.id === taskId);

        const found = taskIndex !== -1;

        if (found) {
            const currentTask = this.tasks[taskIndex];
            currentTask.text = newText;
            currentTask.date = newDate;
            this.draw();
        }
    }

    // ----------------------------------------------------
    // METODY: CRUD i Walidacja (Pozostałe)
    // ----------------------------------------------------

    addTask(text, date) {
        const isValid = this.validateTask(text, date);
        if (!isValid) return;

        const newId = Date.now();
        const newTask = {
            id: newId,
            text: text,
            date: date || '',
            done: false
        };
        this.tasks.push(newTask);
        this.draw();

        const newTaskInput = document.getElementById('new_task_text');
        newTaskInput.value = '';
    }

    removeTask(taskId) {
        const newTasks = this.tasks.filter(task => {
            const isMatch = task.id !== taskId;
            return isMatch;
        });
        this.tasks = newTasks;
        this.draw();
    }

    //walidacja czy text 2:255 i czy data nie przeszlosc
    validateTask(text, date) {
        const minLength = 3;
        const maxLength = 255;
        const textLength = text.length;

        const isTooShort = textLength < minLength;
        const isTooLong = textLength > maxLength;

        if (isTooShort || isTooLong) {
            alert('Zadanie musi mieć od 3 do 255 znaków.');
            return false;
        }

        //porownanie timestampow dla czasu
        //jesli data zostala podana
        if (date) {
            const today = new Date();
            const todayStart = today.setHours(0, 0, 0, 0); // Ustawienie czasu na 00:00:00:000

            const taskDateObject = new Date(date);
            const taskDateTime = taskDateObject.getTime();

            const isPast = taskDateTime < todayStart;

            if (isPast) {
                alert('Data wykonania musi być w przyszłości.');
                return false;
            }
        }
        return true;
    }

    // logika Local Storage

    //ladowanie danych z pamieci przegladarki
    loadTasks() {
        //pobranie stalego klucza
        const storageKey = Todo.STORAGE_KEY;
        //pobieranie danych z ls (string)
        const storedTasks = localStorage.getItem(storageKey);

        //spr czy cokolwiek zostalo pobrane
        if (storedTasks) {
            //deserializacja - string JSON->obiekt/tab JS
            const parsedTasks = JSON.parse(storedTasks);
            //bezopieczenstwo: aplikacja nigdy nie bedize operowac na pustej wartosci
            //jesli udalo sie wczytac to lista, jesli sie nie udalo wczytac to pusta tablica
            const tasksArray = parsedTasks || [];
            //this.taks jako wczytany stan
            this.tasks = tasksArray;
        }
    }

    //logika ls 2
    //zapisywanie danych do pamieci przegladarki
    saveTasks() {
        const storageKey = Todo.STORAGE_KEY;
        //serializacja: tab->string
        const tasksString = JSON.stringify(this.tasks);
        //zapisanie str pod kluczem w ls
        localStorage.setItem(storageKey, tasksString);
    }

    setSearchTerm(term) {
        this.term = term;
        this.draw();
    }
}

// Uruchomienie aplikacji
document.addEventListener('DOMContentLoaded', () => {
    const app = new Todo('todo-list');

    const addTaskBtn = document.getElementById('add-task-btn');
    if (addTaskBtn) {
        addTaskBtn.addEventListener('click', () => {
            const textInput = document.getElementById('new_task_text');
            const dateInput = document.getElementById('new_task_date');

            const text = textInput.value;
            const date = dateInput.value;

            app.addTask(text, date);
        });
    }

    const searchInput = document.getElementById('search_input');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            const target = e.target;
            const term = target.value;
            app.setSearchTerm(term);
        });
    }
});