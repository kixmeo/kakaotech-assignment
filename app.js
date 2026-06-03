/**
 * Todo 앱 - 기본 CRUD + 일간 뷰 + 로컬스토리지 + 주간 뷰
 */

// DOM 요소 참조
const todoForm = document.getElementById("todoForm");
const todoInput = document.getElementById("todoInput");
const formMessage = document.getElementById("formMessage");
const todoListElement = document.getElementById("todoList");
const emptyStateElement = document.getElementById("emptyState");
const filterTabElements = document.querySelectorAll(".filter-tab");
const prevWeekBtn = document.getElementById("prevWeekBtn");
const nextWeekBtn = document.getElementById("nextWeekBtn");
const currentMonthDisplay = document.getElementById("currentMonthDisplay");
const weeklyCalendar = document.getElementById("weeklyCalendar");

// Todo 데이터 저장소 (id, text, completed, date)
let todos = [];
let nextTodoId = 1;

const savedTodos = localStorage.getItem("todos");
if (savedTodos) {
  try {
    todos = JSON.parse(savedTodos);
    if (todos.length > 0) {
      nextTodoId = Math.max(...todos.map((t) => t.id)) + 1;
    }
  } catch (error) {
    console.error("로컬 스토리지 데이터 파싱 오류:", error);
    todos = [];
  }
}

/**
 * 로컬 스토리지에 데이터 저장
 */
function saveTodos() {
  localStorage.setItem("todos", JSON.stringify(todos));
}

// 현재 수정 중인 Todo id (null이면 수정 모드 아님)
let editingTodoId = null;
// 현재 선택된 필터: all | active | completed
let currentFilter = "all";
// 주간 뷰: 현재 주 오프셋 (0 = 이번 주)
let weekOffset = 0;
// 현재 선택된 날짜 (YYYY-MM-DD)
let selectedDate = formatDate(new Date());

/**
 * Date 객체를 YYYY-MM-DD 포맷으로 변환
 */
function formatDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * 주어진 오프셋 기준으로 해당 주 월요일~일요일 날짜 배열 반환
 */
function getWeekDates(offset) {
  const today = new Date();
  // 오늘의 요일 (0=일요일, 1=월요일 ... 6=토요일)
  const dayOfWeek = today.getDay();
  // 이번 주 월요일 계산 (일요일이면 -6, 나머지는 -(dayOfWeek-1))
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(today);
  monday.setDate(today.getDate() + diffToMonday + offset * 7);

  const dates = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    dates.push(d);
  }
  return dates;
}

/**
 * 주간 달력 UI 렌더링
 */
function renderWeeklyCalendar() {
  const DAY_NAMES = ["월", "화", "수", "목", "금", "토", "일"];
  const todayStr = formatDate(new Date());
  const weekDates = getWeekDates(weekOffset);

  // 월 표시 (ex: "2026년 6월")
  const firstDate = weekDates[0];
  const lastDate = weekDates[6];
  if (firstDate.getMonth() === lastDate.getMonth()) {
    currentMonthDisplay.textContent = `${firstDate.getFullYear()}년 ${firstDate.getMonth() + 1}월`;
  } else {
    currentMonthDisplay.textContent = `${firstDate.getMonth() + 1}월 – ${lastDate.getMonth() + 1}월`;
  }

  // 요일 버튼 렌더링
  weeklyCalendar.innerHTML = "";
  weekDates.forEach((date, index) => {
    const dateStr = formatDate(date);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "day-btn";
    btn.setAttribute("aria-label", `${dateStr} 선택`);
    btn.dataset.date = dateStr;

    if (dateStr === todayStr) btn.classList.add("is-today");
    if (dateStr === selectedDate) btn.classList.add("is-selected");

    const nameEl = document.createElement("span");
    nameEl.className = "day-name";
    nameEl.textContent = DAY_NAMES[index];

    const numEl = document.createElement("span");
    numEl.className = "day-number";
    numEl.textContent = date.getDate();

    btn.appendChild(nameEl);
    btn.appendChild(numEl);

    if (dateStr === todayStr) {
      const todayLabel = document.createElement("span");
      todayLabel.className = "day-today-label";
      todayLabel.textContent = "TODAY";
      btn.appendChild(todayLabel);
    }

    btn.addEventListener("click", () => {
      selectedDate = dateStr;
      renderWeeklyCalendar();
      renderTodoList();
    });

    weeklyCalendar.appendChild(btn);
  });
}

/**
 * 고유 ID를 가진 Todo 객체 생성
 */
function createTodo(text) {
  return {
    id: nextTodoId++,
    text: text.trim(),
    completed: false,
    date: selectedDate,
  };
}

/**
 * 폼 안내 메시지 표시 / 숨김
 */
function showFormMessage(message) {
  if (!message) {
    formMessage.hidden = true;
    formMessage.textContent = "";
    todoInput.classList.remove("input-error");
    return;
  }
  formMessage.hidden = false;
  formMessage.textContent = message;
  todoInput.classList.add("input-error");
}

/**
 * 수정 모드 안내 메시지 표시 / 숨김 (추가 폼과 분리)
 */
function showEditError(editInput, editMessageEl, message) {
  if (!message) {
    editMessageEl.hidden = true;
    editMessageEl.textContent = "";
    editInput.classList.remove("input-error");
    return;
  }
  editMessageEl.hidden = false;
  editMessageEl.textContent = message;
  editInput.classList.add("input-error");
}

/**
 * 현재 필터에 맞는 Todo 목록 반환
 */
function getFilteredTodos() {
  // 1. 현재 선택된 날짜에 해당하는 항목만 필터링
  const dateFiltered = todos.filter((todo) => todo.date === selectedDate);

  // 2. 상태 필터 적용
  if (currentFilter === "active") {
    return dateFiltered.filter((todo) => !todo.completed);
  }
  if (currentFilter === "completed") {
    return dateFiltered.filter((todo) => todo.completed);
  }
  // 전체(all) 필터일 때 완료된 항목을 하단으로 정렬
  return [...dateFiltered].sort((a, b) => a.completed - b.completed);
}

/**
 * 필터 탭 활성 스타일 갱신 (개수 포함)
 */
function updateFilterTabs() {
  const dateTodos = todos.filter((todo) => todo.date === selectedDate);
  const counts = {
    all: dateTodos.length,
    active: dateTodos.filter((todo) => !todo.completed).length,
    completed: dateTodos.filter((todo) => todo.completed).length,
  };
  const labels = { all: "전체", active: "진행 중", completed: "완료" };

  filterTabElements.forEach((tab) => {
    const filter = tab.dataset.filter;
    const isActive = filter === currentFilter;
    tab.classList.toggle("is-active", isActive);
    tab.setAttribute("aria-selected", String(isActive));
    tab.textContent = `${labels[filter]} (${counts[filter]})`;
  });
}

/**
 * 빈 상태 문구 표시 여부 갱신
 */
function updateEmptyState() {
  const filteredTodos = getFilteredTodos();
  const dateTodos = todos.filter((todo) => todo.date === selectedDate);

  if (dateTodos.length === 0) {
    emptyStateElement.hidden = false;
    emptyStateElement.textContent = "아직 할 일이 없습니다. 위에서 추가해 보세요.";
    return;
  }

  if (filteredTodos.length === 0) {
    emptyStateElement.hidden = false;
    const emptyMessages = {
      all: "표시할 할 일이 없습니다.",
      active: "진행 중인 할 일이 없습니다.",
      completed: "완료된 할 일이 없습니다.",
    };
    emptyStateElement.textContent = emptyMessages[currentFilter];
    return;
  }

  emptyStateElement.hidden = true;
}

/**
 * 전체 Todo 목록을 다시 렌더링
 */
function renderTodoList() {
  todoListElement.innerHTML = "";

  getFilteredTodos().forEach((todo) => {
    const listItem = document.createElement("li");
    listItem.className = "todo-item";
    listItem.dataset.todoId = String(todo.id);
    if (todo.completed) {
      listItem.classList.add("is-completed");
    }
    listItem.appendChild(createTodoContent(todo, editingTodoId === todo.id));
    todoListElement.appendChild(listItem);
  });

  updateEmptyState();
  updateFilterTabs();
}

/**
 * Todo 항목의 내용 영역 (보기 모드 또는 수정 모드)
 */
function createTodoContent(todo, isEditing = false) {
  const fragment = document.createDocumentFragment();

  if (isEditing) {
    const editWrap = document.createElement("div");
    editWrap.className = "todo-edit-wrap";

    const editInput = document.createElement("input");
    editInput.type = "text";
    editInput.className = "todo-edit-input";
    editInput.value = todo.text;
    editInput.setAttribute("aria-label", "할 일 수정");

    const editMessage = document.createElement("p");
    editMessage.className = "edit-message";
    editMessage.setAttribute("role", "alert");
    editMessage.hidden = true;

    const actionsDiv = document.createElement("div");
    actionsDiv.className = "todo-edit-actions";

    const saveButton = document.createElement("button");
    saveButton.type = "button";
    saveButton.className = "btn btn-primary btn-sm";
    saveButton.textContent = "저장";
    saveButton.addEventListener("click", () =>
      saveTodoEdit(todo.id, editInput, editMessage)
    );

    const cancelButton = document.createElement("button");
    cancelButton.type = "button";
    cancelButton.className = "btn btn-outline btn-sm";
    cancelButton.textContent = "취소";
    cancelButton.addEventListener("click", () => cancelEditingTodo());

    editInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        saveTodoEdit(todo.id, editInput, editMessage);
      }
      if (event.key === "Escape") {
        cancelEditingTodo();
      }
    });

    editInput.addEventListener("input", () => {
      if (editInput.value.trim()) {
        showEditError(editInput, editMessage, "");
      }
    });

    actionsDiv.appendChild(saveButton);
    actionsDiv.appendChild(cancelButton);

    const editRow = document.createElement("div");
    editRow.className = "todo-edit-row";
    editRow.appendChild(editInput);
    editRow.appendChild(actionsDiv);

    editWrap.appendChild(editRow);
    editWrap.appendChild(editMessage);
    fragment.appendChild(editWrap);

    requestAnimationFrame(() => editInput.focus());
  } else {
    const textSpan = document.createElement("span");
    textSpan.className = "todo-text";
    textSpan.textContent = todo.text;

    const actionsDiv = document.createElement("div");
    actionsDiv.className = "todo-actions";

    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.className = "btn btn-secondary btn-sm";
    editButton.textContent = "수정";
    editButton.addEventListener("click", () => startTodoEdit(todo.id));

    const completeButton = document.createElement("button");
    completeButton.type = "button";
    completeButton.className = todo.completed
      ? "btn btn-outline btn-sm"
      : "btn btn-success btn-sm";
    completeButton.textContent = todo.completed ? "취소" : "완료";
    completeButton.addEventListener("click", () => toggleTodoComplete(todo.id));

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "btn btn-danger btn-sm";
    deleteButton.textContent = "삭제";
    deleteButton.addEventListener("click", () => deleteTodo(todo.id));

    actionsDiv.appendChild(editButton);
    actionsDiv.appendChild(completeButton);
    actionsDiv.appendChild(deleteButton);

    fragment.appendChild(textSpan);
    fragment.appendChild(actionsDiv);
  }

  return fragment;
}

/**
 * Create - 새 Todo 추가
 */
function addTodo(text) {
  const trimmedText = text.trim();
  if (!trimmedText) {
    showFormMessage("할 일을 입력해 주세요.");
    todoInput.focus();
    return;
  }
  showFormMessage("");
  todos.push(createTodo(trimmedText));
  todoInput.value = "";
  saveTodos();
  renderTodoList();
}

/**
 * 필터 탭 변경
 */
function setCurrentFilter(filter) {
  currentFilter = filter;

  // 필터에 걸리지 않는 항목을 수정 중이면 취소
  const isEditingVisible = getFilteredTodos().some(
    (todo) => todo.id === editingTodoId
  );
  if (editingTodoId !== null && !isEditingVisible) {
    editingTodoId = null;
  }

  updateFilterTabs();
  renderTodoList();
}

/**
 * Update - 수정 모드 취소 (변경 내용 버리고 보기 모드로)
 */
function cancelEditingTodo() {
  editingTodoId = null;
  renderTodoList();
}

/**
 * Update - 수정 모드로 전환
 */
function startTodoEdit(todoId) {
  editingTodoId = todoId;
  todoInput.blur();
  renderTodoList();
}

/**
 * Update - 수정 내용 저장
 */
function saveTodoEdit(todoId, editInput, editMessageEl) {
  const trimmedText = editInput.value.trim();
  const todo = todos.find((item) => item.id === todoId);
  if (!todo) {
    return;
  }
  if (!trimmedText) {
    showEditError(editInput, editMessageEl, "할 일을 입력해 주세요.");
    editInput.focus();
    return;
  }
  todo.text = trimmedText;
  editingTodoId = null;
  saveTodos();
  renderTodoList();
}

/**
 * Update - 완료 상태 토글
 */
function toggleTodoComplete(todoId) {
  const todo = todos.find((item) => item.id === todoId);
  if (!todo) {
    return;
  }
  if (editingTodoId === todoId) {
    editingTodoId = null;
  }
  todo.completed = !todo.completed;
  saveTodos();
  renderTodoList();
}

/**
 * Delete - Todo 삭제
 */
function deleteTodo(todoId) {
  todos = todos.filter((item) => item.id !== todoId);
  if (editingTodoId === todoId) {
    editingTodoId = null;
  }
  saveTodos();
  renderTodoList();
}

// 폼 제출 시 Todo 추가
todoForm.addEventListener("submit", (event) => {
  event.preventDefault();
  addTodo(todoInput.value);
});

// 입력 시 오류 스타일 제거
todoInput.addEventListener("input", () => {
  if (todoInput.value.trim()) {
    showFormMessage("");
  }
});

// 추가 입력창 포커스 시 수정 모드 취소
todoInput.addEventListener("focus", () => {
  if (editingTodoId !== null) {
    cancelEditingTodo();
  }
});

// 필터 탭 클릭
filterTabElements.forEach((tab) => {
  tab.addEventListener("click", () => {
    setCurrentFilter(tab.dataset.filter);
  });
});

// 이전 주 / 다음 주 버튼
prevWeekBtn.addEventListener("click", () => {
  weekOffset -= 1;
  renderWeeklyCalendar();
  renderTodoList();
});

nextWeekBtn.addEventListener("click", () => {
  weekOffset += 1;
  renderWeeklyCalendar();
  renderTodoList();
});

// 초기 렌더링
renderWeeklyCalendar();
updateFilterTabs();
renderTodoList();
