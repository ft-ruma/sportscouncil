// =========================================================
//  NSBM Green University – Sports Council Registration
//  app.js  |  Firebase Firestore integration
// =========================================================

// ─── STEP 1: REPLACE THIS BLOCK WITH YOUR FIREBASE CONFIG ──
//
//  Go to Firebase Console → Project Settings → Your apps → Web app
//  Copy the firebaseConfig object and paste it here.
//
//  Example:
//  const firebaseConfig = {
//    apiKey: "AIzaSyXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
//    authDomain: "your-project.firebaseapp.com",
//    projectId: "your-project-id",
//    storageBucket: "your-project.appspot.com",
//    messagingSenderId: "123456789012",
//    appId: "1:123456789012:web:abcdef123456"
//  };
//
// ────────────────────────────────────────────────────────────

const firebaseConfig = {
  apiKey:            "AIzaSyBwM-kkambaLfFDkvQsyMttHK9bK90bAsA",
  authDomain:        "sportscouncil-a2bac.firebaseapp.com",
  projectId:         "sportscouncil-a2bac",
  storageBucket:     "sportscouncil-a2bac.firebasestorage.app",
  messagingSenderId: "202640609654",
  appId:             "1:202640609654:web:c21b2bfd7cb3c2beddea57",
  measurementId:     "G-ZHD1Z8THH8"
};

// ─── FIREBASE IMPORTS (CDN – modular v10) ──────────────────
import { initializeApp }              from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getFirestore, collection, addDoc, serverTimestamp }
                                       from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db  = getFirestore(app);

// ─── DOM REFERENCES ────────────────────────────────────────
const form        = document.getElementById("registrationForm");
const submitBtn   = document.getElementById("submitBtn");
const successCard = document.getElementById("successCard");
const toast       = document.getElementById("toast");

// ─── VALIDATION RULES ──────────────────────────────────────
const validators = {
  fullName: {
    validate: (v) => v.trim().length >= 3,
    message:  "Please enter your full name (at least 3 characters)."
  },
  batch: {
    validate: (v) => v.trim().length >= 2,
    message:  "Please enter your batch year (e.g. 2022)."
  },
  degree: {
    validate: (v) => v !== "",
    message:  "Please select your degree programme."
  },
  dateOfBirth: {
    validate: (v) => {
      if (!v) return false;
      const dob  = new Date(v);
      const now  = new Date();
      const age  = (now - dob) / (1000 * 60 * 60 * 24 * 365.25);
      return age >= 15 && age <= 40;
    },
    message:  "Please enter a valid date of birth (age must be between 15 and 40)."
  },
  position: {
    validate: (v) => v.trim().length >= 3,
    message:  "Please enter your Sports Council position (at least 3 characters)."
  },
  address: {
    validate: (v) => v.trim().length >= 10,
    message:  "Please enter your full current address (at least 10 characters)."
  }
};

// ─── VALIDATE A SINGLE FIELD ────────────────────────────────
function validateField(name, value) {
  const rule    = validators[name];
  const group   = document.getElementById(`group-${name}`);
  const errorEl = document.getElementById(`${name}-error`) ||
                  document.getElementById(`dob-error`);

  if (!rule || !group) return true;

  const isValid = rule.validate(value);
  const errId   = name === "dateOfBirth" ? "dob-error" : `${name}-error`;
  const errEl   = document.getElementById(errId);

  if (isValid) {
    group.classList.remove("error");
    if (errEl) errEl.textContent = "";
  } else {
    group.classList.add("error");
    if (errEl) errEl.textContent = `⚠ ${rule.message}`;
  }

  return isValid;
}

// ─── VALIDATE ALL FIELDS ────────────────────────────────────
function validateAll() {
  const fields = ["fullName", "batch", "degree", "dateOfBirth", "position", "address"];
  let   allOk  = true;

  fields.forEach(name => {
    const el    = document.getElementById(name);
    const value = el ? el.value : "";
    const ok    = validateField(name, value);
    if (!ok) allOk = false;
  });

  return allOk;
}

// ─── REAL-TIME VALIDATION ON BLUR ──────────────────────────
["fullName", "batch", "degree", "dateOfBirth", "position", "address"].forEach(name => {
  // DOB uses hidden input — wire blur to dobDisplay instead
  const el = name === "dateOfBirth"
    ? document.getElementById("dobDisplay")
    : document.getElementById(name);
  if (!el) return;

  el.addEventListener("blur", () => {
    const val = name === "dateOfBirth"
      ? document.getElementById("dateOfBirth").value
      : el.value;
    validateField(name, val);
  });

  el.addEventListener("input", () => {
    const group  = document.getElementById(`group-${name}`);
    const errId  = name === "dateOfBirth" ? "dob-error" : `${name}-error`;
    const errEl  = document.getElementById(errId);
    const val    = name === "dateOfBirth"
      ? document.getElementById("dateOfBirth").value
      : el.value;
    if (group && group.classList.contains("error")) {
      const isValid = validators[name]?.validate(val);
      if (isValid) {
        group.classList.remove("error");
        if (errEl) errEl.textContent = "";
      }
    }
  });
});

// ─── CUSTOM CALENDAR DATE PICKER ─────────────────────────────
(function () {
  const MONTHS = ["January","February","March","April","May","June",
                  "July","August","September","October","November","December"];

  const MIN_YEAR = 1990, MAX_YEAR = new Date().getFullYear() - 15;

  const hiddenInput  = document.getElementById("dateOfBirth");
  const display      = document.getElementById("dobDisplay");
  const calendar     = document.getElementById("dobCalendar");
  const wrapper      = document.getElementById("dobWrapper");
  const grid         = document.getElementById("calGrid");
  const monthBtn     = document.getElementById("calMonthBtn");
  const yearBtn      = document.getElementById("calYearBtn");
  const prevBtn      = document.getElementById("calPrevMonth");
  const nextBtn      = document.getElementById("calNextMonth");
  const todayBtn     = document.getElementById("calToday");
  const clearBtn     = document.getElementById("calClear");
  const monthPicker  = document.getElementById("calMonthPicker");
  const yearPicker   = document.getElementById("calYearPicker");

  if (!calendar) return;

  const now = new Date();
  let viewYear  = MAX_YEAR;
  let viewMonth = now.getMonth();
  let selected  = null; // { year, month, day }

  // ── Open / Close ──
  function openCalendar() {
    calendar.classList.add("open");
    calendar.setAttribute("aria-hidden", "false");
    display.setAttribute("aria-expanded", "true");
    renderGrid();
  }

  function closeCalendar() {
    calendar.classList.remove("open");
    calendar.setAttribute("aria-hidden", "true");
    display.setAttribute("aria-expanded", "false");
    hidePickers();
  }

  display.addEventListener("click", () => {
    calendar.classList.contains("open") ? closeCalendar() : openCalendar();
  });

  document.addEventListener("click", (e) => {
    if (!wrapper.contains(e.target)) closeCalendar();
  });

  // ── Render day grid ──
  function renderGrid() {
    monthBtn.textContent = MONTHS[viewMonth];
    yearBtn.textContent  = viewYear;

    const firstDay  = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevDays   = new Date(viewYear, viewMonth, 0).getDate();
    const todayDate  = new Date();

    grid.innerHTML = "";

    // Leading blanks from previous month
    for (let i = firstDay - 1; i >= 0; i--) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cal-day other-month";
      btn.textContent = prevDays - i;
      btn.disabled = true;
      grid.appendChild(btn);
    }

    // Days of current month
    for (let d = 1; d <= daysInMonth; d++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cal-day";
      btn.textContent = d;
      btn.setAttribute("role", "gridcell");

      const thisDate = new Date(viewYear, viewMonth, d);
      const age = (todayDate - thisDate) / (1000 * 60 * 60 * 24 * 365.25);

      // Disable if age out of range
      if (age < 15 || age > 40) {
        btn.disabled = true;
      }

      // Today
      if (d === todayDate.getDate() &&
          viewMonth === todayDate.getMonth() &&
          viewYear  === todayDate.getFullYear()) {
        btn.classList.add("today");
      }

      // Selected
      if (selected &&
          d === selected.day &&
          viewMonth === selected.month &&
          viewYear  === selected.year) {
        btn.classList.add("selected");
        btn.setAttribute("aria-selected", "true");
      }

      btn.addEventListener("click", () => selectDay(d));
      grid.appendChild(btn);
    }

    // Trailing blanks
    const total = firstDay + daysInMonth;
    const trailing = total % 7 === 0 ? 0 : 7 - (total % 7);
    for (let t = 1; t <= trailing; t++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cal-day other-month";
      btn.textContent = t;
      btn.disabled = true;
      grid.appendChild(btn);
    }
  }

  // ── Select a day ──
  function selectDay(day) {
    selected = { year: viewYear, month: viewMonth, day };
    const iso = `${viewYear}-${String(viewMonth + 1).padStart(2,"0")}-${String(day).padStart(2,"0")}`;
    hiddenInput.value = iso;

    const d = new Date(viewYear, viewMonth, day);
    display.value = d.toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" });

    // Clear error
    const group = document.getElementById("group-dateOfBirth");
    const errEl = document.getElementById("dob-error");
    if (group) group.classList.remove("error");
    if (errEl) errEl.textContent = "";

    renderGrid();
    setTimeout(closeCalendar, 180);
  }

  // ── Prev / Next month ──
  prevBtn.addEventListener("click", () => {
    if (viewMonth === 0) { viewMonth = 11; viewYear--; }
    else viewMonth--;
    renderGrid();
  });

  nextBtn.addEventListener("click", () => {
    if (viewMonth === 11) { viewMonth = 0; viewYear++; }
    else viewMonth++;
    renderGrid();
  });

  // ── Today button ──
  todayBtn.addEventListener("click", () => {
    viewYear  = MAX_YEAR;
    viewMonth = new Date().getMonth();
    renderGrid();
  });

  // ── Clear button ──
  clearBtn.addEventListener("click", () => {
    selected = null;
    hiddenInput.value = "";
    display.value = "";
    renderGrid();
  });

  // ── Hide all pickers ──
  function hidePickers() {
    monthPicker.classList.remove("visible");
    monthPicker.setAttribute("aria-hidden", "true");
    yearPicker.classList.remove("visible");
    yearPicker.setAttribute("aria-hidden", "true");
  }

  // ── Month picker ──
  monthBtn.addEventListener("click", () => {
    const showing = monthPicker.classList.contains("visible");
    hidePickers();
    if (!showing) {
      monthPicker.innerHTML = "";
      MONTHS.forEach((m, i) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "cal-picker-item" + (i === viewMonth ? " active" : "");
        btn.textContent = m.slice(0, 3);
        btn.addEventListener("click", () => {
          viewMonth = i;
          hidePickers();
          renderGrid();
        });
        monthPicker.appendChild(btn);
      });
      monthPicker.classList.add("visible");
      monthPicker.setAttribute("aria-hidden", "false");
    }
  });

  // ── Year picker ──
  yearBtn.addEventListener("click", () => {
    const showing = yearPicker.classList.contains("visible");
    hidePickers();
    if (!showing) {
      yearPicker.innerHTML = "";
      for (let y = MAX_YEAR; y >= MIN_YEAR; y--) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "cal-picker-item" + (y === viewYear ? " active" : "");
        btn.textContent = y;
        btn.addEventListener("click", () => {
          viewYear = y;
          hidePickers();
          renderGrid();
        });
        yearPicker.appendChild(btn);
      }
      yearPicker.classList.add("visible");
      yearPicker.setAttribute("aria-hidden", "false");

      // Scroll active year into view
      const active = yearPicker.querySelector(".active");
      if (active) active.scrollIntoView({ block: "center" });
    }
  });

  // ── Expose reset for form reset ──
  window._resetCalendar = function () {
    selected  = null;
    viewYear  = MAX_YEAR;
    viewMonth = new Date().getMonth();
    if (hiddenInput) hiddenInput.value = "";
    if (display)     display.value = "";
    closeCalendar();
  };
})();


// ─── SHOW TOAST ──────────────────────────────────────────────
function showToast(message, type = "info") {
  toast.textContent = message;
  toast.className   = `toast toast-${type} show`;
  setTimeout(() => { toast.className = "toast"; }, 4000);
}

// ─── SET LOADING STATE ───────────────────────────────────────
function setLoading(loading) {
  submitBtn.disabled = loading;
  submitBtn.classList.toggle("loading", loading);
}

// ─── SHOW SUCCESS ────────────────────────────────────────────
function showSuccess() {
  form.closest(".form-card").style.display = "none";
  successCard.style.display  = "block";
  successCard.setAttribute("aria-hidden", "false");
  successCard.classList.add("visible");
  successCard.scrollIntoView({ behavior: "smooth", block: "center" });
}

// ─── RESET FORM (for "Register Another Member") ──────────────
window.resetForm = function () {
  form.reset();
  if (window._resetCalendar) window._resetCalendar();
  form.closest(".form-card").style.display = "block";
  successCard.style.display   = "none";
  successCard.classList.remove("visible");
  successCard.setAttribute("aria-hidden", "true");

  // Clear all error states
  document.querySelectorAll(".form-group.error").forEach(g => g.classList.remove("error"));
  document.querySelectorAll(".field-error").forEach(e => e.textContent = "");

  window.scrollTo({ top: 0, behavior: "smooth" });
};

// ─── FORM SUBMIT ─────────────────────────────────────────────
form.addEventListener("submit", async (e) => {
  e.preventDefault();

  // 1. Validate all fields first
  if (!validateAll()) {
    showToast("⚠ Please fix the errors above before submitting.", "error");

    // Scroll to first error
    const firstError = form.querySelector(".form-group.error");
    if (firstError) firstError.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }

  // 2. Collect form data
  const memberData = {
    fullName:    document.getElementById("fullName").value.trim(),
    batch:       document.getElementById("batch").value,
    degree:      document.getElementById("degree").value,
    dateOfBirth: document.getElementById("dateOfBirth").value,
    position:    document.getElementById("position").value,
    address:     document.getElementById("address").value.trim(),
    submittedAt: serverTimestamp()
  };

  // 3. Submit to Firestore
  setLoading(true);

  try {
    const docRef = await addDoc(collection(db, "members"), memberData);
    console.log("✅ Member registered with ID:", docRef.id);

    showSuccess();
    showToast("🎉 Registration submitted successfully!", "success");

  } catch (error) {
    console.error("❌ Error saving to Firestore:", error);

    if (error.code === "permission-denied") {
      showToast("❌ Permission denied. Please check Firestore security rules.", "error");
    } else if (error.code === "unavailable") {
      showToast("❌ Network error. Please check your connection and try again.", "error");
    } else {
      showToast(`❌ Submission failed: ${error.message}`, "error");
    }
  } finally {
    setLoading(false);
  }
});

// ─── FIRESTORE SECURITY RULES (apply in Firebase Console) ────
//
//  rules_version = '2';
//  service cloud.firestore {
//    match /databases/{database}/documents {
//      match /members/{docId} {
//        // Anyone can submit (create), no one can read/edit publicly
//        allow create: if request.resource.data.keys().hasAll([
//          'fullName', 'batch', 'degree', 'dateOfBirth', 'position', 'address'
//        ])
//        && request.resource.data.fullName is string
//        && request.resource.data.fullName.size() >= 3
//        && request.resource.data.fullName.size() <= 120;
//
//        allow read, update, delete: if false;
//      }
//    }
//  }
//
// ─────────────────────────────────────────────────────────────
