"use strict";

const subjects = {
  vkn: { name: "ВКН", subtitle: "Экзаменационные вопросы" },
  mtp: { name: "МТП", subtitle: "Теория, практика и термины" }
};
const labels = { known: "Знаю", again: "На повторение" };
const el = id => document.getElementById(id);
const storageKey = "session-trainer-v1";
let marks;
try {
  marks = JSON.parse(localStorage.getItem(storageKey)) || {};
} catch {
  marks = {};
}

const panels = Object.fromEntries(Object.keys(subjects).map(key => [
  key, { order: studyBank[key].slice(), section: "all", status: "all", search: "", catalog: false, shuffled: false }
]));
let key;
let panel;
let cards = [];
let index = 0;
let revealed = false;

function matches(card) {
  const section = panel.section;
  return (section === "all" || section === card.section || section === card.kind) &&
    (panel.status === "all" || panel.status === (marks[card.id] || "new")) &&
    normalize(card.question).includes(normalize(panel.search.trim()));
}

function normalize(text) {
  return text.toLocaleLowerCase("ru").replaceAll("ё", "е");
}

function updatePool(id, fallback = 0) {
  cards = panel.order.filter(matches);
  const position = cards.findIndex(card => card.id === id);
  index = position >= 0 ? position : Math.min(fallback, Math.max(0, cards.length - 1));
  render();
}

function switchSubject() {
  const hash = location.hash.slice(1);
  const selected = Object.hasOwn(subjects, hash) ? hash : "vkn";
  if (selected === key) return;
  key = selected;
  panel = panels[key];
  const subject = subjects[key];
  el("subject").textContent = subject.name;
  el("subtitle").textContent = subject.subtitle;
  el("source").textContent = "Материалы — " + subject.name + " ИКМ";
  document.title = subject.name + " — Сессия";
  for (const id of Object.keys(subjects)) {
    const tab = el("tab-" + id);
    if (id === key) tab.setAttribute("aria-current", "page");
    else tab.removeAttribute("aria-current");
  }
  const filters = new Set(studyBank[key].map(card => card.section));
  el("section").replaceChildren(new Option("Все разделы", "all"));
  if (key === "mtp") filters.add("Термины");
  for (const filter of filters) el("section").add(new Option(filter, filter));
  el("section").value = panel.section;
  el("status").value = panel.status;
  el("search").value = panel.search;
  updatePool(panel.current);
}

function showAnswer(show) {
  revealed = show;
  el("reveal").textContent = show ? "Скрыть ответ" : "Показать ответ";
  el("reveal").setAttribute("aria-expanded", String(show));
  el("prompt").hidden = show;
  el("answer").hidden = !show;
  el("grade").hidden = !show;
  el("answer").innerHTML = show ? cards[index].answer : "";
}

function renderCatalog() {
  el("catalog").hidden = !panel.catalog;
  el("browse").setAttribute("aria-expanded", String(panel.catalog));
  el("results").replaceChildren();
  if (!panel.catalog) return;
  const list = document.createDocumentFragment();
  for (const [position, card] of cards.entries()) {
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = card.question;
    if (position === index) button.setAttribute("aria-current", "true");
    button.addEventListener("click", () => {
      panel.catalog = false;
      go(position);
      el("question").scrollIntoView({ block: "nearest" });
    });
    item.append(button);
    list.append(item);
  }
  el("results").append(list);
}

function render() {
  const bank = studyBank[key];
  const known = bank.filter(card => marks[card.id] === "known").length;
  const again = bank.filter(card => marks[card.id] === "again").length;
  el("progress").max = bank.length;
  el("progress").value = known;
  el("progress-value").textContent = known + " / " + bank.length;
  el("progress-note").textContent = "На повторение — " + again;
  el("shuffle").setAttribute("aria-pressed", String(panel.shuffled));
  el("shuffle").textContent = panel.shuffled ? "Исходный порядок" : "Перемешать";

  const card = cards[index];
  el("card").hidden = !card;
  el("empty").hidden = Boolean(card);
  el("pager").hidden = !card;
  if (card) {
    panel.current = card.id;
    el("topic").textContent = card.section;
    el("position").textContent = (index + 1) + " / " + cards.length;
    el("state").textContent = labels[marks[card.id]] || "";
    el("question").textContent = card.question;
    el("prev").disabled = index === 0;
    el("next").disabled = index === cards.length - 1;
  }
  showAnswer(false);
  renderCatalog();
}

function go(position) {
  index = position;
  render();
  el("question").focus({ preventScroll: true });
}

function grade(value) {
  const current = cards[index];
  const next = cards[index + 1];
  marks[current.id] = value;
  let feedback = value === "known" ? "Сохранена отметка «Знаю»." : "Карточка отмечена для повторения.";
  try {
    localStorage.setItem(storageKey, JSON.stringify(marks));
  } catch {
    feedback += " Хранилище браузера недоступно.";
  }
  el("feedback").textContent = feedback;
  updatePool(next?.id || current.id, index);
  if (cards.length) el("question").focus();
  else el("reset").focus();
}

for (const field of ["section", "status", "search"]) {
  el(field).addEventListener(field === "search" ? "input" : "change", event => {
    panel[field] = event.currentTarget.value;
    updatePool();
  });
}

el("reset").addEventListener("click", () => {
  panel.section = el("section").value = "all";
  panel.status = el("status").value = "all";
  panel.search = el("search").value = "";
  updatePool();
  el("question").focus();
});
el("shuffle").addEventListener("click", () => {
  panel.shuffled = !panel.shuffled;
  panel.order = studyBank[key].slice();
  if (panel.shuffled) {
    for (let i = panel.order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [panel.order[i], panel.order[j]] = [panel.order[j], panel.order[i]];
    }
  }
  updatePool();
});
el("browse").addEventListener("click", () => {
  panel.catalog = !panel.catalog;
  renderCatalog();
  if (panel.catalog) el("results").querySelector("button")?.focus();
});
el("reveal").addEventListener("click", () => showAnswer(!revealed));
el("again").addEventListener("click", () => grade("again"));
el("known").addEventListener("click", () => grade("known"));
el("prev").addEventListener("click", () => go(index - 1));
el("next").addEventListener("click", () => go(index + 1));
window.addEventListener("hashchange", switchSubject);
switchSubject();
