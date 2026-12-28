import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";

const SUPABASE_URL = "https://vdervzveqcbhpqlgyhxq.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_y1d42SNfnNno0ftm3RE4Ug_0t2n1aTZ";
const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const byId = (id) => document.getElementById(id);
const year = byId("year");
if (year) year.textContent = new Date().getFullYear();

const form = byId("report-form");
const description = byId("description");
const counter = byId("counter");
const result = byId("result");
const authMessage = byId("auth-message");
const emailInput = byId("auth-email");
const passwordInput = byId("auth-password");
const signupButton = byId("signup-btn");
const signinButton = byId("signin-btn");
const signoutButton = byId("signout-btn");
let currentUser = null;

function showMessage(message, isError = false) {
  if (!authMessage) return;
  authMessage.textContent = message;
  authMessage.classList.toggle("error", isError);
}
function showResult(message, isError = false) {
  if (!result) return;
  result.textContent = message;
  result.classList.toggle("error", isError);
}
function updateSession(session) {
  currentUser = session?.user ?? null;
  if (currentUser) {
    showMessage("Signed in as " + currentUser.email + ". You can now submit a community report.");
    if (signupButton) signupButton.hidden = true;
    if (signinButton) signinButton.hidden = true;
    if (signoutButton) signoutButton.hidden = false;
  } else {
    showMessage("Create an account or sign in before submitting a report.");
    if (signupButton) signupButton.hidden = false;
    if (signinButton) signinButton.hidden = false;
    if (signoutButton) signoutButton.hidden = true;
  }
}

if (description && counter) {
  description.addEventListener("input", () => {
    counter.textContent = description.value.length + " / 1200";
  });
}

async function getCredentials() {
  const email = emailInput.value.trim();
  const password = passwordInput.value;
  if (!email || !password || password.length < 8) {
    showMessage("Enter a valid email and a password with at least 8 characters.", true);
    return null;
  }
  return { email, password };
}

signupButton?.addEventListener("click", async () => {
  const credentials = await getCredentials();
  if (!credentials) return;
  signupButton.disabled = true;
  showMessage("Creating your account…");
  const { data, error } = await supabase.auth.signUp({
    ...credentials,
    options: { emailRedirectTo: window.location.origin + window.location.pathname }
  });
  signupButton.disabled = false;
  if (error) return showMessage(error.message, true);
  if (data.session) updateSession(data.session);
  else showMessage("Account created. Check your email for the confirmation link, then return here and sign in.");
});

signinButton?.addEventListener("click", async () => {
  const credentials = await getCredentials();
  if (!credentials) return;
  signinButton.disabled = true;
  showMessage("Signing you in…");
  const { data, error } = await supabase.auth.signInWithPassword(credentials);
  signinButton.disabled = false;
  if (error) return showMessage(error.message, true);
  updateSession(data.session);
});

signoutButton?.addEventListener("click", async () => {
  const { error } = await supabase.auth.signOut();
  if (error) return showMessage(error.message, true);
  updateSession(null);
  showResult("You have signed out.");
});

supabase.auth.onAuthStateChange((_event, session) => updateSession(session));
const { data: sessionData } = await supabase.auth.getSession();
updateSession(sessionData.session);

if (form && result) {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    if (!currentUser) {
      showResult("Please create an account or sign in above before submitting a report.", true);
      byId("auth-email")?.focus();
      return;
    }
    const report = {
      user_id: currentUser.id,
      category: byId("category").value,
      location: byId("location").value.trim() || null,
      description: description.value.trim()
    };
    const submitButton = form.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    submitButton.textContent = "Submitting…";
    const { error } = await supabase.from("community_reports").insert(report);
    submitButton.disabled = false;
    submitButton.textContent = "Submit community report →";
    if (error) {
      showResult("We could not submit your report: " + error.message, true);
      return;
    }
    form.reset();
    if (counter) counter.textContent = "0 / 1200";
    showResult("Thank you. Your report has been submitted privately and is awaiting review.");
  });
}

async function loadApprovedReports() {
  const container = byId("public-reports");
  if (!container) return;
  const { data, error } = await supabase
    .from("public_verified_reports")
    .select("id, category, location, description, status, created_at")
    .order("created_at", { ascending: false })
    .limit(6);
  container.replaceChildren();
  if (error) {
    container.textContent = "Community updates are temporarily unavailable.";
    return;
  }
  if (!data?.length) {
    container.textContent = "No public updates have been approved yet. Check back soon.";
    return;
  }
  data.forEach((report) => {
    const card = document.createElement("article");
    card.className = "public-report-card";
    const heading = document.createElement("h4");
    heading.textContent = report.category;
    const place = document.createElement("p");
    place.className = "muted";
    place.textContent = [report.location, new Date(report.created_at).toLocaleDateString()].filter(Boolean).join(" · ");
    const body = document.createElement("p");
    body.textContent = report.description;
    const state = document.createElement("span");
    state.className = "report-status";
    state.textContent = report.status === "resolved" ? "Resolved" : "Approved";
    card.append(heading, place, body, state);
    container.append(card);
  });
}
loadApprovedReports();
