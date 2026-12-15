const intro = document.querySelector("#intro");
const video = intro.querySelector("video");
const progress = intro.querySelector("progress");
const main = document.querySelector("main");
const skip = document.querySelector("#skip");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let timeout, fade;

function finish() {
  if (!main.inert) return;
  clearTimeout(timeout);
  video.pause();
  intro.classList.add("done");
  intro.inert = true;
  main.inert = false;
  fade = setTimeout(() => (intro.hidden = true), 360);
}

function playIntro() {
  clearTimeout(fade);
  const ratio = innerWidth / innerHeight;
  const format = ratio > 1.33 ? "16x9" : ratio < 0.75 ? "9x16" : "1x1";
  video.src = "/assets/" + format + ".mp4";
  video.muted = true;
  video.playbackRate = 1.8;
  progress.value = 0;
  main.inert = true;
  intro.inert = intro.hidden = false;
  intro.classList.remove("done");
  timeout = setTimeout(finish, 11000);
  video.play().catch(finish);
}

video.ontimeupdate = () =>
  (progress.value = video.currentTime / video.duration || 0);
video.onended = video.onerror = skip.onclick = finish;
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") finish();
});
document.addEventListener("click", (e) => {
  if (e.target.id === "replay") playIntro();
});
if (location.pathname === "/" && !reduced.matches && !sessionStorage.intro) {
  sessionStorage.intro = "yes";
  playIntro();
}
