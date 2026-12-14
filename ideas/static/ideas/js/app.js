/*
  Roadmap Board: kit script.

  Everything here is an enhancement. Every page works without it: the forms
  still post, the links still navigate. The script only makes the page answer
  faster, and it uses no library.

    - vote forms update the page at once, then tell the server
    - the list slides to its new order after a vote
    - the active filter chip follows the address bar
    - the title field counts the characters left
    - the sign-up page ticks the password rules while you type
*/

"use strict";

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Opened straight from disk there is no server to vote on, so voting is a demo.
const isStaticPreview = window.location.protocol === "file:";

/* Vote -------------------------------------------------------------------- */

function initVoteForms() {
  document.querySelectorAll("form.rb-vote-form").forEach((form) => {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();

      const button = form.querySelector("button");
      if (button.getAttribute("aria-pressed") === "true") {
        return;
      }

      const scope = form.closest(".rb-row, .rb-votebox");
      const list = scope.classList.contains("rb-row") ? scope.parentElement : null;
      const counters = scope.querySelectorAll(".rb-count, .rb-bignum");
      const before = Number(counters[0].textContent);

      showVote(scope, button, counters, before + 1, true);
      if (list) {
        slideToNewOrder(list);
      }

      if (isStaticPreview) {
        return;
      }

      const saved = await sendVote(form);
      if (!saved) {
        showVote(scope, button, counters, before, false);
        if (list) {
          slideToNewOrder(list);
        }
        showFlash("Couldn't save your vote. Try again.");
      }
    });
  });
}

function showVote(scope, button, counters, count, voted) {
  for (const counter of counters) {
    counter.textContent = count;
    if (voted) {
      play(counter, "is-bumping", 200);
    }
  }

  button.setAttribute("aria-pressed", String(voted));
  button.classList.toggle("is-voted", voted);

  // The wide button on the idea page swaps its words; the small one on the list has none.
  if (button.dataset.votedLabel) {
    button.dataset.restLabel ??= button.textContent.trim();
    button.textContent = voted ? button.dataset.votedLabel : button.dataset.restLabel;
  }

  if (voted && scope.classList.contains("rb-row")) {
    play(scope, "is-flashing", 700);
  }
}

async function sendVote(form) {
  try {
    const response = await fetch(form.action, {
      method: "POST",
      body: new FormData(form),
      credentials: "same-origin",
      headers: { "X-Requested-With": "fetch" },
    });

    // A visitor who is not logged in is sent to the login page: not a vote.
    // After logging in they come back to this page, not to the vote address.
    const landed = new URL(response.url);
    if (response.redirected && landed.pathname.startsWith("/accounts/login")) {
      landed.searchParams.set("next", window.location.pathname + window.location.search);
      window.location.assign(landed);
      return true;
    }
    return response.ok;
  } catch {
    return false;
  }
}

/* Reorder the list after a vote, sliding each row from its old place ------- */

function slideToNewOrder(list) {
  const rows = [...list.children];
  const topsBefore = rows.map((row) => row.getBoundingClientRect().top);

  list.append(...rows.toSorted((a, b) => countOf(b) - countOf(a)));

  if (reduceMotion) {
    return;
  }

  rows.forEach((row, index) => {
    const distance = topsBefore[index] - row.getBoundingClientRect().top;
    if (Math.abs(distance) < 1) {
      return;
    }
    row.animate(
      [{ transform: `translateY(${distance}px)` }, { transform: "none" }],
      { duration: 220, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
    );
  });
}

const countOf = (row) => Number(row.querySelector(".rb-count").textContent);

/* Filters ----------------------------------------------------------------- */

function markActiveFilter() {
  const current = new URLSearchParams(window.location.search).get("status") ?? "";

  document.querySelectorAll(".rb-chip[data-filter]").forEach((chip) => {
    const active = chip.dataset.filter === current;
    chip.classList.toggle("is-active", active);
    if (active) {
      chip.setAttribute("aria-current", "true");
    } else {
      chip.removeAttribute("aria-current");
    }
  });
}

/* Character counter ------------------------------------------------------- */

function initCharCounters() {
  document.querySelectorAll("[data-counter]").forEach((output) => {
    const input = document.getElementById(output.dataset.counter);

    const update = () => {
      const left = input.maxLength - input.value.length;
      output.textContent = `${left} left`;
      output.classList.toggle("is-over", left < 0);
    };

    input.addEventListener("input", update);
    update();
  });
}

/* Password rules ---------------------------------------------------------- */

function initPasswordRules() {
  const form = document.querySelector("form[data-password-rules]");
  if (!form) {
    return;
  }

  const { password1, password2 } = form.elements;

  const rules = {
    length: () => password1.value.length >= 8,
    numeric: () => password1.value.length > 0 && !/^\d+$/.test(password1.value),
    match: () => password2.value.length > 0 && password2.value === password1.value,
  };

  const update = () => {
    form.querySelectorAll("[data-rule]").forEach((item) => {
      item.classList.toggle("is-met", rules[item.dataset.rule]());
    });
  };

  password1.addEventListener("input", update);
  password2.addEventListener("input", update);
  update();
}

/* Form loading state ------------------------------------------------------ */

function attachFormLoading(formSelector, options = {}) {
  const form = typeof formSelector === "string"
    ? document.querySelector(formSelector)
    : formSelector;
  if (!form) return;

  const btn = form.querySelector(options.buttonSelector || 'button[type="submit"]');
  if (!btn) return;

  const spinnerEl = btn.querySelector(".rb-spinner");
  const labelEl = btn.querySelector(options.labelSelector || ".rb-btn-text");
  const textTarget = labelEl || btn;
  const defaultText = textTarget.textContent.trim();

  const loadingText =
    options.loadingText ||
    btn.dataset.loadingText ||
    form.dataset.loadingText ||
    "Submitting...";

  const lockSelector = options.lockSelector || form.dataset.lockSelector || "";
  const lockedEls = lockSelector ? [...document.querySelectorAll(lockSelector)] : [];

  function setLoading(active) {
    btn.disabled = active;
    btn.classList.toggle("is-loading", active);

    if (labelEl) {
      labelEl.textContent = active ? loadingText : defaultText;
    } else {
      btn.textContent = active ? loadingText : defaultText;
      if (spinnerEl) btn.prepend(spinnerEl);
    }

    lockedEls.forEach((el) => {
      el.style.pointerEvents = active ? "none" : "";
      el.style.opacity = active ? "0.5" : "";
    });
  }

  form.addEventListener("submit", () => {
    if (!form.checkValidity()) return;
    setLoading(true);
  });

  window.addEventListener("pageshow", () => {
    setLoading(false);
  });
}

function initFormLoading() {
  document.querySelectorAll("form[data-loading-form]").forEach((form) => {
    attachFormLoading(form);
  });
}

/* Filter link loading state ----------------------------------------------- */

/* Filter link loading state ----------------------------------------------- */

function initFilterLoading() {
  const chips = [...document.querySelectorAll(".rb-filters .rb-chip")];
  if (!chips.length) return;

  chips.forEach((chip) => {
    const rawCount = chip.dataset.count;
    const count = rawCount !== undefined && rawCount !== "" ? Number(rawCount) : null;
    const isEmpty = count !== null && !Number.isNaN(count) && count <= 0;

    if (isEmpty) {
      chip.classList.add("is-disabled");
      chip.classList.remove("is-loading");
      chip.setAttribute("aria-disabled", "true");
      chip.setAttribute("tabindex", "-1");
      if (!chip.dataset.originalHref && chip.hasAttribute("href")) {
        chip.dataset.originalHref = chip.getAttribute("href");
      }
      chip.removeAttribute("href");
      return;
    }

    let spinner = chip.querySelector(".rb-spinner");
    if (!spinner) {
      spinner = document.createElement("span");
      spinner.className = "rb-spinner";
      spinner.setAttribute("aria-hidden", "true");
      chip.prepend(spinner);
    }

    chip.addEventListener("click", (event) => {
      if (chip.classList.contains("is-disabled") || chip.getAttribute("aria-disabled") === "true") {
        event.preventDefault();
        return;
      }

      // Ignore modified clicks (new tab / middle click)
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
        return;
      }

      chips.forEach((other) => {
        other.classList.remove("is-loading");
        if (other.getAttribute("aria-disabled") !== "true") {
          other.style.pointerEvents = "";
        }
      });

      chip.classList.add("is-loading");
      chips.forEach((other) => {
        other.style.pointerEvents = "none";
      });
    });
  });

  window.addEventListener("pageshow", () => {
    chips.forEach((chip) => {
      chip.classList.remove("is-loading");
      if (chip.getAttribute("aria-disabled") !== "true") {
        chip.style.pointerEvents = "";
      }
    });
  });
}

/* Helpers ------------------------------------------------------------------ */

// Adds a class for the length of an animation, and restarts it if it is running.
function play(element, className, milliseconds) {
  element.classList.remove(className);
  void element.offsetWidth;
  element.classList.add(className);
  window.setTimeout(() => element.classList.remove(className), milliseconds);
}

function showFlash(message) {
  const flash = document.createElement("div");
  flash.className = "rb-flash rb-flash--error";
  flash.setAttribute("role", "alert");
  flash.textContent = message;

  document.querySelector("main").before(flash);
  window.setTimeout(() => flash.remove(), 4000);
}

initVoteForms();
markActiveFilter();
initCharCounters();
initPasswordRules();
initFormLoading();
initFilterLoading();